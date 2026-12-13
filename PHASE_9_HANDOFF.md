# PHASE 9 — Recommendation Engine

## Status
Implementation committed on `feat/phase-9-recommendation-engine` and submitted as PR #11 targeting `feat/phase-7-personalization`. TypeScript validation passed in GitHub Actions. Expo web export was still running at the time of this handoff. Native iOS/Android device verification has not been performed.

## What was built
- Centralized, deterministic recommendation scoring in `src/content/recommendations.ts`.
- Inputs are limited to Phase 7 explicit interests and Phase 8 active signals: `right_swipe`, `left_swipe`, and `article_opened`.
- Home's For You section now uses the ranked candidate set when personalization is explicitly enabled.
- Guests, opted-out users, unavailable account services, and recommendation errors retain the chronological fallback feed.
- Account → Interests now includes a clear personalization opt-in/out switch and explanatory copy.
- A story whose latest active Quick signal is `left_swipe` is excluded from recommendations.
- The CI workflow now runs for Phase 9 branch pushes and pull requests targeting Phase 7.

## Initial scoring policy
- Interest match: +6.
- Right swipe: +8, with a 90-day linear recency decay and a 25% floor.
- Article opened: +2, with the same decay.
- Latest left swipe: exclude the article from the candidate list.
- Publication recency: up to +2, fading to zero over 14 days.
- Ties resolve by publication date, then article ID.

These are initial transparent product weights, not empirically calibrated weights. Revisit them after collecting enough consented usage and evaluating feed quality.

## Files changed
- `src/content/recommendations.ts` — pure scoring function and signed-in recommendation data retrieval.
- `src/content/home.ts` — personalized For You integration with safe fallback.
- `src/user/interests.ts` — read/update explicit personalization consent.
- `app/account/interests.tsx` — consent setting UI.
- `.github/workflows/ci.yml` — Phase 9 CI triggers.
- `PHASE_9_HANDOFF.md` — this handoff.

## Database / API changes
- No schema changes or migrations.
- Reuses `profiles.personalization_consent`, `user_interests`, and `user_content_signals`.
- Reuses the existing WordPress posts API; fetches up to 40 published candidates for ranking.
- No new environment variables.
- No duplicate editorial data storage.

## Decisions / scope boundaries
- Rule-based and explainable V1; no ML or AI.
- No Radar, notifications, Trending, saves, shares, search, follows, or reading-history signals.
- No new behavioral signal types were added.
- Personalization is off unless the user explicitly enables it.
- Quick remains the signal collection experience; this phase integrates ranking into Home's For You section.

## What works / verification
- Repository and Supabase schema were inspected before implementation.
- Existing RLS-protected user tables are queried through the signed-in Supabase client.
- TypeScript CI step passed on the initial Phase 9 CI run.
- Expo web export was pending at the time this file was written.
- No production user data was changed or seeded for testing.

## Known limitations / technical debt
- Initial scoring weights and keyword aliases need product analytics and editorial review.
- The engine ranks a 40-article recent WordPress candidate window; it is not a global content recommender.
- A recent left swipe excludes the story while that story remains in the candidate window and the latest active signal is left swipe.
- Quick ordering itself remains chronological in this phase.
- Native gesture/device behavior and signed-in consent flows need iOS and Android verification.
- Existing Phase 8 follow-ups remain: native Quick verification, runtime WordPress API checks, and leaked-password protection configuration in Supabase Auth before production.
- Recommendation behavior should be reviewed with real consenting test accounts before launch.

## Environment variables
No additions or changes.

## Exact next step
Complete GitHub Actions (TypeScript + Expo web export), merge PR #11 if checks pass, then run the app locally on iOS and Android with a test account to verify opt-in, opt-out, personalized For You ranking, chronological guest fallback, and left-swipe exclusion. After that, proceed to Phase 10 — TFN Radar.
