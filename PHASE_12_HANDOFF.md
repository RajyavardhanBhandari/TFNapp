# Phase 12 — Saved & Sharing handoff

## Status
Implemented and merged into `feat/phase-7-personalization`.
- PR #15: https://github.com/RajyavardhanBhandari/TFNapp/pull/15
- Squash merge commit: `91d3f65b1299b9e6cba46a86474663466bd100d1`
- PR CI passed: TypeScript type-check and Expo web export.
- Post-merge hardening commits are also pushed to the base branch; confirm their latest CI status before release.

## Implemented
- Save/unsave WordPress articles from Article Detail.
- Save/remove Quick Reads from the Quick actions menu.
- Saved Stories screen linked from Profile.
- Saved list refresh, loading, empty, error and signed-out states.
- Unavailable/unpublished WordPress stories are identified and can be removed from the saved list.
- Save/unsave status is read from Supabase for signed-in users.
- Native OS share sheet for Article Detail; Quick already used React Native Share.
- Replaced the prior Facebook-only share URL with native sharing.
- Save errors are shown separately from article-load errors.

## Files changed
- `supabase/migrations/20261214000000_phase_12_saved_articles.sql`
- `src/saved/service.ts`
- `src/content/wordpress.ts`
- `app/saved.tsx`
- `app/article/[id].tsx`
- `app/(tabs)/quick.tsx`
- `app/(tabs)/profile.tsx`

## Database
Supabase project: `jxavpdoijxicagrnywrd`.

Table `public.saved_articles` stores only:
- `id` UUID
- `user_id` UUID referencing auth.users
- `article_id` BIGINT (WordPress post ID)
- `created_at` timestamp

Unique constraint on (user_id, article_id); index on (user_id, created_at DESC).
RLS is enabled with owner-scoped SELECT, INSERT and DELETE policies.
Client privileges were tightened after migration: authenticated has only SELECT, INSERT and DELETE; anon and public have no table privileges. Live database verification confirmed the RLS flag, all three policies and exact client grants.

Migrations applied:
- `phase_12_saved_articles`
- `phase_12_saved_articles_privileges` (least-privilege grant hardening)

## Content and sharing architecture
- WordPress remains the source of truth for article content.
- Supabase stores only the WordPress post ID and save timestamp, not editorial copies.
- Saved articles are fetched in one WordPress REST request using post IDs, preserving saved order.
- In-app article route: `/article/{WordPress post ID}`.
- Share sheet sends the canonical TFN website URL.
- Universal Links / Android App Links for the website domain are not configured in the existing app. Shared web URLs therefore reliably fall back to the website, not guaranteed app-open behavior.

## Verification and remaining device checks
- PR CI passed TypeScript and Expo web export.
- Live Supabase table, RLS policies and client grants verified.
- No test user data was created and no fake saved stories were seeded.
- Still requires physical iOS and Android testing for save/unsave, cross-device sync, share sheet behavior and article routing.
- App Store / Play Store release validation is outside CI and remains pending.
