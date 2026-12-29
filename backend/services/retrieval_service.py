"""
Async Retrieval, Fallback & Cross-Verification Service for Scoutly AI.
Strategy:
  1. Primary: Google Maps / Places provider.
  2. Auto-fallback: Backend authorized SERP API (serper / google_cse) when primary
     misses, fails, or returns incomplete records (missing website or phone/email).
  3. Cross-verify entities, store hashed raw snapshots (URL, timestamp, proxy/geo, hash),
     perform idempotent versioned upserts, and write redacted audit events.
Never fabricates contacts, addresses, or ratings.
"""

import hashlib
import json
import uuid
import datetime
import urllib.parse
from typing import Any, Awaitable, Callable, Dict, List, Optional
import requests
from sqlalchemy.orm import Session

from core.config import get_settings
from core.concurrency import coordinator, CircuitBreakerOpenError
from core.logging_utils import get_json_logger, redact_secrets
from core.metrics import metrics
from core.proxy_manager import proxy_manager
from database.connection import SessionLocal, generate_lead_dedup_key
from database.models import LeadRecord
from database.models_extended import (
    RawSnapshotRecord,
    EntityVersionRecord,
    SoftDeleteMarker,
    IntelligenceAuditEvent,
)
from schemas.intelligence import NormalizedLead, RetrieveRequest
from security.guardrails import sanitize_untrusted_text, detect_prompt_injection
from security.ssrf import safe_requests_get
from services.normalization import (
    normalize_raw_lead,
    is_incomplete,
    match_fallback_candidate,
    cross_verify_and_merge,
)

logger = get_json_logger("scoutly.retrieval")


def _utc_now() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


def _sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8", errors="replace")).hexdigest()


def record_audit_event(db: Session, action: str, resource_type: str, resource_id: str = "", details: str = "") -> None:
    ev = IntelligenceAuditEvent(
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details_redacted=redact_secrets(details)[:1000],
        created_at=_utc_now(),
    )
    db.add(ev)


def save_raw_snapshot(
    db: Session,
    source: str,
    source_url: str,
    payload: Any,
    proxy_id: str,
    geo: str,
    entity_dedup_key: Optional[str] = None,
) -> RawSnapshotRecord:
    raw_str = json.dumps(payload, ensure_ascii=False, sort_keys=True, default=str)
    content_hash = _sha256_text(raw_str)
    snap = RawSnapshotRecord(
        id=str(uuid.uuid4()),
        entity_dedup_key=entity_dedup_key,
        source=source,
        source_url=(source_url or "")[:500],
        content_hash=content_hash,
        proxy_id=proxy_id,
        geo=geo[:128],
        raw_payload=raw_str[:8000],
        captured_at=_utc_now(),
    )
    db.add(snap)
    return snap


