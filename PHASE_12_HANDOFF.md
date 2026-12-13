# Phase 12 — Saved & Sharing handoff

## Scope
Save and unsave WordPress articles and Quick stories, a Saved Stories screen, and native sharing. WordPress remains the content source of truth; Supabase stores only the user's saved WordPress post IDs and save timestamps.

## Implemented in this branch
- Owner-scoped `saved_articles` table with RLS, unique (user_id, article_id), select/insert/delete policies and no anonymous access.
- Shared saved-story service for signed-in users.
- WordPress batch retrieval by post IDs for rendering saved stories without duplicating editorial content in Supabase.
- Article detail Save/Unsave action.
- Quick menu Save/Remove saved story action.
- Saved Stories screen with refresh, empty, error, unavailable-story and sign-in states.
- Native OS share sheet for article detail; Quick already uses React Native Share and remains native.

## Files changed
- `supabase/migrations/20261214000000_phase_12_saved_articles.sql`
- `src/saved/service.ts`
- `src/content/wordpress.ts`
- `app/saved.tsx`
- `app/article/[id].tsx`
- `app/(tabs)/quick.tsx`
- `app/(tabs)/profile.tsx`

## Database
Adds `public.saved_articles`:
- `id` UUID
- `user_id` UUID referencing auth.users
- `article_id` BIGINT (WordPress post ID)
- `created_at` timestamp
- Unique user/article pair and recent-saves index.
RLS allows a signed-in user to read, insert and delete only their own rows. No anonymous privileges.

## Sharing and deep links
- Uses the platform-native share sheet and the canonical WordPress article URL, which remains the reliable browser fallback.
- In-app article routes use `/article/{WordPress post ID}`.
- Universal links / Android App Links for the website domain are not configured in the existing app; external shared web URLs therefore open the website unless OS association is configured later. Do not claim verified app-opening universal links.

## Verification still required
- CI TypeScript and Expo web export.
- Apply the migration to Supabase after PR review/merge and verify RLS and unique constraint.
- Test save/unsave, signed-out state, saved list ordering, removed/unpublished WordPress posts, native share sheet and article deep links on physical devices.
