# Scoutly AI — Evidence-Grounded B2B Research & Lead Intelligence

![Scoutly AI Pipeline](frontend/public/infographics/pipeline-flow.svg)

## Executive Summary

Scoutly AI is a full-stack B2B discovery, enrichment, and lead-intelligence system designed around one engineering principle: **strict evidence grounding over hallucinated completeness**. It pairs a deterministic-first retrieval and verification backend (FastAPI, SQLAlchemy, asyncio concurrency controls, SSRF/prompt-injection guardrails, and lightweight ML scoring) with a minimalist React/Vite workspace.

Every external record is normalized, cross-verified across primary and fallback sources, snapshotted with SHA-256 provenance hashes, scored transparently from observed fields, and exported with CWE-1236 formula-injection defenses.

---

## Problem Statement

Manual B2B market research and naive scraping pipelines break down in predictable ways:

1. **Stale directories vs. manual effort:** Commercial databases decay rapidly, while manual directory lookups require checking listings and `/contact` pages individually.
2. **Fragile single-source extraction:** Hardcoding a single DOM selector or API fails silently when layouts change (e.g., an earlier `data-item-id="authority"` bug in this repo produced **0 / 100** website URLs before our selector fix raised live extraction to **3 / 3**).
3. **LLM hallucinations & prompt injection:** Feeding raw web HTML directly into an LLM creates fake emails, fabricated metrics, and indirect prompt-injection vulnerabilities.
4. **Operational fragility:** Unbounded concurrency triggers `403`/`429` blocks, duplicate rows, and stuck background jobs across restarts.

---

## Proposed Solution & Key Innovations

| Layer | Implementation | Engineering Choice |
|---|---|---|
| **Retrieval & Fallback** | `backend/services/retrieval_service.py` | Google Maps / Places primary with automatic fallback to authorized SERP APIs (`serper` / `google_cse`) on miss, error, or incomplete records; cross-source merge flags conflicts (`geo_variance`, `phone_conflict`, `website_conflict`, `unverified_source`) instead of silently overwriting. |
| **Proxy & Concurrency** | `backend/core/proxy_manager.py`, `backend/core/concurrency.py` | Provider-agnostic proxy pools (`direct` + datacenter/residential/mobile), `403`/`429` quarantine, `Retry-After` parsing, jittered backoff, per-domain RPS caps, bounded `asyncio.Semaphore`, circuit breakers, and single-flight in-flight deduplication. |
| **Provenance & Upserts** | `backend/database/models_extended.py` | Hashed `raw_snapshots` (URL, timestamp, proxy ID, geo, SHA-256 hash), `entity_versions` for idempotent versioned upserts, `soft_deleted_leads`, and redacted `intelligence_audit_events`. |
| **AI Agent & RAG Chat** | `ai_agent_service.py`, `rag_service.py` | 5-step agent (`security_guard → intent_planning → ml_lead_ranking → outreach_generation → insight_synthesis`) and TF-IDF RAG assistant over `README.md`, `docs/*.md`, FAQs, and live DB counts. Optional `OPENAI_API_KEY` / `GEMINI_API_KEY` synthesis with deterministic grounded fallback. |
| **ML Conversion Scoring** | `backend/services/ml_service.py` | Dependency-free L2-regularized logistic regression over observed lead signals (auto-fits when pinned + unpinned labels exist; falls back to calibrated prior weights) with per-feature log-odds contributions and coverage-gap vertical recommendations. |
| **Security & Guardrails** | `backend/security/ssrf.py`, `guardrails.py`, `sanitization.py` | DNS-resolved private/loopback/metadata IP blocking with redirect revalidation, TLS verification, control/HTML stripping, `<untrusted_data>` delimiters, grounding gate verifying asserted contacts appear in raw evidence, PII/secret redaction, and CWE-1236 spreadsheet escaping. |
| **Auth, Quotas & Reviews** | `backend/services/auth_service.py`, `routes_saas.py` | PBKDF2-SHA256 email auth with SHA-256 hashed SQLite sessions, env-gated OAuth (`google`/`linkedin`/`github`), per-user dashboards, persisted plan quotas (`starter`/`growth`/`enterprise`), and real user-submitted reviews (zero fake testimonials). |

---

## System Architecture

