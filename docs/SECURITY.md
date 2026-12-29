# Scoutly AI — Security & Privacy

## 1. Implemented Defenses

| Control | Module | Details |
|---|---|---|
| **SSRF Protection** | `backend/security/ssrf.py` | Blocks `file`/`ftp`/`gopher` schemes, `localhost`, `metadata.google.internal`, private/loopback/link-local/multicast/reserved IPv4 & IPv6 ranges (including `169.254.169.254`), and revalidates DNS on every manual redirect hop (`max_redirects=3`, `verify=True`). Wired into `scraper_core.py` and authorized API calls. |
| **Spreadsheet Injection (CWE-1236)** | `backend/security/sanitization.py`, `frontend/src/api/client.js` | Escapes leading `=`, `+`, `-`, `@`, `\t`, `\r` with a single quote in both backend `.xlsx` exports (`save_to_excel`) and frontend CSV downloads. |
| **Prompt-Injection & Grounding** | `backend/security/guardrails.py` | Strips HTML/scripts/control chars, detects override/exfiltration patterns (`scoutly_injection_blocks_total`), wraps external text in `<untrusted_data>` with explicit instruction hierarchy, and verifies asserted contacts against raw evidence (`verify_grounding`). |
| **Auth, Sessions & mTLS** | `backend/services/auth_service.py`, `backend/security/guardrails.py` | `PBKDF2-SHA256` (120,000 iterations, 16-byte random salt) password hashing; SHA-256 hashed Bearer session tokens in `auth_sessions`; constant-time comparisons (`secrets.compare_digest`); optional `API_AUTH_TOKEN` and `REQUIRE_MTLS` header check (`X-Client-Cert-Verify: SUCCESS`). |
| **Redacted Logging & Secret Hygiene** | `backend/core/logging_utils.py`, `.gitignore` | Masks Bearer tokens, `api_key`/`token`/`secret`/`password` values, and URL-embedded proxy credentials. `.env` / `frontend/.env` are gitignored; proxy status omits URLs and passwords. |
| **Path Traversal & CORS** | `backend/main.py` | `/api/v1/exports/{filename}` rejects `/`, `\`, `..`, non-`.xlsx`, and resolves strictly within `backend/`. CORS disallows wildcard `*` combined with `allow_credentials=True`. |

## 2. Known Limitations (Pre-Public-Internet Hardening)

- **Multi-tenant row isolation:** Legacy `GET /api/v1/leads/saved` and analytics routes are workspace-wide (not yet filtered by `user_id`); `GET /api/v1/dashboard/me` scopes jobs/leads per signed-in user.
- **Hard auth enforcement on `/api/scrape/start`:** Enforced in the UI by default; set `REQUIRE_AUTH_FOR_SCRAPING=true` in production to enforce server-side.
- **Rate limiting & review moderation:** Per-domain outbound RPS throttling is implemented; inbound HTTP rate limiting (e.g., Redis/reverse proxy) and admin moderation for `/api/v1/reviews` remain recommended before public exposure.
- **Automated access compliance:** Prefer authorized `GOOGLE_PLACES_API_KEY` / `SERPER_API_KEY` / `GOOGLE_CSE_API_KEY` APIs; Selenium adapter does not solve or bypass CAPTCHAs.
