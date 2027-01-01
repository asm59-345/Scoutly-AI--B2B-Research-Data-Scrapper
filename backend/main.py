import os
import json
import time
import uuid
import datetime
from pathlib import Path
from contextlib import asynccontextmanager
from typing import List, Optional, Literal
from fastapi import FastAPI, BackgroundTasks, HTTPException, Depends, Query, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from scraper_core import MASTER_TAXONOMY
from database.connection import init_db, get_db, get_db_dialect, IS_POSTGRES
from database.models import ResearchJob, LeadRecord, SavedSearch, User
import database.models_extended  # noqa: F401 — register additive snapshot/version/audit/soft-delete tables
from core.concurrency import coordinator
from routes_intelligence import router as intelligence_router
from routes_saas import router as saas_router
from services.auth_service import get_user_by_token
from services.job_queue import (
    ScrapingRequest,
    active_jobs_progress,
    run_async_scraper_pipeline,
    request_job_cancellation,
    recover_stale_jobs,
)
from services.ai_service import AIService
from services.outreach_service import OutreachService
from services.analytics_service import AnalyticsService

BACKEND_DIR = Path(__file__).resolve().parent
LOCAL_USER_ID = "local-workspace"


def _utc_now() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


# Initialize SQLite database schema
init_db()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    recover_stale_jobs()
    yield
    coordinator.shutdown()


app = FastAPI(
    title="Scoutly AI — B2B Research & Lead Intelligence Engine",
    description="Engine API supporting Google Maps extraction, website contact discovery, and AI research capabilities.",
    version="1.2.0",
    lifespan=lifespan,
)

# CORS Configuration — never combine wildcard origin with allow_credentials=True
_raw_origins = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,https://scoutly-ai-b2b-research-data-scrapp-ashen.vercel.app",
)
ALLOWED_ORIGINS = [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip()]
_frontend_url = os.environ.get("FRONTEND_URL", "").strip().rstrip("/")
if _frontend_url and _frontend_url not in ALLOWED_ORIGINS:
    ALLOWED_ORIGINS.append(_frontend_url)
_origin_regex = os.environ.get("ALLOWED_ORIGIN_REGEX", r"https://.*\.vercel\.app").strip() or None
_allow_credentials = "*" not in ALLOWED_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=_origin_regex,
    allow_credentials=_allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _ensure_local_user(db: Session) -> str:
    user = db.query(User).filter(User.id == LOCAL_USER_ID).first()
    if not user:
        user = User(
            id=LOCAL_USER_ID,
            email="workspace@scoutly.local",
            full_name="Local Workspace",
            account_tier="standard",
            created_at=_utc_now(),
        )
        db.add(user)
        db.commit()
    return LOCAL_USER_ID


# --- 0. ROOT & HEALTH ENDPOINTS ---

@app.get("/")
def root():
    """Root entry point: returns service identity and pointers to UI and Docs."""
    return {
        "service": "Scoutly AI — B2B Research & Lead Intelligence",
        "version": "1.2.0",
        "status": "online",
        "frontend_ui": os.environ.get("FRONTEND_URL") or None,
        "documentation": "/docs",
        "health": "/api/health",
    }


# --- 1. LEGACY COMPATIBILITY ENDPOINTS (100% PRESERVED) ---

@app.get("/api/categories")
def get_categories_structure():
    """Returns the complete MASTER_TAXONOMY structure."""
    return MASTER_TAXONOMY