```mermaid
flowchart LR
  UI["React 18 + Vite UI<br/>(Vercel SPA)"] -->|HTTPS / REST + Bearer| API["FastAPI Engine<br/>(Docker / Container Host)"]

  subgraph Core["Orchestration & Guardrails"]
    AUTH["Auth & Plan Quotas<br/>(PBKDF2 + Sessions)"]
    GRD["Guardrails<br/>(Injection · SSRF · PII)"]
    CON["Async Coordinator<br/>(Semaphore · Circuit · Dedup)"]
    PRX["ProxyManager<br/>(Pools · 403/429 Quarantine)"]
  end

  subgraph Intel["Retrieval, ML & GenAI"]
    MAPS["Primary: Maps / Places<br/>(Selenium / Places API)"]
    SERP["Fallback: Authorized SERP<br/>(Serper / Google CSE)"]
    NORM["Normalizer & Cross-Verifier<br/>(Conflict Flags)"]
    ML["ML Service<br/>(Logistic Score · Recs)"]
    RAG["RAG Chat & AI Agent<br/>(Local TF-IDF + Optional LLM)"]
  end

  subgraph Data["Persistence & Observability"]
    DB[("SQLite / PostgreSQL<br/>16 ORM Tables")]
    OBS["Prometheus /metrics<br/>Redacted JSON Logs · Evals"]
  end

  API --> AUTH & GRD & CON
  CON --> PRX
  CON --> MAPS
  MAPS -.->|miss / error / incomplete| SERP
  MAPS & SERP --> NORM
  NORM --> DB
  API --> ML & RAG
  ML & RAG --> DB
  API --> OBS
```

---

## Engineering Trade-offs & Evaluation

### Verified Measurements (This Repository)
- **Automated Test Suite (`python -m pytest -q`):** **43 / 43 passed** in **7.79s** across 10 test modules (isolated temporary SQLite DBs; mocked DNS for offline SSRF tests).
- **Offline Evaluation Suite (`POST /api/v1/evals/run`):** **1.0 / 1.0** (`passed_all: true`) across 5 deterministic fixtures: taxonomy parse precision, grounding gate accuracy, prompt-injection defense, PII/secret redaction, and mocked primary-miss → SERP fallback accuracy.
- **Live Google Maps Scrape Verification** (`"Software Companies in Lucknow, Uttar Pradesh, India"`, `limit=3`, headless Chromium):
  - Legacy baseline (5 Excel exports, 100 rows): **0 / 100** Website URLs, **6 / 100** phones, **0 / 100** emails.
  - Post-fix live test (`limit=3`): **3 / 3** Website URLs, **2 / 3** phones, **3 / 3** addresses, **1 / 3** email (led to adding `\u003e` JSON-escape cleanup in `scraper_core.py`).
- **Legacy DB Backfill (`backend/scripts/backfill_leads.py`):** **58 / 58** legacy `lead_records` updated from parent `ResearchJob` rows (`General B2B` / `Local Market` → `Corporate & Tech` / `Lucknow`).
- **Frontend Production Build (`npm run build`):** **2,064 modules**, built in **4.31s** (`vendor` 133.93 kB, `index` 145.69 kB, `icons` 33.85 kB, CSS 40.94 kB). Editorial WebP assets: `hero-workspace.webp` (46.1 kB), `workflow-scene.webp` (42.5 kB).
- **Latency & Load Benchmarks (p50/p95 under concurrent scraping):** `[TBD: Add benchmark]`
- **Large-Scale ML Calibration (real CRM won/lost labels vs. `is_pinned` proxy):** `[TBD: Add benchmark]`

### Key Architectural Trade-offs
- **Deterministic-first AI vs. LLM-only:** Rule-based taxonomy parsing, TF-IDF RAG retrieval, and logistic regression run with zero API cost and predictable latency; external LLMs (`OPENAI_API_KEY`/`GEMINI_API_KEY`) act purely as optional synthesis upgrades.
- **SQLite default vs. PostgreSQL + Celery:** SQLite enables zero-config local execution while SQLAlchemy ORM preserves portability to PostgreSQL. Long-running Selenium jobs currently execute via FastAPI `BackgroundTasks` (single-process in-memory status with SQLite fallback and startup stale-job recovery).
- **Split Deployment (Vercel + Container):** Vercel serves the Vite SPA via `vercel.json`; Selenium/Chromium and persistent SQLite require a container host (`backend/Dockerfile`).

---

## Tech Stack

- **Frontend:** React 18, Vite 5, TailwindCSS 3, Lucide React, Inter typography, custom SVG charts & infographics.
- **Backend:** FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, Selenium 4, BeautifulSoup4, Requests, Pandas, OpenPyXL.
- **Testing & Ops:** Pytest, `httpx` (`TestClient`), Docker / Docker Compose, Vercel SPA config, Prometheus exposition format.

---

## Folder Structure

