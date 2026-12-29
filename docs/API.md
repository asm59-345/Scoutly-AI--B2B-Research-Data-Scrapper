# Scoutly AI — API Specification

Verified REST API reference matching `backend/main.py` (`v1.2.0`).

---

## 1. Root & Health

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | Service identity, version, and links (`/docs`, `/api/health`). |
| `GET` | `/api/health` | Live health check including SQLite `SELECT 1` probe. |

## 2. Legacy Compatibility Endpoints (Preserved)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/categories` | Returns all 11 `MASTER_TAXONOMY` verticals and subcategories. |
| `POST` | `/api/scrape/start` | Starts background research job (`JOB_<timestamp>` ID, collision-safe). Body: `category_group_id`, `selected_subcategories`, `country`, `state`, `city`, `limit` (1–100), `headless`. |
| `GET` | `/api/scrape/status/{job_id}` | Returns `{ status, logs, records }` from memory or SQLite fallback (includes `id`, `dedup_key`, `category`, `city`, `tags`, `notes`). |

## 3. Extended v1 Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/v1/jobs/{job_id}/cancel` | Signals safe cancellation for queued/running jobs. |
| `POST` | `/api/v1/research/parse-prompt` | Deterministic taxonomy-grounded natural-language query parser. |
| `POST` | `/api/v1/leads/summarize` | Evidence-grounded business summary using supplied fields only. |
| `POST` | `/api/v1/leads/draft-outreach` | Context-grounded outreach draft (`partnership`, `sales`, `introduction`). |
| `POST` | `/api/v1/leads/bulk-action` | Validated bulk actions: `pin`, `unpin`, `tag` (requires `tag_value`), `delete`. |
| `GET` | `/api/v1/leads/saved` | Query params: `limit` (1–500), `pinned_only`, `has_email`, `min_score`, `q`. |
| `POST` | `/api/v1/leads/{lead_id}/pin` | Toggles lead pin status. |
| `PUT` | `/api/v1/leads/{lead_id}/notes` | Updates `notes` and `tags` on a persisted lead. |
| `GET` | `/api/v1/analytics/overview` | Aggregated DB counts and email / decision-maker rates. |
| `GET` | `/api/v1/analytics/leads-by-industry` | Top 10 categories by lead count. |
| `GET` | `/api/v1/analytics/leads-by-location` | Top 10 cities by lead count. |
| `GET` | `/api/v1/search-history` | Recent `ResearchJob` runs (default `limit=20`). |
| `GET` | `/api/v1/exports` | Lists generated `.xlsx` export files. |
| `GET` | `/api/v1/exports/{filename}` | Safely downloads an `.xlsx` workbook (path-traversal guarded). |
| `GET` | `/api/v1/saved-searches` | Lists saved search presets. |
| `POST` | `/api/v1/saved-searches` | Creates a saved search preset (`name`, `prompt`, `search_parameters`). |
| `DELETE` | `/api/v1/saved-searches/{search_id}` | Deletes a saved search preset. |

---

## Deployment Note

The FastAPI backend uses Selenium/Chromium and SQLite. Deploy the backend on a container host (Docker, Render, Railway, Fly.io, Cloud Run) and point the Vercel-hosted Vite frontend at it via `VITE_API_BASE_URL`.

---

## 4. Retrieval Fallback, Guardrails & Observability Routes

| Method | Path | Description |
|---|---|---|
| `GET` | `/metrics`, `/api/v1/metrics` | Prometheus exposition metrics (`text/plain; version=0.0.4`). |
| `GET` | `/api/v1/metrics/json` | JSON snapshot of counters, gauges, and avg latency. |
| `POST` | `/api/v1/retrieve` | Async Maps/Places primary → authorized SERP fallback, cross-verification, raw snapshot hashing, versioned upsert. |
| `GET` | `/api/v1/proxies/status` | Redacted proxy pool health & circuit breaker states. |
| `GET` | `/api/v1/snapshots` | Raw snapshot provenance metadata (URL, timestamp, proxy ID, geo, SHA-256 hash). |
| `GET` | `/api/v1/audit` | Redacted audit trail entries. |
| `POST` | `/api/v1/leads/{lead_id}/soft-delete` | Soft-deletes a lead via `soft_deleted_leads`. |
| `POST` | `/api/v1/leads/{lead_id}/restore` | Restores a soft-deleted lead. |
| `GET` | `/api/v1/leads/soft-deleted` | Lists soft-deleted lead IDs. |
| `POST` | `/api/v1/evals/run` | Runs offline evals (taxonomy precision, grounding gate, prompt-injection defense, PII scrubbing, fallback accuracy). |
| `POST` | `/api/v1/guardrails/check` | Sanitizes untrusted text, checks prompt injection, wraps delimiters, scrubs PII. |
