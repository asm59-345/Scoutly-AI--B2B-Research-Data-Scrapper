# Scoutly AI — System Design

![Architecture Overview](../frontend/public/infographics/architecture-overview.svg)

## 1. End-to-End Request & Retrieval Flow

Scoutly AI separates synchronous, low-latency interactive APIs (parsing, auth, analytics, ML inference, RAG chat) from asynchronous, IO-bound extraction workflows (Selenium Maps jobs and Maps→SERP fallback retrieval).

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant FE as React/Vite SPA
  participant API as FastAPI Router
  participant Guard as Guardrails & Auth
  participant Coord as AsyncCoordinator
  participant PM as ProxyManager
  participant Primary as Maps / Places
  participant FB as SERP Fallback API
  participant Norm as Normalizer & Verifier
  participant DB as SQLite / Postgres

  User->>FE: Enter goal or structured search
  FE->>API: POST /api/v1/retrieve (or /api/scrape/start)
  API->>Guard: Check auth (optional/env-enforced) + prompt-injection scan
  Guard-->>API: OK (or blocked + metric++)
  API->>PM: select_proxy() (round-robin healthy node)
  API->>Coord: run_guarded(key, circuit="maps_primary")
  Coord->>Primary: Fetch listings (semaphore + domain lock + timeout)
  alt Primary misses, errors, circuit open, or returns incomplete records
    Coord->>FB: Authorized SERP query (serper / google_cse)
    FB-->>Norm: Fallback candidates (flagged unverified_source)
  end
  Primary-->>Norm: Primary candidates
  Norm->>Norm: Normalize phone/URL/address/email + cross-verify conflicts
  Norm->>DB: Save raw_snapshots (SHA-256) + versioned upsert + audit event
  API-->>FE: NormalizedLead[] + conflict flags + persistence stats
