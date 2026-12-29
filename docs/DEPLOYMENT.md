# Scoutly AI — Deployment Guide

## 1. Recommended Topology

Selenium/Chromium automation and persistent SQLite storage cannot run reliably on serverless functions. Deploy as two decoupled services:

- **Frontend (`vercel.json`):** Vite SPA on Vercel (`outputDirectory: frontend/dist`, catch-all rewrite to `/index.html`).
- **Backend (`backend/Dockerfile`):** FastAPI + Chromium (`python:3.11-slim`, `chromium`, `chromium-driver`, healthcheck on `/api/health`) on a container host (Docker, Google Cloud Run, Render, Railway, or Fly.io).

## 2. Environment Variables

### Vercel (Frontend)
- `VITE_API_BASE_URL` — Public HTTPS URL of your backend container (no trailing slash).

### Backend Container (see `.env.example`)
- **Required for prod:** `ALLOWED_ORIGINS` (your Vercel URL), `FRONTEND_URL`, `DATABASE_URL` (`postgresql://...` recommended for multi-replica prod).
- **Auth & Billing:** `REQUIRE_AUTH_FOR_SCRAPING=true`, `OAUTH_CALLBACK_URL`, `GOOGLE_CLIENT_ID`, `LINKEDIN_CLIENT_ID`, `GITHUB_CLIENT_ID`, `STRIPE_SECRET_KEY`.
- **Optional Auth/mTLS on intel routes:** `API_AUTH_TOKEN`, `REQUIRE_MTLS=false`, `MTLS_CLIENT_CERT_HEADER`.
- **Proxy Pools:** `PROXY_MODE=direct|pool`, `PROXY_POOL_DATACENTER`, `PROXY_POOL_RESIDENTIAL`, `PROXY_POOL_MOBILE`, `PROXY_COOLDOWN_SECONDS`, `PROXY_QUARANTINE_SECONDS`.
- **Authorized APIs:** `GOOGLE_PLACES_API_KEY`, `SERP_PROVIDER=disabled|serper|google_cse`, `SERPER_API_KEY`, `GOOGLE_CSE_API_KEY`, `GOOGLE_CSE_CX`.
- **Optional LLM Synthesis:** `OPENAI_API_KEY`, `GEMINI_API_KEY`.

## 3. Local Docker Compose

```bash
docker-compose up -d --build
```
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000` (health: `/api/health`, metrics: `/metrics`)

## 4. Production Smoke-Test Checklist
1. `GET /api/health` returns `{"status": "healthy", "database": "sqlite_connected"}` (or Postgres OK).
2. `POST /api/v1/evals/run` returns `passed_all: true`.
3. `GET /metrics` returns Prometheus exposition lines.
4. Vercel frontend loads `/#/`, `/#/pricing`, `/#/faq`, `/#/reviews`, and connects cleanly with zero CORS errors.
5. Rollback: redeploy previous container image tag / Vercel deployment; DB schema changes are additive only (`models_extended.py`).
