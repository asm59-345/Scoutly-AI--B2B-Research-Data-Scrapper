"""
Job execution coordinator and progress tracker for Scoutly AI.
Maintains in-memory dictionary for fast polling while persisting jobs,
events, and enriched leads to SQLite for durability.
"""

import time
import uuid
import datetime
import logging
import threading
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field

from providers.selenium_maps import SeleniumGoogleMapsProvider
from database.connection import SessionLocal, generate_lead_dedup_key
from database.models import ResearchJob, JobProgressEvent, LeadRecord
from services.ai_service import AIService

logger = logging.getLogger(__name__)


def _utc_now() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


class ScrapingRequest(BaseModel):
    category_group_id: str
    selected_subcategories: List[str]
    country: str
    state: Optional[str] = ""
    city: str
    limit: Optional[int] = Field(default=20, ge=1, le=100)
    headless: Optional[bool] = True
    project_id: Optional[str] = None
    user_id: Optional[str] = None


# In-memory dictionary for real-time polling backward compatibility
active_jobs_progress: Dict[str, Dict[str, Any]] = {}
# Cancellation events keyed by job_id
job_cancel_events: Dict[str, threading.Event] = {}


def request_job_cancellation(job_id: str) -> bool:
    """Signals a running/queued job to stop safely between subcategories."""
    ev = job_cancel_events.get(job_id)
    if ev is not None:
        ev.set()
        log_event(job_id, "Cancellation requested by user. Finishing current step...", "INFO")
        return True
    if job_id in active_jobs_progress and active_jobs_progress[job_id].get("status") in ("Queued", "Running"):
        active_jobs_progress[job_id]["status"] = "Cancelled"
        log_event(job_id, "Job marked Cancelled.", "INFO")
        return True
    return False


def recover_stale_jobs() -> int:
    """Marks jobs left in 'Running' or 'Queued' across server restarts as 'Failed'."""
    updated = 0
    try:
        db = SessionLocal()
        stale = db.query(ResearchJob).filter(ResearchJob.status.in_(["Running"])).all()
        for job in stale:
            job.status = "Failed"
            job.completed_at = _utc_now()
            updated += 1
        if updated:
            db.commit()
        db.close()
    except Exception as e:
        logger.error(f"Failed recovering stale jobs: {e}")
    return updated


def log_event(job_id: str, msg: str, event_type: str = "INFO"):
    """Appends to in-memory logs and writes to database progress events."""
    timestamp = time.strftime("%H:%M:%S")
    formatted_msg = f"[{timestamp}] {msg}"

    if job_id in active_jobs_progress:
        active_jobs_progress[job_id]["logs"].append(formatted_msg)

    try:
        db = SessionLocal()
        event = JobProgressEvent(
            job_id=job_id,
            log_message=formatted_msg,
            event_type=event_type,
            timestamp=_utc_now(),
        )
        db.add(event)
        db.commit()
        db.close()
    except Exception as e:
        logger.error(f"Failed to persist job progress event: {e}")


def persist_lead_to_db(job_id: str, lead_dict: Dict[str, Any], project_id: Optional[str] = None) -> Optional[str]:
    """Saves or updates a lead record in SQLite with category/location metadata and dedup key."""
    firm_name = (lead_dict.get("Firm Name") or "").strip()
    if not firm_name:
        return None

    city = (lead_dict.get("city") or "").strip()
    state = (lead_dict.get("state") or "").strip()
    country = (lead_dict.get("country") or "").strip()
    category = (lead_dict.get("category") or "").strip()
    website = (lead_dict.get("Website URL") or "").strip()
    dedup_key = generate_lead_dedup_key(firm_name, city, website)

    try:
        db = SessionLocal()
        existing = db.query(LeadRecord).filter(LeadRecord.dedup_key == dedup_key).first()
        score_info = AIService.calculate_lead_score(lead_dict)

        if not existing:
            lead_id = str(uuid.uuid4())
            new_lead = LeadRecord(
                id=lead_id,
                dedup_key=dedup_key,
                project_id=project_id,
                job_id=job_id,
                firm_name=firm_name,
                contact_number=lead_dict.get("Contact Number", "") or "",
                contact_email=lead_dict.get("Contact Email", "") or "",
                contact_person_name=lead_dict.get("Contact Person Name", "") or "",
                address=lead_dict.get("Address", "") or "",
                website_url=website,
                category=category,
                city=city,
                state=state,
                country=country,
                confidence_score=score_info["score"],
                verification_status=score_info["verification_status"],
                created_at=_utc_now(),
            )
            db.add(new_lead)
            db.commit()
            db.close()
            return lead_id

        # Backfill missing enrichment fields on re-discovery without overwriting user notes/tags
        changed = False
        for attr, val in [
            ("contact_number", lead_dict.get("Contact Number", "")),
            ("contact_email", lead_dict.get("Contact Email", "")),
            ("contact_person_name", lead_dict.get("Contact Person Name", "")),
            ("address", lead_dict.get("Address", "")),
            ("website_url", website),
            ("category", category),
            ("city", city),
            ("state", state),
            ("country", country),
        ]:
            if val and not getattr(existing, attr):
                setattr(existing, attr, val)
                changed = True
        if changed:
            merged = {
                "Website URL": existing.website_url,
                "Contact Number": existing.contact_number,
                "Contact Email": existing.contact_email,
                "Contact Person Name": existing.contact_person_name,
            }
            new_score = AIService.calculate_lead_score(merged)
            existing.confidence_score = new_score["score"]
            existing.verification_status = new_score["verification_status"]
            existing.updated_at = _utc_now()
            db.commit()
        lead_id = existing.id
        db.close()
        return lead_id
    except Exception as e:
        logger.error(f"Database error persisting lead record: {e}")
        return None


