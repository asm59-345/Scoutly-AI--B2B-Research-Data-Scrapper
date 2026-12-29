# Scoutly AI — B2B Research & Lead Intelligence Platform

Evidence-grounded B2B lead intelligence workspace combining conversational search, Google Maps + authorized SERP fallback, SSRF-safe contact enrichment, ML conversion scoring, personalized dashboards, RAG support chat, and safe spreadsheet exports.

![Scoutly AI Pipeline](frontend/public/infographics/pipeline-flow.svg)

## Key Capabilities

- **Auth & Personalized Dashboards:** Email sign-up/sign-in (PBKDF2-SHA256 + hashed SQLite sessions), env-configured OAuth for Google/LinkedIn/GitHub, per-user job history, and monthly quota tracking (`#/dashboard`).
- **AI Agent & GenAI:** 5-step autonomous workflow (`POST /api/v1/agent/run`: injection guard → intent parse → ML ranking → outreach drafts → insights) with optional `OPENAI_API_KEY` / `GEMINI_API_KEY` and grounded deterministic fallback.
- **ML Prediction & Recommendations:** Logistic conversion probability with feature contributions (`POST /api/v1/ml/predict-lead`), batch tier donut chart (`GET /api/v1/ml/predict-batch`), and coverage-gap vertical recommendations (`GET /api/v1/ml/recommendations`).
- **RAG Support Chatbot:** Floating assistant (`POST /api/v1/chat/ask`) indexing `README.md`, `docs/*.md`, FAQs, and live DB counts with source citations.
- **Working Pricing & Quotas:** `Starter` ($0 · 100 leads), `Growth` ($39/mo annual · 2,500 leads), and `Enterprise` ($159/mo annual · 25,000 leads) persisted in SQLite (`POST /api/v1/billing/select-plan`, Stripe-ready via `STRIPE_SECRET_KEY`).
- **Reviews, Ratings & Q&A:** Persisted 1–5 star user reviews (`GET/POST /api/v1/reviews`, zero fake testimonials) and full FAQ page (`#/faq`).
- **Retrieval, Proxy & Observability:** Provider-agnostic `ProxyManager`, circuit breakers, bounded asyncio concurrency, raw hashed snapshots, versioned upserts, soft delete, prompt-injection guards, SSRF protection, CWE-1236 CSV/Excel sanitization, redacted JSON logs, Prometheus `/metrics`, and offline evals (`POST /api/v1/evals/run`).

![Architecture Overview](frontend/public/infographics/architecture-overview.svg)

## Quickstart

### Backend (FastAPI + SQLite + Chromium)
```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
- Health: `http://127.0.0.1:8000/api/health`
- Swagger Docs: `http://127.0.0.1:8000/docs`
- Prometheus Metrics: `http://127.0.0.1:8000/metrics`

### Frontend (React + Vite + TailwindCSS)
```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
- Open `http://127.0.0.1:5173/` (defaults to Home; click **Workspace** or **Sign in**).

## Environment Variables

Copy [`.env.example`](.env.example) (backend) and [`frontend/.env.example`](frontend/.env.example) (frontend):
- `ALLOWED_ORIGINS` — comma-separated frontend origins
- `VITE_API_BASE_URL` — deployed backend container URL for Vercel builds
- `REQUIRE_AUTH_FOR_SCRAPING` — set `true` in production to enforce Bearer session auth on `/api/scrape/start`
- `GOOGLE_CLIENT_ID`, `LINKEDIN_CLIENT_ID`, `GITHUB_CLIENT_ID`, `OAUTH_CALLBACK_URL` — enable OAuth buttons
- `PROXY_MODE`, `PROXY_POOL_DATACENTER`, `PROXY_POOL_RESIDENTIAL`, `PROXY_POOL_MOBILE` — proxy rotation pools
- `GOOGLE_PLACES_API_KEY`, `SERP_PROVIDER`, `SERPER_API_KEY`, `GOOGLE_CSE_API_KEY`, `GOOGLE_CSE_CX` — authorized retrieval/fallback APIs
- `OPENAI_API_KEY`, `GEMINI_API_KEY`, `STRIPE_SECRET_KEY` — optional LLM & billing integrations

## Automated Tests

Run from repository root:
```bash
python -m pytest -v
```
Covers taxonomy, API contracts, legacy compatibility, SSRF & DNS rebinding, CWE-1236 sanitization, proxy quarantine, circuit breakers, normalization/conflicts, prompt-injection/grounding guardrails, offline evals, AI agent, ML predictions, reviews, email auth, plan switching, personal dashboard, and RAG chatbot.

## Deployment

- **Frontend (Vercel):** Uses [`vercel.json`](vercel.json) to build `frontend/dist` with SPA rewrites. Set `VITE_API_BASE_URL` in Vercel Project Settings.
- **Backend (Docker / Cloud Run / Render / Railway / Fly.io):** Deploy [`backend/Dockerfile`](backend/Dockerfile) with `ALLOWED_ORIGINS` pointing to your Vercel domain.

## Documentation

Full API reference in [`docs/API.md`](docs/API.md), plus architecture, security, testing, PRD, TRD, and deployment docs in [`docs/`](./docs).
