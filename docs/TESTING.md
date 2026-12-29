# Scoutly AI — Testing & Evaluation

## 1. Test Execution Commands

```powershell
# Backend test suite (configured via pytest.ini: pythonpath = backend)
python -m pytest -v

# Frontend production build verification
cd frontend
npm run build
```

## 2. Latest Verified Results

- **Pytest:** **43 / 43 passed** in `7.79s` (8 upstream deprecation warnings from `starlette.testclient`/`httpx` and SQLAlchemy `utcnow` column defaults).
- **Offline Evals (`POST /api/v1/evals/run`):** **1.0 / 1.0 (`passed_all: true`)** across 5 deterministic fixtures.
- **Frontend Build (`npm run build`):** **PASS** (2,064 modules, `4.31s`).
- **Live Google Maps Probe** (`"Software Companies in Lucknow, Uttar Pradesh, India"`, `limit=3`, headless Chromium): `3 / 3` Website URLs, `2 / 3` phones, `3 / 3` addresses, `1 / 3` email (triggered `\u003e` escape cleanup fix).

## 3. Test Module Inventory (10 Modules, 43 Tests)

| Module | Coverage |
|---|---|
| `test_taxonomy.py` | 11 `MASTER_TAXONOMY` verticals & query string format |
| `test_api_contract.py` | Legacy & v1 routes, temp SQLite isolation, cancel, parser edge cases, bulk-action validation, exports path-traversal guard, saved-search CRUD |
| `test_sanitization.py` | CWE-1236 formula-injection escaping |
| `test_security_ssrf.py` | Blocked private/loopback/metadata IPs, schemes, mocked DNS validation, DNS rebinding rejection |
| `test_ai_service.py` | Prompt parsing, 100-pt explainable lead scoring, grounded summarization |
| `test_outreach.py` | Outreach pitch templates & bulk-action validation |
| `test_analytics.py` | Analytics overview, industry/location aggregations, search history |
| `test_retrieval_guardrails.py` | Proxy rotation/quarantine/redaction, circuit breakers, async timeout & dedup, normalization/conflicts, injection/PII/grounding gates, Maps→SERP fallback, Prometheus `/metrics`, evals |
| `test_ai_ml_reviews.py` | ML conversion predictions, batch scoring, recommendations, 5-step AI agent & injection block, real reviews CRUD (pytest fixture DB isolation) |
| `test_saas_features.py` | Email auth lifecycle, plan switching, personal dashboard quotas, OAuth status/`503` handling, RAG chatbot citations, live DB count query & injection block |

## 4. Unmeasured Benchmarks
- Concurrent scraping p50/p95 latency: `[TBD: Add benchmark]`
- End-to-end RAG retrieval precision@k vs. dense embeddings: `[TBD: Add benchmark]`
- Frontend Playwright E2E / accessibility audit: `[TBD: Add Playwright suite]`