def versioned_upsert_lead(
    db: Session,
    lead: NormalizedLead,
    snapshot_hash: str,
    job_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Idempotent versioned upsert into lead_records + entity_versions."""
    dedup_key = generate_lead_dedup_key(lead.firm_name, lead.city, lead.website_url)
    existing = db.query(LeadRecord).filter(LeadRecord.dedup_key == dedup_key).first()

    if existing is None:
        lead_id = str(uuid.uuid4())
        existing = LeadRecord(
            id=lead_id,
            dedup_key=dedup_key,
            job_id=job_id,
            firm_name=lead.firm_name,
            contact_number=lead.contact_number,
            contact_email=lead.contact_email,
            contact_person_name=lead.contact_person_name,
            address=lead.address,
            website_url=lead.website_url,
            category=lead.category,
            city=lead.city,
            state=lead.state,
            country=lead.country,
            confidence_score=lead.confidence_score,
            verification_status=lead.verification_status,
            created_at=_utc_now(),
        )
        db.add(existing)
        db.flush()
        next_version = 1
        status = "inserted"
    else:
        changed = False
        for attr, val in [
            ("contact_number", lead.contact_number),
            ("contact_email", lead.contact_email),
            ("contact_person_name", lead.contact_person_name),
            ("address", lead.address),
            ("website_url", lead.website_url),
            ("category", lead.category),
            ("city", lead.city),
            ("state", lead.state),
            ("country", lead.country),
        ]:
            if val and not getattr(existing, attr):
                setattr(existing, attr, val)
                changed = True
        if lead.confidence_score > (existing.confidence_score or 0):
            existing.confidence_score = lead.confidence_score
            existing.verification_status = lead.verification_status
            changed = True
        last_ver = (
            db.query(EntityVersionRecord)
            .filter(EntityVersionRecord.dedup_key == dedup_key)
            .order_by(EntityVersionRecord.version.desc())
            .first()
        )
        if last_ver and last_ver.snapshot_hash == snapshot_hash and not changed:
            return {"lead_id": existing.id, "dedup_key": dedup_key, "version": last_ver.version, "status": "unchanged"}
        next_version = (last_ver.version + 1) if last_ver else 1
        status = "updated"

    ver = EntityVersionRecord(
        lead_id=existing.id,
        dedup_key=dedup_key,
        version=next_version,
        source=lead.source,
        snapshot_hash=snapshot_hash,
        confidence_score=lead.confidence_score,
        flags_json=json.dumps(lead.flags),
        payload_json=lead.model_dump_json(),
        created_at=_utc_now(),
    )
    db.add(ver)
    record_audit_event(
        db,
        action=f"lead_{status}",
        resource_type="lead_record",
        resource_id=existing.id,
        details=f"source={lead.source} version={next_version} flags={lead.flags}",
    )
    return {"lead_id": existing.id, "dedup_key": dedup_key, "version": next_version, "status": status}


def _fetch_serp_authorized(query: str, limit: int, proxy_url: str = "") -> List[Dict[str, Any]]:
    """
    Authorized SERP API fallback (Serper.dev or Google Programmable Search CSE).
    Returns empty list cleanly if no SERP provider key is configured.
    """
    cfg = get_settings()
    headers = proxy_manager.build_headers()
    proxies = {"http": proxy_url, "https": proxy_url} if proxy_url else None

    if cfg.serp_provider == "serper" and cfg.serper_api_key:
        resp = requests.post(
            "https://google.serper.dev/search",
            headers={**headers, "X-API-KEY": cfg.serper_api_key, "Content-Type": "application/json"},
            json={"q": query, "num": min(limit, 10)},
            timeout=cfg.request_timeout_seconds,
            proxies=proxies,
        )
        if resp.status_code != 200:
            proxy_manager.record_outcome("serp", status_code=resp.status_code, retry_after_header=resp.headers.get("Retry-After"))
            resp.raise_for_status()
        items = resp.json().get("organic", []) or []
        return [
            {
                "Firm Name": sanitize_untrusted_text(it.get("title", "").split(" - ")[0], 180),
                "Website URL": it.get("link", ""),
                "Address": "",
                "Contact Number": "",
                "source_url": it.get("link", ""),
            }
            for it in items[:limit]
            if it.get("title")
        ]

    if cfg.serp_provider == "google_cse" and cfg.google_cse_api_key and cfg.google_cse_cx:
        url = (
            "https://www.googleapis.com/customsearch/v1?"
            + urllib.parse.urlencode({"key": cfg.google_cse_api_key, "cx": cfg.google_cse_cx, "q": query, "num": min(limit, 10)})
        )
        resp = safe_requests_get(url, headers=headers, timeout=int(cfg.request_timeout_seconds))
        if resp is None or resp.status_code != 200:
            return []
        items = resp.json().get("items", []) or []
        return [
            {
                "Firm Name": sanitize_untrusted_text(it.get("title", "").split(" - ")[0], 180),
                "Website URL": it.get("link", ""),
                "Address": "",
                "Contact Number": "",
                "source_url": it.get("link", ""),
            }
            for it in items[:limit]
            if it.get("title")
        ]

    return []


def _fetch_google_places_authorized(query: str, limit: int) -> List[Dict[str, Any]]:
    """Authorized Google Places API (Text Search) primary lookup if GOOGLE_PLACES_API_KEY is configured."""
    cfg = get_settings()
    if not cfg.google_places_api_key:
        return []
    url = "https://maps.googleapis.com/maps/api/place/textsearch/json?" + urllib.parse.urlencode(
        {"query": query, "key": cfg.google_places_api_key}
    )
    resp = safe_requests_get(url, headers=proxy_manager.build_headers(), timeout=int(cfg.request_timeout_seconds))
    if resp is None or resp.status_code != 200:
        return []
    results = resp.json().get("results", []) or []
    return [
        {
            "Firm Name": sanitize_untrusted_text(r.get("name", ""), 180),
            "Address": sanitize_untrusted_text(r.get("formatted_address", ""), 300),
            "Contact Number": "",
            "Website URL": "",
            "source_url": f"https://www.google.com/maps/place/?q=place_id:{r.get('place_id', '')}",
        }
        for r in results[:limit]
        if r.get("name")
    ]


async def retrieve_with_fallback(
    req: RetrieveRequest,
    primary_fn: Optional[Callable[[str, int], Awaitable[List[Dict[str, Any]]]]] = None,
    fallback_fn: Optional[Callable[[str, int], Awaitable[List[Dict[str, Any]]]]] = None,
    persist: bool = True,
) -> Dict[str, Any]:
    """
    Executes Google Maps/Places primary retrieval with automatic SERP fallback on
    miss, error, circuit-open, or incomplete records, then cross-verifies & persists.
    """
    geo_str = ", ".join(p.strip() for p in (req.city, req.state or "", req.country or "") if p and p.strip())
    full_query = f"{req.query} in {geo_str}"

    # Defense against prompt injection inside search queries
    injected, _ = detect_prompt_injection(req.query)
    if injected:
        logger.warning("Blocked prompt injection in retrieve query")
        return {
            "status": "blocked",
            "reason": "Potential prompt injection detected in query.",
            "leads": [],
            "fallback_triggered": False,
        }

    proxy_node = proxy_manager.select_proxy()
    metrics.inc("scoutly_retrieval_requests_total", labels={"tier": proxy_node.tier})

    raw_primary: List[Dict[str, Any]] = []
    primary_error: Optional[str] = None
    primary_source = "google_places"

    try:
        if primary_fn is not None:
            raw_primary = await coordinator.run_guarded(
                key=f"primary:{full_query}",
                circuit_name="maps_primary",
                coro_factory=lambda: primary_fn(full_query, req.limit),
                domain="maps.googleapis.com",
            )
            primary_source = "google_maps"
        else:
            raw_primary = await coordinator.run_in_executor(_fetch_google_places_authorized, full_query, req.limit)
    except (CircuitBreakerOpenError, Exception) as e:
        primary_error = redact_secrets(str(e))
        logger.warning(f"Primary retrieval error: {primary_error}")

    primary_leads = [
        normalize_raw_lead(
            r,
            source=primary_source,
            target_city=req.city,
            target_state=req.state or "",
            target_country=req.country or "",
            category=req.category or "",
        )
        for r in raw_primary
        if (r.get("Firm Name") or r.get("firm_name") or r.get("name"))
    ]

    need_fallback = req.enable_serp_fallback and (
        primary_error is not None
        or len(primary_leads) == 0
        or any(is_incomplete(l) for l in primary_leads)
    )

    raw_fallback: List[Dict[str, Any]] = []
    fallback_leads: List[NormalizedLead] = []
    fallback_triggered = False
    fallback_error: Optional[str] = None

    if need_fallback:
        fallback_triggered = True
        metrics.inc("scoutly_fallback_events_total", labels={"reason": "error" if primary_error else ("miss" if not primary_leads else "incomplete")})
        try:
            if fallback_fn is not None:
                raw_fallback = await coordinator.run_guarded(
                    key=f"serp:{full_query}",
                    circuit_name="serp_fallback",
                    coro_factory=lambda: fallback_fn(full_query, req.limit),
                    domain="serp.fallback",
                )
            else:
                raw_fallback = await coordinator.run_in_executor(_fetch_serp_authorized, full_query, req.limit, proxy_node.url)
        except (CircuitBreakerOpenError, Exception) as e:
            fallback_error = redact_secrets(str(e))
            logger.warning(f"SERP fallback error: {fallback_error}")

        fallback_leads = [
            normalize_raw_lead(
                r,
                source="serp_fallback",
                target_city=req.city,
                target_state=req.state or "",
                target_country=req.country or "",
                category=req.category or "",
            )
            for r in raw_fallback
            if (r.get("Firm Name") or r.get("firm_name") or r.get("name"))
        ]

    # Cross-verify and merge
    final_leads: List[NormalizedLead] = []
    matched_fallback_ids = set()

    for p in primary_leads:
        match = match_fallback_candidate(p, fallback_leads)
        if match is not None:
            merged, _ = cross_verify_and_merge(p, match)
            matched_fallback_ids.add(id(match))
            final_leads.append(merged)
        else:
            final_leads.append(p)

    # Append unmatched fallback leads explicitly flagged as unverified_source
    for fb in fallback_leads:
        if id(fb) not in matched_fallback_ids and len(final_leads) < req.limit:
            final_leads.append(fb)

    persistence_stats = {"inserted": 0, "updated": 0, "unchanged": 0, "snapshots": 0}
    if persist and final_leads:
        db = SessionLocal()
        try:
            for lead in final_leads:
                dedup_key = generate_lead_dedup_key(lead.firm_name, lead.city, lead.website_url)
                snap = save_raw_snapshot(
                    db,
                    source=lead.source,
                    source_url=lead.source_url,
                    payload=lead.model_dump(),
                    proxy_id=proxy_node.proxy_id,
                    geo=geo_str,
                    entity_dedup_key=dedup_key,
                )
                persistence_stats["snapshots"] += 1
                res = versioned_upsert_lead(db, lead, snapshot_hash=snap.content_hash)
                persistence_stats[res["status"]] = persistence_stats.get(res["status"], 0) + 1
            db.commit()
        except Exception as e:
            db.rollback()
            logger.error(f"Persistence failed: {redact_secrets(str(e))}")
        finally:
            db.close()

    return {
        "status": "ok" if final_leads else "no_results",
        "query": full_query,
        "primary_count": len(primary_leads),
        "fallback_triggered": fallback_triggered,
        "fallback_count": len(fallback_leads),
        "primary_error": primary_error,
        "fallback_error": fallback_error,
        "proxy_id": proxy_node.proxy_id,
        "persistence": persistence_stats,
        "leads": [l.model_dump() for l in final_leads],
    }


def soft_delete_lead(db: Session, lead_id: str, reason: str = "user_deleted") -> bool:
    lead = db.query(LeadRecord).filter(LeadRecord.id == lead_id).first()
    if not lead:
        return False
    marker = db.query(SoftDeleteMarker).filter(SoftDeleteMarker.lead_id == lead_id).first()
    if not marker:
        db.add(SoftDeleteMarker(lead_id=lead_id, reason=reason[:255], deleted_at=_utc_now()))
    record_audit_event(db, "lead_soft_deleted", "lead_record", lead_id, f"reason={reason}")
    db.commit()
    return True


def restore_lead(db: Session, lead_id: str) -> bool:
    marker = db.query(SoftDeleteMarker).filter(SoftDeleteMarker.lead_id == lead_id).first()
    if not marker:
        return False
    db.delete(marker)
    record_audit_event(db, "lead_restored", "lead_record", lead_id, "restored")
    db.commit()
    return True
