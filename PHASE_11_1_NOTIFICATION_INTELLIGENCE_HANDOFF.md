# TFN Notification Intelligence — V1 rules layer handoff

## Status
Implemented on `feat/notification-intelligence-v1` as an incremental extension of Phase 11. This is deterministic rules-based intelligence, not machine learning. Do not describe Levels 2 or 3 as implemented.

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

## Database changes
Adds to `public.notifications`:
- `importance`
- `relevance_score`
- `relevance_reasons`
- `dedupe_key`
- `delivery_decision`
- `decision_reason`

Adds a unique per-user dedupe index and a recent category lookup index. Existing RLS policies remain in place; no new client write privileges are granted.

## Notification publishing contract
Trusted producers call `publish-notification` with the existing required fields (`user_id`, `category`, `title`, `body`) and may include:
- `importance`: `breaking`, `high`, or `normal`
- `dedupe_key`: stable per-event key
- `data.topics`, `data.sectors`, `data.entity_keys`, `data.audience_roles`: string arrays
- `data.industry`: string
- `data.content_id`: numeric WordPress post ID
- `data.event_id`: stable event identifier

The service-role credential remains server-only. No new app environment variables are required.

## Important limitations
- This branch adds the decision engine and schema migration; the live Supabase migration and Edge Function deployments must be completed after code review/merge.
- WordPress event producers are not connected, so real editorial events will not automatically flow through the new evaluator yet.
- The current rules are initial product policy, not calibrated using production outcomes.
- Scheduling, quiet hours and digest batching need a reliable scheduler/queue and are not implemented in this first rules layer.
- Adaptive learning, best-time prediction, predictive ranking and generated daily briefings are later Level 2/3 work.
- Native push delivery still depends on the existing EAS project ID, APNs/FCM credentials and physical-device testing recorded in `PHASE_11_HANDOFF.md`.

## Verification plan
- GitHub Actions: TypeScript check and Expo web export.
- Apply the migration to Supabase, then deploy both updated Edge Functions.
- Verify the new columns and unique index.
- Test with synthetic test users/events: matching interest, Radar follow, role, low relevance, duplicate key, channel preferences, rate limits and breaking-news bypass.
- Do not send test notifications to real users.

## Next steps
1. Review and merge this PR after CI passes.
2. Apply the migration and deploy both Edge Functions.
3. Connect a trusted WordPress/event producer with stable dedupe keys and accurate event metadata.
4. Run test-account validation before enabling live event notifications.
5. Plan Level 2 adaptive intelligence only after collecting consented engagement data.