```

## 2. Core Components & Responsibilities

| Component | Path | Responsibility |
|---|---|---|
| **API Layer** | `main.py`, `routes_intelligence.py`, `routes_saas.py` | 50 HTTP bindings split cleanly into legacy/workspace routes, intelligence/observability routes, and SaaS auth/billing/RAG routes. |
| **Auth & Quota Engine** | `services/auth_service.py` | PBKDF2-SHA256 email signup/login, SHA-256 hashed session tokens in `auth_sessions`, env-driven OAuth URL generation (`google`, `linkedin`, `github`), plan quota tracking (`starter` / `growth` / `enterprise`). |
| **Async Orchestrator** | `core/concurrency.py` | Enforces bounded `asyncio.Semaphore`, per-domain `asyncio.Lock`, `CircuitBreaker` (`closed` / `half_open` / `open`), single-flight in-flight deduplication, isolated `ThreadPoolExecutor` for sync SDKs, strict timeouts, and graceful shutdown. |
| **Proxy & Rate Control** | `core/proxy_manager.py` | Provider-agnostic pools (`direct` + datacenter/residential/mobile), `403`/`429` quarantine, `Retry-After` parsing, jittered exponential backoff, per-domain RPS throttle, UA/Accept-Language rotation, redacted status summaries. |
| **Scraper Pipeline** | `scraper_core.py`, `providers/selenium_maps.py`, `services/job_queue.py` | Headless/visible Chrome extraction wrapped behind `DiscoveryProvider`; SSRF-safe website crawling via `safe_requests_get`; CWE-1236 Excel cell sanitization; `threading.Event` cancellation; startup recovery for stale `Running` jobs. |
| **Normalization & Verification** | `services/normalization.py` | Strips Maps icon glyphs, validates email/phone/URL formats, merges primary & fallback hits, flags `geo_variance`, `phone_conflict`, `website_conflict`, and `unverified_source`. |
| **ML & Recommendations** | `services/ml_service.py` | L2-regularized logistic regression fit dynamically when pinned & unpinned labels exist (else calibrated prior weights); outputs conversion probability, tier (`high`/`medium`/`low`), feature contributions, and coverage-gap vertical recommendations. |
| **AI Agent & RAG Chat** | `services/ai_agent_service.py`, `services/rag_service.py` | Multi-step agent workflow and local TF-IDF RAG assistant indexing `README.md`, `docs/*.md`, static FAQs, and live DB counts. Optional OpenAI/Gemini synthesis with deterministic grounded fallback. |
| **Observability & Evals** | `core/metrics.py`, `core/logging_utils.py`, `services/eval_service.py` | Thread-safe Prometheus text exposition (`/metrics`), secret-redacted JSON logs, and offline evaluation harness (`POST /api/v1/evals/run`). |

## 3. Data Flow & Background Job Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Queued: POST /api/scrape/start
  Queued --> Running: BackgroundTasks worker starts
  Running --> Running: Extract place -> SSRF-safe crawl -> score -> upsert
  Running --> Cancelled: POST /api/v1/jobs/{id}/cancel
  Running --> Completed: All subcategories finished
  Running --> Failed: Unhandled exception
  Running --> Failed: Server restart (recover_stale_jobs)
  Completed --> [*]
  Cancelled --> [*]
  Failed --> [*]
```

- **Status Polling Compatibility:** `GET /api/scrape/status/{job_id}` reads live state from `active_jobs_progress` and transparently falls back to SQLite (`research_jobs` + `lead_records`) for completed or post-restart jobs.
- **Idempotency & Provenance:** Every `retrieve_with_fallback` persistence cycle computes a SHA-256 hash of the serialized payload (`raw_snapshots`) and appends to `entity_versions` only when the hash or enriched fields change. Deduplication uses `SHA256(alnum(firm_name)::alnum(city)::alnum(website))`.

## 4. Fallbacks, Circuit Breakers & Guardrails

1. **Primary → Fallback Policy:** Triggered on primary exception, open circuit, zero results, or incomplete records (missing website or both phone and email).
2. **Circuit Breaker:** Opens after `CIRCUIT_FAILURE_THRESHOLD` (default `3`) failures; transitions to `half_open` after `CIRCUIT_RESET_SECONDS` (default `60s`) for a single probe. State is exported as `scoutly_circuit_breaker_state` (`0=closed`, `1=half_open`, `2=open`).
3. **SSRF & TLS Defense:** Outbound enrichment uses `security/ssrf.py:safe_requests_get` (`verify=True`, `allow_redirects=False` with manual redirect revalidation against DNS-resolved public IPs only).
4. **Prompt-Injection & Grounding:** All untrusted text passes `detect_prompt_injection`, HTML/control stripping, and `<untrusted_data>` delimiter wrapping with explicit instruction hierarchy before optional LLM calls. `verify_grounding` rejects asserted contacts absent from raw source evidence.

## 5. Scalability Constraints & Target Topology

| Area | Current Implementation | Production Scaling Path |
|---|---|---|
| **Database** | SQLite (`scoutly.db`), single-writer lock | Set `DATABASE_URL` to managed PostgreSQL (no ORM rewrite required). |
| **Job Execution** | FastAPI `BackgroundTasks` + in-memory progress map | Celery/RQ + Redis workers for multi-replica polling and horizontal Chromium scaling. |
| **Exports** | Local `.xlsx` files inside `backend/` | Private object storage (S3/GCS) with signed download URLs. |
| **Rate Limiting & Auth** | Per-process token/RPS map + optional `API_AUTH_TOKEN` / `REQUIRE_MTLS` / session auth | Reverse-proxy rate limiting (Redis-backed) + mandatory `REQUIRE_AUTH_FOR_SCRAPING=true`. |

## 6. Latency vs. Accuracy Trade-offs

| Decision | Latency Impact | Accuracy / Safety Impact |
|---|---|---|
| **Maps + SERP auto-fallback** | Adds a secondary API round-trip on incomplete/empty primary results | Increases URL/contact recall and enables cross-source conflict flagging |
| **Per-domain RPS lock + jittered backoff** | Caps crawl throughput per host (`PER_DOMAIN_RATE_LIMIT_RPS=1.0`) | Reduces `403`/`429` blocks and avoids overwhelming target websites |
| **SSRF DNS revalidation per redirect** | Minor DNS lookup overhead per hop | Blocks DNS rebinding and cloud metadata access (`169.254.169.254`) |
| **Deterministic TF-IDF RAG & logistic model** | Sub-millisecond local inference (no external network call) | Fully reproducible and grounded; lower semantic recall than dense embeddings (`[TBD: Add benchmark]`) |
| **End-to-end p50/p95 load benchmark** | `[TBD: Add benchmark]` | `[TBD: Add benchmark]` |