```text
.
├── backend/
│   ├── main.py                  # Core app, legacy routes, analytics, exports, saved searches (22 routes)
│   ├── routes_intelligence.py   # Metrics, retrieve, snapshots, audit, evals, agent, ML, reviews (18 routes)
│   ├── routes_saas.py           # Auth, OAuth URLs, billing plans, dashboard, RAG chat (10 routes)
│   ├── scraper_core.py          # GoogleMapsScraper, MASTER_TAXONOMY, SSRF-safe crawling, sanitized XLSX
│   ├── core/                    # config, concurrency, proxy_manager, metrics, logging_utils
│   ├── database/                # connection.py, models.py (9 tables), models_extended.py (7 tables)
│   ├── providers/               # DiscoveryProvider ABC + SeleniumGoogleMapsProvider adapter
│   ├── schemas/                 # intelligence.py (Pydantic v2 contracts)
│   ├── scripts/                 # backfill_leads.py (idempotent parent-job metadata backfill)
│   ├── security/                # ssrf.py, sanitization.py, guardrails.py
│   ├── services/                # ai_service, ai_agent_service, analytics_service, auth_service,
│   │                            # eval_service, job_queue, ml_service, normalization,
│   │                            # outreach_service, rag_service, retrieval_service
│   ├── tests/                   # 10 pytest modules (43 tests)
│   ├── Dockerfile               # python:3.11-slim + Chromium + chromedriver
│   └── requirements.txt
├── frontend/
│   ├── index.html               # Inter font + theme pre-hydration script
│   ├── public/
│   │   ├── images/              # hero-workspace.webp, workflow-scene.webp
│   │   └── infographics/        # pipeline-flow.svg, architecture-overview.svg
│   └── src/
│       ├── api/client.js        # VITE_API_BASE_URL helper, CSV formula sanitizer, lead key helper
│       ├── components/          # AIAgentPanel, AuthModal, CommandPalette, ErrorBoundary, LeadDrawer,
│       │                        # SavedLeadsView, SettingsView, SiteFooter, SupportChatWidget, WorkspaceSidebar
│       └── pages/               # Home, About, Services, HowItWorks, Pricing, Reviews, FAQ, Dashboard, Analytics
├── docs/                        # 10 engineering & audit docs
├── docker-compose.yml
├── pytest.ini                   # pythonpath = backend, testpaths = backend/tests
├── vercel.json                  # Vite-only SPA deployment config
├── .env.example
└── frontend/.env.example
```

---

## Quick Start

```powershell
# 1. Backend
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000

# 2. Frontend (separate terminal)
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173

# 3. Run all automated tests (from repository root)
python -m pytest -v

# 4. Production frontend build
cd frontend
npm run build
```

Local URLs:
- Frontend UI: `http://127.0.0.1:5173/` (defaults to Home; click **Workspace** or **Sign in**)
- API Health: `http://127.0.0.1:8000/api/health`
- Swagger Docs: `http://127.0.0.1:8000/docs`
- Prometheus Metrics: `http://127.0.0.1:8000/metrics`

---

## Future Research Directions

1. **True outcome-calibrated lead ranking:** Replace the `is_pinned` proxy label with explicit CRM funnel states (`contacted → replied → won/lost`) for calibrated probability estimation and Platt scaling.
2. **Distributed job execution:** Move long-running scraping jobs from in-process `BackgroundTasks` behind a Celery + Redis worker queue with PostgreSQL and object-storage exports.
3. **Dense + hybrid RAG retrieval:** Benchmark local TF-IDF chunk retrieval against embedding/BM25 hybrid search on real user troubleshooting queries (`[TBD: Add benchmark]`).
4. **Provider-level accuracy evals:** Add an automated labeled gold-set comparing Google Places API vs. Selenium vs. SERP fallback precision/recall across geographies.

---

## Documentation Index

- [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) — End-to-end data flow, orchestration, fallback, guardrails, and trade-offs
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Layer boundaries, dependency direction, and data model
- [docs/API.md](docs/API.md) — Complete verified reference of all 50 route bindings
- [docs/SECURITY.md](docs/SECURITY.md) — Threat model, SSRF, injection defense, auth/mTLS, and export safety
- [docs/TESTING.md](docs/TESTING.md) — Test matrix, eval harness, and commands
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel + container host deployment, env vars, and rollback
- [docs/PRD.md](docs/PRD.md) & [docs/TRD.md](docs/TRD.md) — Product & technical requirements
- [docs/CURRENT_STATE_AUDIT.md](docs/CURRENT_STATE_AUDIT.md) & [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) — Historical baseline audit & roadmap
