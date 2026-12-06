# Gurmat Sidhant (v2)

A calm, typography-led static web application for Gurmat Sidhant — kirtan audio recordings, Gurmukhi (Punjabi) and Hindi spiritual texts, search, persistent playback, and optional listener accounts.

## Architecture

- **Frontend:** Astro + TypeScript (static output) with Pagefind search and persistent mini-player
- **Languages:** Punjabi (`pa`, Unicode Gurmukhi), Hindi (`hi`, Unicode Devanagari), English (`en`, UI-only)
- **Cloud:** Google Cloud / Firebase (Hosting, Auth, Firestore for signed-in user data, Cloud Functions, GA4 + BigQuery)
- **Catalog:** Version-controlled static data files (`src/data/`) and Unicode Markdown chapters (`src/content/`)

## Environments

- **Local:** Firebase Emulators + Astro dev server
- **Staging:** `gurmat-sidhant-dev.web.app` / `beta.gurmatsidhant.com` (`noindex`)
- **Production:** `gurmatsidhant.com`

## Repository Layout

- `.github/` — CI/CD workflows and PR preview deployments
- `infra/` — Budget alerts, kill-switch templates, and cloud configuration docs
- `scripts/migrate/` — Read-only AWS discovery and catalog migration scripts
- `tools/gurmukhi/` — Legacy Gurmukhi font encoding converters and tests
- `src/content/` — Unicode Gurmukhi (`pa`) and Hindi (`hi`) chapter Markdown
- `src/data/` — Static catalog data files (authors, categories, recordings, books)
- `src/pages/`, `src/layouts/`, `src/components/` — Astro pages, layouts, and persistent player UI
- `src/styles/`, `src/assets/ornaments/` — Design tokens, themes, typography, and SVG ornaments
- `tests/` — Playwright E2E and accessibility tests
- `docs/` — Architecture, discovery reports, and operational runbooks
