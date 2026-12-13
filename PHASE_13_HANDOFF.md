# Phase 13 — Trending handoff

## Status
Implementation branch: `feat/phase-13-trending`.
Base: `feat/phase-7-personalization`.
This phase is not yet merged. CI and review are pending.

## Implemented
- Replaced the Discover placeholder with a Trending experience.
- Trending Stories are selected from live WordPress published posts.
- Rising Topics are derived dynamically from actual WordPress categories and tags.
- Topic momentum compares the number of stories published in the latest 7-day window with the preceding 7-day window, within the latest 40 WordPress posts.
- Topic selection filters the visible story list.
- Pull-to-refresh, manual refresh, loading, empty and error states.
- Home Trending entry point now describes the actual destination.
- Editorial content remains sourced from WordPress; no duplicate content store is introduced.

## Ranking and data limitations
The current WordPress integration exposes published stories, categories, tags and publication timestamps. The app's current backend does not expose a trustworthy global article-view count, share count or cross-user engagement aggregation endpoint.
Therefore this V1 implementation uses transparent editorial-coverage momentum and recency as a proxy. The UI explicitly discloses this and does not label the results as most-read or most-shared.
The latest 40 posts are the candidate sample, so topic momentum is directional, not a complete analytics measure.

The Master Plan also calls for trending companies and founders. The current verified content model has WordPress authors (editorial bylines), categories and tags, but no verified structured company/founder directory suitable for trend ranking. Editorial authors are not assumed to be founders, and no entities are fabricated. Company/founder trending remains blocked on a trusted structured entity source and verified activity metrics.

## Files changed
- `src/content/trending.ts`
- `app/(tabs)/discover.tsx`
- `app/(tabs)/home.tsx`
- `PHASE_13_HANDOFF.md`

## Database/API/environment
- No database migration.
- No new environment variables.
- Uses existing WordPress REST API integration.
- No new Supabase data or analytics endpoint is assumed.

## Verification
- Pending PR CI (TypeScript and Expo web export).
- Physical iOS and Android visual/interaction checks remain required.
- Live WordPress availability and real category/tag population should be confirmed in app runtime; the external API could not be independently opened through the current browser inspection tool.

## Next steps
1. Complete CI and review/fix any failures.
2. Merge to `feat/phase-7-personalization`.
3. Validate on native devices.
4. For full Master Plan Trending scope, add trustworthy aggregate read/share analytics and a verified company/founder entity source before claiming popularity rankings or entity trends.
