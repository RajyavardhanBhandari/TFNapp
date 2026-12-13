# TFN Radar — Structured Entity Data Source Audit

**Status:** Investigation completed; structured entity integration remains blocked on confirming the canonical data source and WordPress implementation access.  
**Date:** 2026-12-14  
**Scope:** TFN News & Media app, Phase 10 Radar. This is separate from the TFN startup ecosystem/social-networking product.

## Executive finding

The current Radar implementation supports following topics and sectors and matching those follows against TFN's recent WordPress articles. It does **not** yet provide verified company, founder or investor profiles or structured entity activity.

The public TFN website exposes Founder Directory, Startup Directory and Investors/VC Directory navigation. The inspected Founder Directory page is currently presented as an editorial founder-story archive, with story cards and pagination. The public page reports summary counts (53+ founders, 1,200+ stories and 58+ industries), but the inspected page does not establish a machine-readable record-level entity schema or an API contract suitable for app ingestion.

The Startup Directory and Investors/VC Directory links could not be inspected reliably in the public page crawl. The WordPress REST API discovery URLs tested through the available public inspection path were not accessible. Therefore, no custom post type, endpoint, field schema, authentication method or structured entity feed is confirmed by this audit.

**Conclusion:** Do not populate company/founder/investor Radar from article titles, editorial authors, inferred relationships, summary counters or unverified scraping. No structured entity data has been fabricated or imported.

## Sources inspected

1. TFN homepage: https://www.thefoundernation.com/
   - Exposes Founder Directory, Startup Directory and Investors/VC's Directory links.
   - Exposes editorial categories and initiatives including The Cap Table, AI Economy, Enterprise Edge, Creator Capital, Impact First and FoundHers'.
   - The homepage also presents article coverage and topic/category navigation.

2. TFN Founder Directory: https://www.thefoundernation.com/founder-directory/
   - Publicly crawled as a directory landing page.
   - The visible content is a paginated list of founder-related editorial stories, not a confirmed structured founder profile API.
   - Displays aggregate counters: 53+ Founders, 1,200+ Stories and 58+ Industries. These are site-presented summary claims, not a verified entity dataset.

3. Startup Directory: https://www.thefoundernation.com/startup-directory/
   - Linked from TFN navigation, but its page content could not be reliably retrieved during this audit.

4. Investors/VC Directory: linked from TFN homepage navigation.
   - Its linked destination was observed as a navigation item, but the directory's structured data and API could not be reliably retrieved during this audit.

5. WordPress REST API discovery:
   - Public inspection attempts for `/wp-json/wp/v2/types` and `/wp-json/wp/v2/posts?per_page=1` were inaccessible through the current inspection tool.
   - This does not prove the endpoints are disabled. They must be checked directly from an authorized browser, WordPress admin, server or developer environment.

## Existing app implementation — verified from repository

Branch inspected: `feat/phase-7-personalization`.

### `PHASE_10_HANDOFF.md`

- Phase 10's core implementation is a scoped first version.
- Supabase table: `public.user_radar_follows`.
- Supported follow entity types in schema: `company`, `founder`, `investor`, `topic`, `sector`.
- Current UI exposes only topic and sector follows.
- Company/founder/investor selection is explicitly waiting for a verified structured entity source.
- Native iOS/Android testing remains pending.

### `src/radar/service.ts`

- `RadarFollow` contains `entity_type`, `entity_key`, `display_name`, `source` and timestamps.
- `RADAR_DISCOVERY_INTERESTS` is derived from the existing TFN interest catalogue and filters to topic/sector.
- `followRadarInterest` currently rejects entity types other than topic and sector.
- `getRadarStories` fetches the latest 40 WordPress articles and text-matches follow keys/labels against categories, tags, titles and excerpts.
- This is editorial story matching, not structured company/founder/investor activity.

### `app/(tabs)/radar.tsx`

- Current screen exposes topic/sector follow chips and a matching WordPress story feed.
- It does not yet have company/founder/investor search, profile cards or entity detail views.

## Recommended source-of-truth direction

Preferred direction, subject to inspection of the actual WordPress implementation:

**Keep WordPress as the editorial and entity content source of truth, and expose verified entity records through a documented REST API.** This avoids a second disconnected editorial upload workflow and keeps TFN's entity knowledge maintainable by its editorial/research team.

