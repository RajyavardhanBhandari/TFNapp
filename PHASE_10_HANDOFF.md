# Phase 10 — TFN Radar (implementation handoff)

## Status
Core Radar topic/sector following and a WordPress-backed matching feed are implemented on `feat/phase-10-radar`. This is a scoped first implementation, not a claim that every Master Plan entity directory is live.

## What changed
- Added `public.user_radar_follows` with authenticated owner-only read/insert/delete RLS policies and a unique user/entity follow key.
- Added `src/radar/service.ts` for persisted follows and matching recent WordPress articles against followed topic/sector names, tags, titles, and excerpts.
- Replaced the Radar placeholder with follow chips, per-follow feed filters, loading/error/guest/empty states, and article navigation.
- Existing editorial content continues to come from WordPress; no second editorial upload path was introduced.

## Data/API
- Supabase project: `jxavpdoijxicagrnywrd`.
- Migration: `phase_10_radar_follows` (applied).
- Table: `public.user_radar_follows`.
- Entity types supported in schema: company, founder, investor, topic, sector.
- Current UI exposes topic and sector follows only, using the existing TFN interest catalogue. Company/founder/investor selection awaits a verified structured entity source.

## Important limitations / remaining
- Current WP integration confirmed posts, categories, tags, and authors. A verified company/founder/investor directory or entity-linked activity feed was not available in the inspected app API layer. Do not fabricate entity profiles or treat editorial authors as founders.
- Feed matches text/category/tag signals in the latest 40 WordPress posts; this is a useful first pass, not a structured event intelligence or importance-ranked feed.
- Push notifications, alert delivery, and notification preferences remain Phase 11.
- Dedicated entity detail pages, entity search, advanced filters, and structured activity types (funding/investment/development) remain blocked on a canonical entity/activity source and should be completed after that source is defined.
- Native iOS/Android device testing remains outstanding.

## Verification
- Supabase migration applied successfully.
- GitHub Actions CI passed for the PR head: TypeScript type-check and Expo web export both succeeded.
- PR #12 squash-merged into `feat/phase-7-personalization` on 2026-12-13.
- Merge commit: `f851087e3eb83370d0d6efc234a5c74778edd7a4`.
- The migration is present in the repository and was applied to the linked Supabase project.