@app.post("/api/scrape/start")
def start_lead_generation(
    payload: ScrapingRequest,
    background_tasks: BackgroundTasks,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    """
    Initiates asynchronous lead generation workflow.
    Preserves legacy endpoint contract and JOB_<timestamp> ID format (with collision guard).
    """
    authed_user = get_user_by_token(db, authorization)
    if os.environ.get("REQUIRE_AUTH_FOR_SCRAPING", "false").lower() == "true" and not authed_user:
        raise HTTPException(status_code=401, detail="Sign in required to launch scraping jobs.")
    effective_user_id = authed_user.id if authed_user else payload.user_id
    if not payload.selected_subcategories:
        raise HTTPException(status_code=400, detail="Subcategory array cannot remain empty bounds.")
    if not payload.city or not payload.city.strip():
        raise HTTPException(status_code=400, detail="Target city is required.")

    base_job_id = f"JOB_{int(time.time())}"
    job_id = base_job_id
    if job_id in active_jobs_progress or db.query(ResearchJob).filter(ResearchJob.id == job_id).first():
        job_id = f"{base_job_id}_{uuid.uuid4().hex[:4]}"

    # In-memory progress tracking structure matching frontend expectations
    active_jobs_progress[job_id] = {
        "status": "Queued",
        "logs": [f"[{time.strftime('%H:%M:%S')}] Workflow initialization active. Awaiting worker execution..."],
        "records": [],
    }

    # Persist job record in database
    try:
        db_job = ResearchJob(
            id=job_id,
            user_id=effective_user_id,
            project_id=payload.project_id,
            category_group_id=payload.category_group_id,
            selected_subcategories=json.dumps(payload.selected_subcategories),
            country=payload.country,
            state=payload.state or "",
            city=payload.city.strip(),
            search_limit=payload.limit or 20,
            headless=payload.headless if payload.headless is not None else True,
            status="Queued",
        )
        db.add(db_job)
        db.commit()
    except Exception as e:
        print(f"Warning: Failed to persist job {job_id} to DB: {e}")

    background_tasks.add_task(run_async_scraper_pipeline, job_id, payload)
    return {"job_id": job_id, "status": "Initiated"}


@app.get("/api/scrape/status/{job_id}")
def check_job_status(job_id: str, db: Session = Depends(get_db)):
    """
    Returns progress logs and newly scraped records.
    If job completed and not in-memory, recovers from SQLite database.
    """
    if job_id in active_jobs_progress:
        return active_jobs_progress[job_id]

    db_job = db.query(ResearchJob).filter(ResearchJob.id == job_id).first()
    if db_job:
        db_records = db.query(LeadRecord).filter(LeadRecord.job_id == job_id).all()
        records_list = []
        for idx, rec in enumerate(db_records, start=1):
            records_list.append({
                "Sl.": idx,
                "id": rec.id,
                "dedup_key": rec.dedup_key,
                "Firm Name": rec.firm_name,
                "Contact Number": rec.contact_number,
                "Contact Email": rec.contact_email,
                "Contact Person Name": rec.contact_person_name,
                "Address": rec.address,
                "Website URL": rec.website_url,
                "category": rec.category,
                "city": rec.city,
                "state": rec.state,
                "country": rec.country,
                "confidence_score": rec.confidence_score,
                "verification_status": rec.verification_status,
                "is_pinned": rec.is_pinned,
                "notes": rec.notes,
                "tags": rec.tags,
            })
        return {
            "status": db_job.status,
            "logs": [f"[{time.strftime('%H:%M:%S')}] Restored {len(records_list)} historical records from persistent database."],
            "records": records_list,
        }

    return {"status": "Not Found", "logs": ["[SYSTEM ERROR] Job token mismatch."], "records": []}


# --- 2. SCOUTLY AI EXTENDED APIS (V1 COMPATIBLE EXTENSIONS) ---

class PromptParseRequest(BaseModel):
    prompt: str


class SummarizeRequest(BaseModel):
    firm_name: str
    website_url: Optional[str] = ""
    address: Optional[str] = ""
    category: Optional[str] = ""
    snippets: Optional[List[str]] = None


class LeadNotesUpdate(BaseModel):
    notes: Optional[str] = ""
    tags: Optional[str] = ""


class OutreachDraftRequest(BaseModel):
    firm_name: str
    contact_person: Optional[str] = ""
    category: Optional[str] = ""
    website_url: Optional[str] = ""
    pitch_type: Optional[str] = "partnership"


class BulkActionRequest(BaseModel):
    lead_ids: List[str]
    action: Literal["pin", "unpin", "tag", "delete"]
    tag_value: Optional[str] = ""


class SavedSearchCreate(BaseModel):
    name: str
    prompt: Optional[str] = ""
    search_parameters: dict


@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    """Health check endpoint with live database connectivity probe."""
    dialect = get_db_dialect()
    db_status = f"{dialect}_connected"
    overall = "healthy"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "database_unreachable"
        overall = "degraded"
    return {
        "status": overall,
        "service": "Scoutly AI Engine",
        "version": "1.2.0",
        "environment": os.environ.get("APP_ENV", "development"),
        "timestamp": time.time(),
        "database": db_status,
        "storage_persistent": IS_POSTGRES,
    }


@app.post("/api/v1/jobs/{job_id}/cancel")
def cancel_job(job_id: str, db: Session = Depends(get_db)):
    """Requests safe cancellation for a queued or running job."""
    requested = request_job_cancellation(job_id)
    if requested:
        return {"job_id": job_id, "status": "cancellation_requested"}
    db_job = db.query(ResearchJob).filter(ResearchJob.id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail="Job not found.")
    if db_job.status in ("Queued", "Running"):
        db_job.status = "Cancelled"
        db_job.completed_at = _utc_now()
        db.commit()
        return {"job_id": job_id, "status": "Cancelled"}
    return {"job_id": job_id, "status": db_job.status}


@app.post("/api/v1/research/parse-prompt")
def parse_research_prompt(payload: PromptParseRequest):
    """AI-powered natural language prompt parser grounded in MASTER_TAXONOMY."""
    if not payload.prompt.strip():
        raise HTTPException(status_code=400, detail="Search prompt cannot be empty.")
    return AIService.parse_natural_language_prompt(payload.prompt)


@app.post("/api/v1/leads/summarize")
def summarize_lead(payload: SummarizeRequest):
    """Generates an evidence-grounded summary strictly from verified inputs."""
    return AIService.summarize_business_profile(
        firm_name=payload.firm_name,
        website_url=payload.website_url or "",
        address=payload.address or "",
        category=payload.category or "",
        snippets=payload.snippets,
    )


@app.post("/api/v1/leads/draft-outreach")
def draft_lead_outreach(payload: OutreachDraftRequest):
    """Generates tailored, professional outreach emails grounded in lead attributes."""
    return OutreachService.generate_draft(
        firm_name=payload.firm_name,
        contact_person=payload.contact_person,
        category=payload.category,
        website_url=payload.website_url,
        pitch_type=payload.pitch_type or "partnership",
    )


@app.post("/api/v1/leads/bulk-action")
def bulk_manage_leads(payload: BulkActionRequest, db: Session = Depends(get_db)):
    """Executes validated bulk operations (pin, unpin, tag, delete) across multiple lead records."""
    if not payload.lead_ids:
        raise HTTPException(status_code=400, detail="Lead ID list cannot be empty.")
    if payload.action == "tag" and not (payload.tag_value or "").strip():
        raise HTTPException(status_code=400, detail="tag_value is required for tag action.")

    leads = db.query(LeadRecord).filter(LeadRecord.id.in_(payload.lead_ids)).all()
    count = len(leads)

    if payload.action == "pin":
        for lead in leads:
            lead.is_pinned = True
    elif payload.action == "unpin":
        for lead in leads:
            lead.is_pinned = False
    elif payload.action == "tag":
        clean_tag = payload.tag_value.strip()
        for lead in leads:
            current_tags = [t.strip() for t in (lead.tags or "").split(",") if t.strip()]
            if clean_tag not in current_tags:
                current_tags.append(clean_tag)
                lead.tags = ", ".join(current_tags)
    elif payload.action == "delete":
        for lead in leads:
            db.delete(lead)

    db.commit()
    return {"status": "success", "affected_records": count, "action": payload.action}


@app.get("/api/v1/leads/saved")
def get_saved_leads(
    limit: int = Query(100, ge=1, le=500),
    pinned_only: bool = Query(False),
    has_email: Optional[bool] = Query(None),
    min_score: Optional[int] = Query(None),
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Retrieves persisted leads with deduplication, search, multi-filter criteria, and confidence scores."""
    query = db.query(LeadRecord)
    if pinned_only:
        query = query.filter(LeadRecord.is_pinned == True)
    if has_email is True:
        query = query.filter(LeadRecord.contact_email != "", LeadRecord.contact_email != None)
    if min_score is not None:
        query = query.filter(LeadRecord.confidence_score >= min_score)
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            (LeadRecord.firm_name.ilike(like))
            | (LeadRecord.contact_email.ilike(like))
            | (LeadRecord.address.ilike(like))
            | (LeadRecord.category.ilike(like))
            | (LeadRecord.city.ilike(like))
            | (LeadRecord.tags.ilike(like))
        )

    records = query.order_by(LeadRecord.is_pinned.desc(), LeadRecord.created_at.desc()).limit(limit).all()

    return [
        {
            "id": r.id,
            "dedup_key": r.dedup_key,
            "Firm Name": r.firm_name,
            "Contact Number": r.contact_number,
            "Contact Email": r.contact_email,
            "Contact Person Name": r.contact_person_name,
            "Address": r.address,
            "Website URL": r.website_url,
            "category": r.category,
            "city": r.city,
            "state": r.state,
            "country": r.country,
            "confidence_score": r.confidence_score,
            "verification_status": r.verification_status,
            "is_pinned": r.is_pinned,
            "notes": r.notes,
            "tags": r.tags,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in records
    ]


@app.post("/api/v1/leads/{lead_id}/pin")
def toggle_lead_pin(lead_id: str, db: Session = Depends(get_db)):
    """Toggles the pinned status of a lead record."""
    lead = db.query(LeadRecord).filter(LeadRecord.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found.")
    lead.is_pinned = not lead.is_pinned
    db.commit()
    return {"id": lead.id, "is_pinned": lead.is_pinned}


@app.put("/api/v1/leads/{lead_id}/notes")
def update_lead_notes(lead_id: str, payload: LeadNotesUpdate, db: Session = Depends(get_db)):
    """Updates notes and tags for a lead record."""
    lead = db.query(LeadRecord).filter(LeadRecord.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found.")
    if payload.notes is not None:
        lead.notes = payload.notes
    if payload.tags is not None:
        lead.tags = payload.tags
    db.commit()
    return {"id": lead.id, "notes": lead.notes, "tags": lead.tags}


# --- 3. ANALYTICS, EXPORTS & SAVED SEARCHES ---

@app.get("/api/v1/analytics/overview")
def get_analytics_overview(db: Session = Depends(get_db)):
    return AnalyticsService.get_overview_metrics(db)


@app.get("/api/v1/analytics/leads-by-industry")
def get_analytics_industry(db: Session = Depends(get_db)):
    return AnalyticsService.get_leads_by_category(db)


@app.get("/api/v1/analytics/leads-by-location")
def get_analytics_location(db: Session = Depends(get_db)):
    return AnalyticsService.get_leads_by_city(db)


@app.get("/api/v1/search-history")
def get_search_history(limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    return AnalyticsService.get_search_history(db, limit=limit)


@app.get("/api/v1/exports")
def list_excel_exports():
    """Lists generated .xlsx export files inside the backend directory."""
    items = []
    for path in sorted(BACKEND_DIR.glob("*.xlsx"), key=lambda p: p.stat().st_mtime, reverse=True):
        stat = path.stat()
        items.append({
            "filename": path.name,
            "size_bytes": stat.st_size,
            "modified_at": datetime.datetime.fromtimestamp(stat.st_mtime, tz=datetime.timezone.utc).isoformat(),
        })
    return items


@app.get("/api/v1/exports/{filename}")
def download_excel_export(filename: str):
    """Safely serves a generated .xlsx export file (prevents path traversal)."""
    if "/" in filename or "\\" in filename or ".." in filename or not filename.endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Invalid export filename.")
    target = (BACKEND_DIR / filename).resolve()
    if target.parent != BACKEND_DIR.resolve() or not target.is_file():
        raise HTTPException(status_code=404, detail="Export file not found.")
    return FileResponse(
        path=str(target),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=target.name,
    )


@app.get("/api/v1/saved-searches")
def list_saved_searches(db: Session = Depends(get_db)):
    rows = db.query(SavedSearch).order_by(SavedSearch.created_at.desc()).limit(50).all()
    out = []
    for r in rows:
        try:
            params = json.loads(r.search_parameters)
        except Exception:
            params = {}
        out.append({
            "id": r.id,
            "name": r.name,
            "prompt": r.prompt,
            "search_parameters": params,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        })
    return out


@app.post("/api/v1/saved-searches")
def create_saved_search(payload: SavedSearchCreate, db: Session = Depends(get_db)):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Saved search name cannot be empty.")
    uid = _ensure_local_user(db)
    sid = str(uuid.uuid4())
    row = SavedSearch(
        id=sid,
        user_id=uid,
        name=name,
        prompt=payload.prompt or "",
        search_parameters=json.dumps(payload.search_parameters),
        created_at=_utc_now(),
    )
    db.add(row)
    db.commit()
    return {
        "id": row.id,
        "name": row.name,
        "prompt": row.prompt,
        "search_parameters": payload.search_parameters,
        "created_at": row.created_at.isoformat(),
    }


@app.delete("/api/v1/saved-searches/{search_id}")
def delete_saved_search(search_id: str, db: Session = Depends(get_db)):
    row = db.query(SavedSearch).filter(SavedSearch.id == search_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Saved search not found.")
    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": search_id}


app.include_router(intelligence_router)
app.include_router(saas_router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
