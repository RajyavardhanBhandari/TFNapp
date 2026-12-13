# Phase 14 — Funding & Business handoff

## Status
Implementation branch: `feat/phase-14-funding-business`.
Scope delivered in this increment: a Funding & Business editorial discovery hub built on the existing WordPress content pipeline. Pull request/CI review pending.

## Product behaviour
- Adds `/funding-business` as a dedicated mobile screen.
- Reads published TFN stories through the existing `getArticles` service; WordPress remains the editorial source of truth.
- Loads actual WordPress categories and exposes only verified matching TFN taxonomy names: Funding, Investment, Venture Capital, Business, IPO, Fintech, Startup Stories, Technology and Artificial Intelligence.
- Supports category filtering, pagination, refresh, loading/error/empty states and article deep navigation through the existing article route.
- Adds a Discover entry point.
- Clearly discloses that the screen is editorial coverage, not a live funding database or investment recommendation.

## Important data limitations
The public TFN site currently surfaces Founder Directory, Startup Directory and Investors/VC Directory links, and editorial categories/initiatives. Publicly inspectable content does not establish a verified machine-readable directory schema or aggregate funding transaction API for this app. This phase therefore does not invent company/founder/investor entities, funding round fields, valuations, market metrics or rankings. Those require an authenticated/verified structured source or an explicitly exposed WordPress REST endpoint.

## Files changed
- `app/funding-business.tsx`
- `app/(tabs)/discover.tsx`
- `PHASE_14_HANDOFF.md`

## Database/API/environment
- No database migration.
- No new environment variables.
- No new backend endpoint.
- Reuses the existing WordPress REST API and normalized article/category models.

## Verification
- TypeScript and Expo web export: pending PR CI.
- Live runtime testing against the WordPress API: pending.
- Physical iOS/Android testing: pending.

## Remaining before Phase 14 can be called fully complete
1. Verify whether the site's Founder, Startup and Investors/VC directories expose public REST endpoints and documented fields; connect only verified endpoints.
2. Decide whether structured funding/company data is maintained in WordPress, a licensed provider, or a separately governed data pipeline.
3. Add source attribution, last-verified timestamps and stale-data handling before showing structured funding facts.
4. Add any required filters only after confirming the available fields.

## Next roadmap phase
Phase 15 — Ads & Monetisation, followed by Phase 16 — V1 Launch and production hardening.
