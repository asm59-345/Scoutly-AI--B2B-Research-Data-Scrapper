# Scoutly AI — Architecture Overview

## 1. Dependency Direction

```mermaid
flowchart TD
  FE["frontend/src (React 18 + Vite)<br/>Pages · Components · api/client.js"]
  RT["Routers<br/>main.py · routes_intelligence.py · routes_saas.py"]
  SV["Services<br/>retrieval · normalization · ai_agent · ml · rag · auth · eval · job_queue"]
  SC["Security & Schemas<br/>ssrf · sanitization · guardrails · schemas/intelligence.py"]
  CO["Core Infrastructure<br/>config · concurrency · proxy_manager · metrics · logging_utils"]
  PR["Providers<br/>base.py (ABC) · selenium_maps.py → scraper_core.py"]
  DB["Database<br/>connection.py · models.py · models_extended.py"]

  FE --> RT
  RT --> SV & SC & CO
  SV --> PR & SC & CO & DB
  PR --> SC
```

## 2. Database Schema (16 ORM Tables)

### Core Tables (`backend/database/models.py`)
| Table | Purpose | Active Usage |
|---|---|---|
| `users` | Legacy/relational user record synced on email signup | Synced via `auth_service.py` |
| `research_projects` | Project grouping container | Schema ready (no CRUD routes yet) |
| `research_jobs` | Job config, `user_id`, status (`Queued`/`Running`/`Completed`/`Failed`/`Cancelled`), timestamps | Active |
| `job_progress_events` | Persisted execution log stream | Active |
| `lead_records` | Deduplicated businesses (`dedup_key` unique), contact fields, category/geo, score, pin/notes/tags | Active |
| `contact_evidence` | Field-level source snippet table | Schema ready (not yet populated by scraper) |
| `saved_searches` | Reusable query presets | Active (`/api/v1/saved-searches`) |
| `export_artifacts` | Export metadata catalog | Schema ready (files currently listed directly from disk) |
| `audit_logs` | Legacy user audit table | Schema ready |

### Extended Tables (`backend/database/models_extended.py`)
| Table | Purpose | Active Usage |
|---|---|---|
| `raw_snapshots` | URL, timestamp, proxy ID, geo, SHA-256 content hash, JSON payload preview | Active (`/api/v1/retrieve`, `/api/v1/snapshots`) |
| `entity_versions` | Versioned upsert history per `dedup_key` with flags & snapshot hash | Active (`/api/v1/retrieve`) |
| `soft_deleted_leads` | Non-destructive soft-delete markers | Active (`/api/v1/leads/{id}/soft-delete`, `/restore`) |
| `intelligence_audit_events` | Secret-redacted operational audit log | Active (`/api/v1/audit`) |
| `user_reviews` | Real user-submitted 1–5 star ratings & feedback | Active (`/api/v1/reviews`) |
| `auth_users` | Email/OAuth identities, PBKDF2 password hash, `plan_id`, `billing_cycle` | Active (`/api/v1/auth/*`, `/api/v1/billing/*`) |
| `auth_sessions` | SHA-256 hashed Bearer session tokens | Active (`/api/v1/auth/*`) |

## 3. Frontend Routing & Module Layout

Hash-based routing in `frontend/src/App.jsx` avoids server-rewrite dependencies across local Vite and Vercel SPA hosting:

- **Public pages (`#/` default → Home):** `home`, `about`, `services`, `how-it-works`, `pricing`, `reviews`, `faq`
- **Workspace views:** `dashboard`, `workspace`, `live`, `saved`, `analytics`, `settings`
- **Persistent overlays:** `AuthModal`, `SupportChatWidget`, `CommandPalette` (`Ctrl/Cmd+K`), `LeadDrawer`, `ErrorBoundary`
- **Design tokens (`index.css`):** Warm alabaster `#FAF9F6` (light), deep carbon `#0B0D12` (dark), single indigo accent `#5B50E6` / `#8178F6`, `16.5px` Inter base scale.

## 4. Key Architecture Decisions

1. **Additive Modularity:** Extended routes live in `routes_intelligence.py` and `routes_saas.py`, and new ORM tables live in `models_extended.py`, preserving all legacy Lead Harvester contracts (`GET /api/categories`, `POST /api/scrape/start`, `GET /api/scrape/status/{job_id}`).
2. **Adapter Pattern for Extraction:** `SeleniumGoogleMapsProvider` wraps `GoogleMapsScraper` behind `DiscoveryProvider` (`providers/base.py`), enabling drop-in replacement with authorized Places/B2B APIs.
3. **Single-Origin Env Switch:** `frontend/src/api/client.js` reads `VITE_API_BASE_URL` (empty locally for Vite proxy, container URL in Vercel production).