def _update_job_status_db(job_id: str, status: str, completed: bool = False):
    try:
        db = SessionLocal()
        db_job = db.query(ResearchJob).filter(ResearchJob.id == job_id).first()
        if db_job:
            db_job.status = status
            if completed:
                db_job.completed_at = _utc_now()
            db.commit()
        db.close()
    except Exception as e:
        logger.error(f"Failed to update job status for {job_id}: {e}")


def run_async_scraper_pipeline(job_id: str, payload: ScrapingRequest):
    """
    Core worker routine executing the search and enrichment pipeline.
    Maintains compatibility with GoogleMapsScraper while enforcing safety, cancellation, & persistence.
    """
    cancel_event = threading.Event()
    job_cancel_events[job_id] = cancel_event

    if job_id not in active_jobs_progress:
        active_jobs_progress[job_id] = {
            "status": "Running",
            "logs": [],
            "records": [],
        }
    else:
        active_jobs_progress[job_id]["status"] = "Running"

    geo_parts = [p.strip() for p in [payload.city, payload.state or "", payload.country] if p and p.strip()]
    geo_suffix = ", ".join(geo_parts)
    log_event(job_id, f"Initiating Scoutly AI research runner for {geo_suffix}")
    _update_job_status_db(job_id, "Running")

    provider = None
    try:
        provider = SeleniumGoogleMapsProvider(headless=payload.headless if payload.headless is not None else True)
        cumulative_records: List[Dict[str, Any]] = []

        for sub_cat in payload.selected_subcategories:
            if cancel_event.is_set():
                log_event(job_id, "Pipeline halted cleanly due to cancellation.", "INFO")
                break

            constructed_query = f"{sub_cat} in {geo_suffix}"

            def scraper_log_callback(msg):
                log_event(job_id, msg)

            records = provider.search_and_extract(
                query=constructed_query,
                limit=payload.limit or 20,
                log_callback=scraper_log_callback,
            )

            if job_id in active_jobs_progress:
                for rec in records:
                    rec["city"] = payload.city
                    rec["state"] = payload.state or ""
                    rec["country"] = payload.country
                    rec["category"] = sub_cat
                    score_info = AIService.calculate_lead_score(rec)
                    rec["confidence_score"] = score_info["score"]
                    rec["verification_status"] = score_info["verification_status"]

                    lead_id = persist_lead_to_db(job_id, rec, payload.project_id)
                    if lead_id:
                        rec["id"] = lead_id
                    if rec not in cumulative_records:
                        cumulative_records.append(rec)

                active_jobs_progress[job_id]["records"] = list(cumulative_records)

        if cancel_event.is_set():
            if job_id in active_jobs_progress:
                active_jobs_progress[job_id]["status"] = "Cancelled"
            _update_job_status_db(job_id, "Cancelled", completed=True)
        else:
            if job_id in active_jobs_progress:
                active_jobs_progress[job_id]["status"] = "Completed"
                log_event(job_id, "Batch sequence targets compiled successfully.")
            _update_job_status_db(job_id, "Completed", completed=True)

    except Exception as e:
        logger.error(f"Pipeline error for job {job_id}: {e}", exc_info=True)
        if job_id in active_jobs_progress:
            active_jobs_progress[job_id]["status"] = "Failed"
            log_event(job_id, f"[ERROR] Engine system loop alert: {str(e)}", "ERROR")
        _update_job_status_db(job_id, "Failed", completed=True)
    finally:
        if provider is not None:
            try:
                provider.shutdown()
            except Exception:
                pass
        job_cancel_events.pop(job_id, None)
