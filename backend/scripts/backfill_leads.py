"""
One-time idempotent backfill script for legacy lead_records missing category/city/state/country.
Derives values strictly from each lead's parent ResearchJob row (no guessed data).
"""

import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from database.connection import SessionLocal
from database.models import LeadRecord, ResearchJob
from scraper_core import MASTER_TAXONOMY


def backfill() -> dict:
    db = SessionLocal()
    updated = 0
    skipped = 0
    try:
        leads = db.query(LeadRecord).all()
        jobs = {j.id: j for j in db.query(ResearchJob).all()}

        for lead in leads:
            job = jobs.get(lead.job_id)
            if not job:
                skipped += 1
                continue

            changed = False
            if not (lead.city or "").strip() and job.city:
                lead.city = job.city.strip()
                changed = True
            if not (lead.state or "").strip() and job.state:
                lead.state = job.state.strip()
                changed = True
            if not (lead.country or "").strip() and job.country:
                lead.country = job.country.strip()
                changed = True
            if not (lead.category or "").strip():
                try:
                    subs = json.loads(job.selected_subcategories or "[]")
                except Exception:
                    subs = []
                if isinstance(subs, list) and len(subs) == 1:
                    lead.category = str(subs[0])
                elif job.category_group_id in MASTER_TAXONOMY:
                    lead.category = MASTER_TAXONOMY[job.category_group_id]["name"]
                if lead.category:
                    changed = True

            if changed:
                updated += 1
            else:
                skipped += 1

        db.commit()
        return {"total": len(leads), "updated": updated, "skipped": skipped}
    finally:
        db.close()


if __name__ == "__main__":
    print(backfill())
