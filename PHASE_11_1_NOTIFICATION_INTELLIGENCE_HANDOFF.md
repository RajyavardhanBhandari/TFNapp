# TFN Notification Intelligence — V1 rules layer handoff

## Status
Implemented, merged, and now deployed to the live Supabase project.
- Migration: `20261213200000_phase_11_1_notification_intelligence`
- Live migration version: `20261213181836`
- `publish-notification`: ACTIVE, version 2, JWT verification enabled.
- `dispatch-notification`: ACTIVE, version 5, JWT verification enabled.
- Both deployed from the merged `feat/phase-7-personalization` source on 2026-12-13.

## What was built
- Event metadata can carry topics, sectors, followed entity keys, target roles, industry, WordPress content ID and an event ID.
- Per-recipient relevance score (0–100) with explainable reasons:
  - explicit interest match
  - Radar follow match
  - role match
  - industry match
  - positive content engagement
- Behaviour signals are consulted only when `profiles.personalization_consent = true`.
- User's explicit interests and Radar follows can contribute without reading behavioural signals.
- Importance classification: breaking, high and normal.
- Duplicate suppression using a per-user dedupe key, with a unique database index to make concurrent duplicate inserts safe.
- Frequency controls: maximum five push-eligible notifications per 24 hours, two per hour and three per category per 24 hours. Breaking notifications bypass frequency caps but remain deduplicated.
- Low-relevance targeted notifications are suppressed; notification preferences determine whether delivery is push, in-app or both.
- Delivery decisions: `send_now`, `push_only`, `in_app_only`, `suppressed`.
- Notification centre hides suppressed and push-only notifications and shows human-readable reasons for relevance.
- Dispatcher refuses to send notifications whose intelligence decision is not push-eligible.

## Files changed
- `supabase/migrations/20261213200000_phase_11_1_notification_intelligence.sql`
- `supabase/functions/publish-notification/index.ts`
- `supabase/functions/dispatch-notification/index.ts`
- `src/notifications/service.ts`
- `app/notifications.tsx`
- `.github/workflows/ci.yml`

## Database changes and live verification
Adds to `public.notifications`:
- `importance`
- `relevance_score`
- `relevance_reasons`
- `dedupe_key`
- `delivery_decision`
- `decision_reason`

Live checks confirmed all six columns, their defaults/check constraints, the unique partial index `notifications_user_dedupe_unique`, and `notifications_user_category_recent_idx`. Existing notifications RLS remains enabled and unchanged. No new client write privileges were granted.

## Notification publishing contract
Trusted producers call `publish-notification` with required fields (`user_id`, `category`, `title`, `body`) and may include:
- `importance`: `breaking`, `high`, or `normal`
- `dedupe_key`: stable per-event key
- `data.topics`, `data.sectors`, `data.entity_keys`, `data.audience_roles`: string arrays
- `data.industry`: string
- `data.content_id`: numeric WordPress post ID
- `data.event_id`: stable event identifier

The service-role credential remains server-only. No new app environment variables are required.

## Remaining limitations and follow-up
- WordPress event producers are not connected, so new editorial events will not automatically flow through the evaluator yet.
- The rules are initial product policy, not calibrated using production outcomes.
- Scheduling, quiet hours and digest batching need a reliable scheduler/queue and are not implemented in this first rules layer.
- Adaptive learning, best-time prediction, predictive ranking and generated daily briefings are later Level 2/3 work.
- Native push delivery still depends on the existing EAS project ID, APNs/FCM credentials and physical-device testing recorded in `PHASE_11_HANDOFF.md`.
- Live end-to-end decision tests (interest/Radar/role matches, low relevance, duplicate key, preferences, rate limits and breaking-news bypass) still need a dedicated test account and controlled test events. No notifications were sent to real users during deployment.

## Verification completed
- GitHub Actions TypeScript check and Expo web export had passed for the merged source.
- Live migration recorded and schema/indexes verified.
- Both updated Edge Functions are ACTIVE and retain JWT verification.
- Supabase security advisor still reports leaked-password protection disabled; address this separately before production launch.
