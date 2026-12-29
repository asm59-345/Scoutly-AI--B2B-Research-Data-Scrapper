# Scoutly AI — Product Requirements Document (PRD)

## 1. Product Vision
**Scoutly AI** is an evidence-grounded B2B research and lead intelligence workspace that turns plain-English market requests into structured, scored, exportable prospect lists—without fabricating contacts or metrics.

## 2. Target Users
- B2B sales teams & SDRs building targeted local prospect lists.
- Marketing agencies researching niche verticals by geography.
- Market analysts & founders evaluating city/vertical coverage gaps.

## 3. Implemented Scope (v1.2)
- Warm-editorial public website (`Home`, `About`, `Services`, `How It Works`, `Pricing`, `Reviews`, `Q&A`) with dark/light/system themes and `Inter` typography.
- Home hero quick-search bar forwarding prompts straight into Workspace parsing.
- Email authentication (PBKDF2-SHA256 + hashed sessions) required in the UI to launch scraping jobs; env-configured OAuth for Google/LinkedIn/GitHub.
- Personalized Dashboard (`#/dashboard`) displaying individual jobs, quota progress bar, and plan switching (`starter`/`growth`/`enterprise`).
- Prospecting Workspace with 11 `MASTER_TAXONOMY` verticals, saved search presets, 5-step AI Agent panel, and Live Engine polling/cancellation.
- Saved Leads store with search, pin/email filters, sorting, pagination, bulk pin/tag/delete, 3-tab Lead Drawer (Overview, Outreach, Notes/Tags), CSV & `.xlsx` downloads.
- Analytics & ML page with interactive conversion-tier SVG donut chart, category/city bars, conversion predictions, coverage-gap vertical recommendations, and clickable run history.
- Floating RAG support assistant over docs/FAQs and live DB counts.
- Real SQLite-persisted 1–5 star reviews & feedback (no fabricated testimonials).

## 4. Planned Roadmap
- Server-enforced multi-tenant row isolation across all workspace endpoints.
- Live Stripe Checkout webhooks replacing local plan switching.
- CRM funnel outcome labels (`won`/`lost`) for calibrated ML conversion training.
- Celery + Redis distributed worker queue & PostgreSQL production deployment.
- Playwright E2E and accessibility CI suite.
