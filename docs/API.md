# Scoutly AI — API Reference (50 Verified Route Bindings)

All routes below are verified directly against `backend/main.py`, `backend/routes_intelligence.py`, and `backend/routes_saas.py`.

## 1. Core, Legacy & Workspace Routes (`backend/main.py`)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/` | Service identity, version (`1.2.0`), links to `/docs` & `/api/health`. |
| `GET` | `/api/health` | Live health probe executing `SELECT 1` on SQLite/DB. |
| `GET` | `/api/categories` | Returns all 11 `MASTER_TAXONOMY` verticals & subcategories. |
| `POST` | `/api/scrape/start` | Starts async job (`JOB_<timestamp>`, collision-safe). Attaches `user_id` if Bearer token sent; enforces auth when `REQUIRE_AUTH_FOR_SCRAPING=true`. |
| `GET` | `/api/scrape/status/{job_id}` | Live memory state with SQLite fallback (`id`, `dedup_key`, `category`, `city`, `tags`, `notes`). Returns `200` with `status: "Not Found"` for unknown IDs (legacy contract). |
| `POST` | `/api/v1/jobs/{job_id}/cancel` | Signals safe cancellation via `threading.Event`. |
| `POST` | `/api/v1/research/parse-prompt` | Deterministic taxonomy & geo parser (`limit` 1–100). |
| `POST` | `/api/v1/leads/summarize` | Evidence-grounded business summary from provided inputs only. |
| `POST` | `/api/v1/leads/draft-outreach` | Outreach draft generator (`partnership`, `sales`, `introduction`). |
| `POST` | `/api/v1/leads/bulk-action` | Validated actions: `pin`, `unpin`, `tag` (`tag_value` required), `delete`. |
| `GET` | `/api/v1/leads/saved` | Query params: `limit` (1–500), `pinned_only`, `has_email`, `min_score`, `q`. |
| `POST` | `/api/v1/leads/{lead_id}/pin` | Toggles `is_pinned`. |
| `PUT` | `/api/v1/leads/{lead_id}/notes` | Updates `notes` and `tags`. |
| `GET` | `/api/v1/analytics/overview` | Total leads, jobs, completed jobs, email/phone/DM counts & rates. |
| `GET` | `/api/v1/analytics/leads-by-industry` | Top 10 categories by lead count. |
| `GET` | `/api/v1/analytics/leads-by-location` | Top 10 cities by lead count. |
| `GET` | `/api/v1/search-history` | Recent `ResearchJob` runs (`limit` 1–100). |
| `GET` | `/api/v1/exports` | Lists `.xlsx` files in `backend/`. |
| `GET` | `/api/v1/exports/{filename}` | Path-traversal-safe `.xlsx` download. |
| `GET` | `/api/v1/saved-searches` | Lists saved search presets. |
| `POST` | `/api/v1/saved-searches` | Creates a saved search preset. |
| `DELETE` | `/api/v1/saved-searches/{search_id}` | Deletes a saved search preset. |

## 2. Intelligence, Retrieval, Guardrails & Observability (`backend/routes_intelligence.py`)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/metrics`, `/api/v1/metrics` | Prometheus text exposition (`text/plain; version=0.0.4`). |
| `GET` | `/api/v1/metrics/json` | JSON snapshot of counters, gauges, avg latencies. |
| `GET` | `/api/v1/proxies/status` | Redacted proxy pool status & circuit states (optional auth/mTLS). |
| `POST` | `/api/v1/retrieve` | Async Maps/Places → SERP fallback, cross-verify, snapshot hash, versioned upsert (optional auth/mTLS). |
| `GET` | `/api/v1/snapshots` | Raw snapshot provenance list (optional auth/mTLS). |
| `GET` | `/api/v1/audit` | Redacted audit trail (optional auth/mTLS). |
| `POST` | `/api/v1/leads/{lead_id}/soft-delete` | Adds row to `soft_deleted_leads` (optional auth/mTLS). |
| `POST` | `/api/v1/leads/{lead_id}/restore` | Removes soft-delete marker (optional auth/mTLS). |
| `GET` | `/api/v1/leads/soft-deleted` | Lists soft-deleted lead IDs (optional auth/mTLS). |
| `POST` | `/api/v1/evals/run` | Runs 5 offline grounding/precision/injection/PII/fallback evals (optional auth/mTLS). |
| `POST` | `/api/v1/guardrails/check` | Injection scan, delimiter wrap, PII scrub preview. |
| `POST` | `/api/v1/agent/run` | 5-step AI agent (`security_guard → intent_planning → ml_lead_ranking → outreach_generation → insight_synthesis`). |
| `POST` | `/api/v1/ml/predict-lead` | Logistic conversion probability + feature contributions. |
| `GET` | `/api/v1/ml/predict-batch` | Batch ML scores & `high`/`medium`/`low` tier counts. |
| `GET` | `/api/v1/ml/recommendations` | Coverage-gap vertical recommendations from DB. |
| `GET` | `/api/v1/reviews` | Persisted reviews, average rating, 1–5 star distribution. |
| `POST` | `/api/v1/reviews` | Submits sanitized, injection-checked 1–5 star review. |

## 3. Auth, Billing, Dashboard & RAG Chat (`backend/routes_saas.py`)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/v1/auth/providers` | Reports which OAuth client IDs are configured. |
| `POST` | `/api/v1/auth/register` | Creates `auth_users` account (`PBKDF2-SHA256`) + returns session token. |
| `POST` | `/api/v1/auth/login` | Verifies password, creates hashed session token. |
| `POST` | `/api/v1/auth/logout` | Deletes Bearer session token from `auth_sessions`. |
| `GET` | `/api/v1/auth/me` | Returns authenticated user profile & plan quotas (`401` if invalid). |
| `GET` | `/api/v1/auth/oauth/{provider}` | OAuth authorize URL for `google`/`linkedin`/`github` (`503` if env var missing). |
| `GET` | `/api/v1/billing/plans` | Lists `starter`, `growth`, `enterprise` catalog & quotas. |
| `POST` | `/api/v1/billing/select-plan` | Switches authenticated user's persisted plan & billing cycle. |
| `GET` | `/api/v1/dashboard/me` | Per-user jobs, quota usage %, and workspace total. |
| `POST` | `/api/v1/chat/ask` | TF-IDF RAG assistant over docs/FAQs + live DB counts (optional OpenAI/Gemini synthesis). |

*Note: Optional `API_AUTH_TOKEN` and `REQUIRE_MTLS` apply to routes carrying `require_optional_auth`.*
