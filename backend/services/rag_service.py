"""
Lightweight RAG Support Assistant for Scoutly AI.
Indexes local product docs (README.md, docs/*.md), FAQ knowledge, and live DB counts.
Retrieves relevant chunks via TF-IDF/token overlap scoring, cites exact sources,
and optionally synthesizes answers with OpenAI/Gemini when env keys are configured.
"""

import math
import os
import re
from pathlib import Path
from typing import Dict, Any, List
import requests
from sqlalchemy.orm import Session

from database.models import LeadRecord, ResearchJob
from security.guardrails import detect_prompt_injection, wrap_delimited_evidence

ROOT_DIR = Path(__file__).resolve().parent.parent.parent

STATIC_FAQ: List[Dict[str, str]] = [
    {
        "source": "faq:scraping",
        "title": "How scraping & fallback work",
        "text": "Scoutly AI checks Google Maps/Places first and can auto-fallback to configured authorized SERP APIs (SERPER_API_KEY or GOOGLE_CSE_API_KEY) on misses or incomplete records. Missing contact fields stay empty rather than being guessed.",
    },
    {
        "source": "faq:auth",
        "title": "Authentication & OAuth setup",
        "text": "Email sign-up and sign-in work immediately with PBKDF2-SHA256 hashing and SQLite sessions. Google, LinkedIn, and GitHub OAuth activate automatically when GOOGLE_CLIENT_ID, LINKEDIN_CLIENT_ID, and GITHUB_CLIENT_ID are configured in the backend environment.",
    },
    {
        "source": "faq:exports",
        "title": "CSV & Excel exports",
        "text": "You can export filtered or selected leads as formula-safe CSV from Live Engine or Saved Leads. Generated styled .xlsx workbooks can be downloaded from Settings -> Excel Export Artifacts.",
    },
    {
        "source": "faq:pricing",
        "title": "Plans & quotas",
        "text": "Starter is $0/month (100 leads, 15 jobs), Growth is $39/month annual or $49 monthly (2,500 leads, 200 jobs), and Enterprise is $159/month annual or $199 monthly (25,000 leads, 2,000 jobs). You can switch plans directly on the Pricing page.",
    },
    {
        "source": "faq:troubleshoot",
        "title": "Troubleshooting offline backend or blank data",
        "text": "Verify FastAPI is running on port 8000 and /api/health returns healthy. On Vercel, set VITE_API_BASE_URL to your container-hosted backend URL and add your Vercel origin to ALLOWED_ORIGINS on the backend.",
    },
    {
        "source": "faq:security",
        "title": "SSRF, prompt-injection & CSV safety",
        "text": "Website enrichment uses safe_requests_get with TLS verification and blocks private/loopback/metadata IPs. Untrusted text passes prompt-injection checks and delimiter wrapping. Spreadsheet exports escape leading =, +, -, @ symbols.",
    },
]

_STOP = {"the", "a", "an", "is", "are", "to", "of", "in", "for", "and", "or", "on", "with", "how", "do", "i", "my", "it", "what", "can", "this"}


def _tokenize(text: str) -> List[str]:
    return [t for t in re.findall(r"[a-z0-9]+", (text or "").lower()) if len(t) > 1 and t not in _STOP]


def _load_corpus() -> List[Dict[str, str]]:
    chunks = list(STATIC_FAQ)
    for path in [ROOT_DIR / "README.md", *sorted((ROOT_DIR / "docs").glob("*.md"))]:
        if not path.is_file():
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
            for idx, para in enumerate(re.split(r"\n#{1,3}\s+", text)):
                cleaned = re.sub(r"\s+", " ", para).strip()
                if len(cleaned) > 40:
                    chunks.append({
                        "source": path.name,
                        "title": cleaned[:60],
                        "text": cleaned[:550],
                    })
        except Exception:
            continue
    return chunks


_CORPUS_CACHE = _load_corpus()


def _retrieve_top_chunks(query: str, k: int = 3) -> List[Dict[str, str]]:
    q_tokens = set(_tokenize(query))
    if not q_tokens:
        return STATIC_FAQ[:k]
    scored = []
    for doc in _CORPUS_CACHE:
        d_tokens = _tokenize(doc["title"] + " " + doc["text"])
        if not d_tokens:
            continue
        overlap = sum(1 for t in q_tokens if t in d_tokens)
        if overlap > 0:
            score = overlap / math.sqrt(len(d_tokens))
            scored.append((score, doc))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [d for _, d in scored[:k]] or STATIC_FAQ[:2]


def _llm_synthesize(question: str, context: str) -> tuple[str | None, str]:
    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    prompt = (
        "Answer the user's question concisely (2-4 sentences) using ONLY the facts inside <untrusted_data>. "
        "If unsure, state what is unknown.\n\n"
        + wrap_delimited_evidence(f"Question: {question}\n\nContext:\n{context}", "scoutly:rag")
    )
    if openai_key:
        try:
            r = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {openai_key}", "Content-Type": "application/json"},
                json={"model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini"), "messages": [{"role": "user", "content": prompt}], "max_tokens": 200},
                timeout=10,
            )
            if r.status_code == 200:
                return r.json()["choices"][0]["message"]["content"].strip(), "rag+openai"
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
                return r.json()["candidates"][0]["content"]["parts"][0]["text"].strip(), "rag+gemini"
        except Exception:
            pass
    return None, "rag_local_retrieval"


class RAGChatService:
    @staticmethod
    def answer_question(db: Session, question: str) -> Dict[str, Any]:
        blocked, _ = detect_prompt_injection(question)
        if blocked:
            return {
                "answer": "Your message was blocked by the prompt-injection safety filter. Please rephrase your product or troubleshooting question.",
                "engine": "guardrail_blocked",
                "sources": [],
            }

        lead_count = db.query(LeadRecord).count()
        job_count = db.query(ResearchJob).count()
        q_lower = question.lower()

        # Live DB telemetry query shortcut
        if any(w in q_lower for w in ("how many lead", "total lead", "my data", "database", "how many job")):
            return {
                "answer": f"Your database currently stores {lead_count} lead record(s) across {job_count} research job(s). Open Analytics to inspect category, city, and ML conversion breakdowns.",
                "engine": "live_db_query",
                "sources": ["sqlite:lead_records", "sqlite:research_jobs"],
            }

        hits = _retrieve_top_chunks(question, k=3)
        context = "\n".join(f"[{h['source']}] {h['text']}" for h in hits)
        synth, engine = _llm_synthesize(question, context)
        if not synth:
            synth = hits[0]["text"]
            if len(hits) > 1:
                synth += f"\n\nRelated: {hits[1]['text'][:220]}"

        return {
            "answer": synth,
            "engine": engine,
            "sources": [h["source"] for h in hits],
        }
