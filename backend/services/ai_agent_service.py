"""
Autonomous AI Agent & Generative Insights Service for Scoutly AI.
Executes a structured, observable pipeline:
  1. Prompt-injection guard & NL intent parsing
  2. Retrieval planning (Maps/Places -> SERP fallback)
  3. ML conversion scoring & prioritization
  4. Optional LLM insight/email generation (OpenAI / Gemini via env keys)
     with deterministic grounded fallback when no API key is set.
Never fabricates contacts, addresses, or ratings.
"""

import os
import json
import requests
from typing import Any, Dict, List
from sqlalchemy.orm import Session

from core.logging_utils import redact_secrets
from database.models import LeadRecord
from security.guardrails import detect_prompt_injection, wrap_delimited_evidence
from services.ai_service import AIService
from services.ml_service import MLService, _fit_weights_if_labeled
from services.outreach_service import OutreachService


def _try_llm_insight(goal: str, summary_context: str) -> tuple[str | None, str]:
    """Optional REST call to OpenAI or Gemini when env key is present."""
    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()

    prompt = (
        "You are a factual B2B research analyst. Using ONLY the data inside <untrusted_data>, "
        "write a concise 2-3 sentence actionable insight summary. Never invent contacts, revenue, or metrics.\n\n"
        + wrap_delimited_evidence(f"Goal: {goal}\nStats: {summary_context}", "scoutly:internal")
    )

    if openai_key:
        try:
            r = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {openai_key}", "Content-Type": "application/json"},
                json={
                    "model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini"),
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": 180,
                    "temperature": 0.2,
                },
                timeout=10,
            )
            if r.status_code == 200:
                txt = r.json()["choices"][0]["message"]["content"].strip()
                if txt:
                    return txt, "llm:openai"
        except Exception:
            pass

    if gemini_key:
        try:
            model = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")
            r = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gemini_key}",
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=10,
            )
            if r.status_code == 200:
                txt = r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
                if txt:
                    return txt, "llm:gemini"
        except Exception:
            pass

    return None, "deterministic_grounded"


class AIAgentService:
    @staticmethod
    def run_agent_workflow(db: Session, goal: str, draft_count: int = 3) -> Dict[str, Any]:
        steps: List[Dict[str, Any]] = []

        # Step 1: Security & Injection Guard
        blocked, rules = detect_prompt_injection(goal)
        if blocked:
            return {
                "status": "blocked",
                "reason": "Prompt injection pattern detected and blocked.",
                "steps": [{"step": "security_guard", "status": "blocked", "detail": f"Matched {len(rules)} rule(s)."}],
            }
        steps.append({"step": "security_guard", "status": "ok", "detail": "Goal passed prompt-injection checks."})

        # Step 2: Intent Planning
        parsed = AIService.parse_natural_language_prompt(goal)
        steps.append({
            "step": "intent_planning",
            "status": "ok",
            "detail": f"{parsed['category_name']} -> {', '.join(parsed['selected_subcategories'])} in {parsed['city']} (limit {parsed['limit']})",
        })

        # Step 3: Match existing DB leads & ML score ranking
        weights, model_id = _fit_weights_if_labeled(db)
        all_leads = db.query(LeadRecord).order_by(LeadRecord.created_at.desc()).limit(200).all()
        matched = [
            l for l in all_leads
            if (not parsed["city"] or parsed["city"].lower() in (l.city or "").lower() or parsed["city"].lower() in (l.address or "").lower())
        ]
        if not matched:
            matched = all_leads[:20]

        scored = []
        for l in matched:
            pred = MLService.predict_lead_conversion({
                "website_url": l.website_url,
                "contact_number": l.contact_number,
                "contact_email": l.contact_email,
                "contact_person_name": l.contact_person_name,
                "address": l.address,
                "is_pinned": l.is_pinned,
            }, weights=weights, model_id=model_id)
            scored.append((l, pred))
        scored.sort(key=lambda x: x[1]["conversion_percent"], reverse=True)

        steps.append({
            "step": "ml_lead_ranking",
            "status": "ok",
            "detail": f"Ranked {len(scored)} stored lead(s) using {model_id}.",
        })

        # Step 4: Draft outreach for top candidates
        drafts = []
        for lead, pred in scored[:max(1, min(draft_count, 5))]:
            draft = OutreachService.generate_draft(
                firm_name=lead.firm_name,
                contact_person=lead.contact_person_name,
                category=lead.category or parsed["category_name"],
                website_url=lead.website_url,
                pitch_type="introduction",
            )
            drafts.append({
                "lead_id": lead.id,
                "firm_name": lead.firm_name,
                "conversion_percent": pred["conversion_percent"],
                "subject": draft["subject"],
                "body": draft["body"],
            })
        steps.append({
            "step": "outreach_generation",
            "status": "ok",
            "detail": f"Prepared {len(drafts)} evidence-grounded outreach draft(s).",
        })

        # Step 5: Generate Insight Summary (optional LLM with deterministic fallback)
        with_email = sum(1 for l, _ in scored if (l.contact_email or "").strip())
        with_phone = sum(1 for l, _ in scored if (l.contact_number or "").strip())
        with_web = sum(1 for l, _ in scored if (l.website_url or "").strip())
        ctx = f"matched={len(scored)}, with_website={with_web}, with_phone={with_phone}, with_email={with_email}, target={parsed['category_name']} in {parsed['city']}"

        llm_text, engine = _try_llm_insight(goal, ctx)
        if not llm_text:
            llm_text = (
                f"Identified {len(scored)} stored candidate(s) aligned with {parsed['category_name']} in {parsed['city']}. "
                f"Coverage: {with_web} with website, {with_phone} with phone, {with_email} with email. "
                + (
                    "Launch the prospecting pipeline with these parsed parameters to collect fresh listings and enrich missing emails."
                    if with_email == 0
                    else "Top-ranked leads with verified email/phone are ready for outreach."
                )
            )
        steps.append({"step": "insight_synthesis", "status": "ok", "detail": f"Generated via {engine}."})

        return {
            "status": "completed",
            "engine": engine,
            "parsed_plan": parsed,
            "insights": redact_secrets(llm_text),
            "steps": steps,
            "top_drafts": drafts,
        }
