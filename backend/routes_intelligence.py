"""
Additive Intelligence, Retrieval Fallback, Observability & Guardrail Routes.
Kept in a dedicated router to preserve all legacy routes untouched.
"""

import uuid
import datetime
from typing import Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from core.concurrency import coordinator
from core.metrics import metrics
from core.proxy_manager import proxy_manager
from database.connection import get_db
from database.models_extended import RawSnapshotRecord, IntelligenceAuditEvent, SoftDeleteMarker, UserReviewRecord
from schemas.intelligence import RetrieveRequest, GuardrailCheckRequest
from security.guardrails import (
    detect_prompt_injection,
    sanitize_untrusted_text,
    wrap_delimited_evidence,
    scrub_pii,
    require_optional_auth,
)
from services.ai_agent_service import AIAgentService
from services.eval_service import run_offline_evals_async
from services.ml_service import MLService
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


# --- AI Agent, ML Predictions, Recommendations & Persisted User Reviews ---

class AgentRunRequest(BaseModel):
    goal: str = Field(..., min_length=3, max_length=500)
    draft_count: int = Field(default=3, ge=1, le=5)


class PredictLeadRequest(BaseModel):
    firm_name: Optional[str] = ""
    website_url: Optional[str] = ""
    contact_number: Optional[str] = ""
    contact_email: Optional[str] = ""
    contact_person_name: Optional[str] = ""
    address: Optional[str] = ""
    is_pinned: Optional[bool] = False


class ReviewCreateRequest(BaseModel):
    author_name: str = Field(..., min_length=2, max_length=120)
    role_or_company: Optional[str] = Field(default="", max_length=160)
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=5, max_length=1000)


@router.post("/api/v1/agent/run")
def run_ai_agent(payload: AgentRunRequest, db: Session = Depends(get_db)):
    """Autonomous multi-step agent: guard -> parse -> ML rank -> outreach drafts -> insights."""
    return AIAgentService.run_agent_workflow(db, payload.goal, payload.draft_count)


@router.post("/api/v1/ml/predict-lead")
def ml_predict_lead(payload: PredictLeadRequest):
    """Predicts conversion probability with explainable logistic feature contributions."""
    return MLService.predict_lead_conversion(payload.model_dump())


@router.get("/api/v1/ml/predict-batch")
def ml_predict_batch(limit: int = Query(200, ge=1, le=500), db: Session = Depends(get_db)):
    """Batch conversion predictions and priority tier distribution over persisted leads."""
    return MLService.predict_batch(db, limit=limit)


@router.get("/api/v1/ml/recommendations")
def ml_recommendations(db: Session = Depends(get_db)):
    """Smart industry & subcategory recommendations computed from real DB coverage."""
    return MLService.recommend_industries(db)


@router.get("/api/v1/reviews")
def list_user_reviews(db: Session = Depends(get_db)):
    """Lists real user-submitted reviews and computed star rating summary (no fabricated entries)."""
    rows = db.query(UserReviewRecord).order_by(UserReviewRecord.created_at.desc()).limit(100).all()
    dist = {str(i): 0 for i in range(1, 6)}
    for r in rows:
        dist[str(max(1, min(5, r.rating)))] += 1
    avg = round(sum(r.rating for r in rows) / len(rows), 2) if rows else 0.0
    return {
        "total_reviews": len(rows),
        "average_rating": avg,
        "distribution": dist,
        "reviews": [
            {
                "id": r.id,
                "author_name": r.author_name,
                "role_or_company": r.role_or_company,
                "rating": r.rating,
                "comment": r.comment,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }


@router.post("/api/v1/reviews")
def submit_user_review(payload: ReviewCreateRequest, db: Session = Depends(get_db)):
    """Persists a sanitized user review and rating (1-5 stars) into SQLite."""
    author = sanitize_untrusted_text(payload.author_name, 120)
    role = sanitize_untrusted_text(payload.role_or_company or "", 160)
    comment = sanitize_untrusted_text(payload.comment, 1000)
    if not author or not comment:
        raise HTTPException(status_code=400, detail="Name and feedback comment are required.")
    blocked, _ = detect_prompt_injection(comment)
    if blocked:
        raise HTTPException(status_code=400, detail="Feedback rejected by content safety check.")
    row = UserReviewRecord(
        id=str(uuid.uuid4()),
        author_name=author,
        role_or_company=role,
        rating=payload.rating,
        comment=comment,
        created_at=datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None),
    )
    db.add(row)
    db.commit()
    return {
        "id": row.id,
        "author_name": row.author_name,
        "role_or_company": row.role_or_company,
        "rating": row.rating,
        "comment": row.comment,
        "created_at": row.created_at.isoformat(),
    }
