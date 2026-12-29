# Scoutly AI — Technical Requirements Document (TRD)

## 1. Runtime & Dependencies
- **Backend (`backend/requirements.txt`):** Python 3.11+ (tested locally on 3.14.7), `fastapi>=0.110.0`, `uvicorn>=0.28.0`, `selenium>=4.18.1`, `webdriver-manager>=4.0.1`, `beautifulsoup4>=4.12.3`, `requests>=2.31.0`, `pandas>=2.2.1`, `openpyxl>=3.1.2`, `pydantic>=2.6.4`, `sqlalchemy>=2.0.0`, `pytest>=8.0.0`, `httpx>=0.27.0`.
- **Frontend (`frontend/package.json`):** React `^18.2.0`, `react-dom`, `lucide-react ^1.64.0`, Vite `^5.2.0`, TailwindCSS `^3.4.3`, PostCSS/Autoprefixer.

## 2. Core Interfaces & Contracts
- **Legacy Preservation:** `GET /api/categories`, `POST /api/scrape/start` (`JOB_<timestamp>` ID format with collision suffix), `GET /api/scrape/status/{job_id}`.
- **Provider Abstraction:** `backend/providers/base.py:DiscoveryProvider` (`search_and_extract`, `shutdown`).
- **Retrieval Contract:** `RetrieveRequest` / `NormalizedLead` / `RawSnapshotSchema` in `backend/schemas/intelligence.py`.
- **Plan Catalog:** `starter` (100 leads / 15 jobs), `growth` (2,500 leads / 200 jobs), `enterprise` (25,000 leads / 2,000 jobs) in `backend/services/auth_service.py`.

## 3. Reliability, Security & Failure Handling
- **Concurrency Defaults (`core/config.py`):** `MAX_CONCURRENT_REQUESTS=6`, `PER_DOMAIN_RATE_LIMIT_RPS=1.0`, `REQUEST_TIMEOUT_SECONDS=12.0`, `CIRCUIT_FAILURE_THRESHOLD=3`, `CIRCUIT_RESET_SECONDS=60.0`, `EXECUTOR_MAX_WORKERS=2`.
- **Proxy Handling:** `403`/`429` trigger quarantine (`PROXY_QUARANTINE_SECONDS=300`); `5xx`/errors trigger cooldown (`PROXY_COOLDOWN_SECONDS=60`) with jittered exponential backoff and `Retry-After` parsing.
- **Restart Recovery:** `recover_stale_jobs()` marks orphaned `Running` jobs as `Failed` on FastAPI lifespan startup; `coordinator.shutdown()` cleans up executor workers on shutdown.
- **Data Integrity:** `dedup_key = SHA256(alnum(firm_name)::alnum(city)::alnum(website))`; `raw_snapshots` store SHA-256 content hashes; `entity_versions` track idempotent updates.

## 4. Constraints & Known Gaps
- `contact_evidence`, `research_projects`, `export_artifacts`, and `audit_logs` tables exist in `models.py` as reserved schema (extended routes use `raw_snapshots`, `entity_versions`, `intelligence_audit_events`).
- Unmeasured throughput/latency benchmarks are marked `[TBD: Add benchmark]` in `README.md` and `TESTING.md`.