Before choosing implementation, inspect whether the current WordPress setup already has:
- Custom post types for companies, founders or investors.
- Custom taxonomies and relationships (e.g. founder-to-company, investor-to-portfolio company).
- ACF or other custom fields and their REST exposure.
- Existing plugins or custom endpoints.
- A suitable authentication and permission model for private/editorial records.

If no suitable structured content model exists, propose a small WordPress custom post type / custom plugin extension. Do not assume a plugin or field system is installed until verified.

## Proposed entity contract — design proposal, not an existing API

A future API should expose stable records with, at minimum:

### Common entity fields
- Stable TFN entity ID (not display name as identity).
- Entity type: company, founder or investor.
- Display name and canonical slug.
- Short description.
- Logo/avatar where rights and source permit.
- Website and public profile links where verified.
- Sector/industry taxonomy.
- Geography (city, state, country) where verified.
- Record status: draft, published, archived.
- Source references / evidence.
- `last_verified_at` and `updated_at`.

### Company-specific fields
- Legal or trading name where verified.
- Website/domain.
- Founded date/year only when sourced.
- Headquarters only when sourced.
- Sector and business model tags.
- Founder relationships.
- Funding history only as individually sourced events, not inferred.

### Founder-specific fields
- Public name and profile.
- Current/past company relationships with role and dates where known.
- Public professional links.
- Do not use editorial author attribution as proof that the author founded a company.

### Investor-specific fields
- Investor/fund/firm classification.
- Firm relationship and role.
- Investment stage/sector preferences only when sourced.
- Portfolio relationships only when verified.
- Do not infer investments from article mentions alone.

### Evidence and trust
Every factual structured claim that can change (role, company relationship, funding event, location, portfolio link) should have provenance:
- Source name and URL/reference.
- Source type (official company/investor announcement, regulatory filing, reputable reporting, direct confirmation, etc.).
- Date the fact was observed or published.
- Date last verified.
- Verification status and reviewer where editorially approved.

Keep claims separate from evidence so one entity can have multiple sourced facts and stale facts can be marked accordingly. Avoid presenting unverified estimates, valuations, revenue, funding amounts or rankings as verified data.

## Suggested ingestion and app architecture

1. WordPress stores and editorially approves structured entity records.
2. A documented REST endpoint exposes published/approved entities and relationships.
3. The app's entity service fetches and normalizes records; the app does not scrape HTML.
4. Supabase continues to store each user's Radar follows keyed by stable TFN entity ID.
5. Radar resolves follows to canonical entity profiles and displays sourced, timestamped activity.
6. Article-to-entity links are explicit and reviewed; do not rely solely on fuzzy title matching for company/founder/investor alerts.
7. Notification Intelligence may later consume verified entity activity, subject to user preferences, relevance, dedupe and caps.

A future schema may include entity, relationship, evidence/source and activity records. Do not create migrations until the WordPress entity contract and ownership of each field are agreed.

## Decisions / guardrails

- WordPress remains the editorial CMS and preferred source of truth.
- No duplicate editorial upload workflow.
- No fabricated company, founder, investor or funding records.
- Do not equate article authors with founders.
- Do not equate a story mentioning an entity with a verified relationship or event.
- Do not treat aggregate website counters as entity records.
- Keep source attribution and last-verified dates visible in entity details.
- Do not add third-party data providers until licensing, coverage, freshness, cost and permitted app display/use are reviewed.
- Keep the current topic/sector Radar functional while structured entity data is being established.

## Exact next step requiring owner/developer access

Obtain access to WordPress Admin and, if needed, the custom theme/plugin or hosting developer environment. Then inspect:
1. Installed plugins and custom post types.
2. Custom fields and taxonomies.
3. REST API settings and endpoint responses for the three directory sections.
4. Whether entity records exist separately from editorial articles.
5. Whether the existing directory pages are query-driven from structured records or merely category/article archives.

After this inspection, write the final API contract and implement the smallest compatible WordPress/API extension. Only then implement the app entity catalogue, search, profiles, relationships and activity feed.

## Status summary

- Existing topic/sector Radar follows: implemented.
- WordPress article matching feed: implemented as text/category/tag matching.
- Public TFN directory navigation: confirmed.
- Verified structured company/founder/investor API: not established.
- Structured entity catalogue and detail screens: not implemented.
- Verified entity activity feed: not implemented.
- Native device validation: pending.
