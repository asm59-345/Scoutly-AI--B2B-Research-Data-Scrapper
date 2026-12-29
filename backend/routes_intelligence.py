"""
Additive Intelligence, Retrieval Fallback, Observability & Guardrail Routes.
Kept in a dedicated router to preserve all legacy routes untouched.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from core.concurrency import coordinator
from core.metrics import metrics
from core.proxy_manager import proxy_manager
from database.connection import get_db
from database.models_extended import RawSnapshotRecord, IntelligenceAuditEvent, SoftDeleteMarker
from schemas.intelligence import RetrieveRequest, GuardrailCheckRequest
from security.guardrails import (
    detect_prompt_injection,
    wrap_delimited_evidence,
    scrub_pii,
    require_optional_auth,
)
from services.eval_service import run_offline_evals_async
from services.retrieval_service import retrieve_with_fallback, soft_delete_lead, restore_lead

router = APIRouter()


@router.get("/metrics", response_class=PlainTextResponse)
@router.get("/api/v1/metrics", response_class=PlainTextResponse)
def prometheus_metrics():
    """Prometheus text exposition format metrics endpoint."""
    return PlainTextResponse(metrics.render_prometheus(), media_type="text/plain; version=0.0.4")


@router.get("/api/v1/metrics/json")
def metrics_json():
    return metrics.snapshot_dict()


@router.get("/api/v1/proxies/status", dependencies=[Depends(require_optional_auth)])
def proxies_status():
    """Returns redacted proxy pool health and circuit breaker states (never exposes secrets)."""
    return {
        "proxy_pool": proxy_manager.status_report(),
        "circuits": coordinator.circuits_status(),
    }


@router.post("/api/v1/retrieve", dependencies=[Depends(require_optional_auth)])
async def retrieve_entities(payload: RetrieveRequest):
    """Async Google Maps/Places primary retrieval with automatic SERP fallback & cross-verification."""
    return await retrieve_with_fallback(payload, persist=True)


@router.get("/api/v1/snapshots", dependencies=[Depends(require_optional_auth)])
def list_raw_snapshots(limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)):
    rows = db.query(RawSnapshotRecord).order_by(RawSnapshotRecord.captured_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "entity_dedup_key": r.entity_dedup_key,
            "source": r.source,
            "source_url": r.source_url,
            "content_hash": r.content_hash,
            "proxy_id": r.proxy_id,
            "geo": r.geo,
            "captured_at": r.captured_at.isoformat() if r.captured_at else None,
        }
        for r in rows
    ]


@router.get("/api/v1/audit", dependencies=[Depends(require_optional_auth)])
def list_audit_events(limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)):
    rows = db.query(IntelligenceAuditEvent).order_by(IntelligenceAuditEvent.created_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "action": r.action,
            "resource_type": r.resource_type,
            "resource_id": r.resource_id,
            "details": r.details_redacted,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/api/v1/leads/{lead_id}/soft-delete", dependencies=[Depends(require_optional_auth)])
def api_soft_delete_lead(lead_id: str, reason: str = Query("user_deleted"), db: Session = Depends(get_db)):
    if not soft_delete_lead(db, lead_id, reason=reason):
        raise HTTPException(status_code=404, detail="Lead not found.")
    return {"status": "soft_deleted", "lead_id": lead_id}


@router.post("/api/v1/leads/{lead_id}/restore", dependencies=[Depends(require_optional_auth)])
def api_restore_lead(lead_id: str, db: Session = Depends(get_db)):
    if not restore_lead(db, lead_id):
        raise HTTPException(status_code=404, detail="Lead is not soft-deleted.")
    return {"status": "restored", "lead_id": lead_id}


@router.get("/api/v1/leads/soft-deleted", dependencies=[Depends(require_optional_auth)])
def list_soft_deleted(db: Session = Depends(get_db)):
    rows = db.query(SoftDeleteMarker).order_by(SoftDeleteMarker.deleted_at.desc()).all()
    return [{"lead_id": r.lead_id, "reason": r.reason, "deleted_at": r.deleted_at.isoformat()} for r in rows]


@router.post("/api/v1/evals/run", dependencies=[Depends(require_optional_auth)])
async def trigger_offline_evals():
    """Runs deterministic offline evals (precision, grounding, injection defense, PII redaction, fallback)."""
    return await run_offline_evals_async()


@router.post("/api/v1/guardrails/check")
def check_guardrails(payload: GuardrailCheckRequest):
    """Sanitizes untrusted text, checks prompt injection, wraps delimiters, and scrubs PII."""
    blocked, patterns = detect_prompt_injection(payload.text)
    return {
        "injection_detected": blocked,
        "matched_rule_count": len(patterns),
        "pii_scrubbed_preview": scrub_pii(payload.text)[:500],
        "delimited_evidence": wrap_delimited_evidence(payload.text, payload.source_url or ""),
    }
