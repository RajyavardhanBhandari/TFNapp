# Phase 11 — Notifications handoff

## Implemented
- In-app notification center, newest first, unread state, mark one read and mark all read.
- Per-category preferences for breaking, important, Radar, funding, followed entities and personalized picks. In-app and push channels are independent; absent preference rows default enabled.
- Expo push permission and token registration for physical iOS/Android devices, plus device-level token disable.
- Notification response deep links route to an app-relative path, otherwise to /notifications.
- Trusted server-side Edge Function dispatches a stored notification to the user's active Expo push tokens, honors push preferences and never exposes service-role credentials to the client.

## Database
Migration: 20261213190000_phase_11_notifications.sql.
Tables: public.notifications, public.notification_preferences, public.push_devices. RLS enabled on all. Client can read own notifications and update only read_at; notification creation is reserved for trusted backend. Preferences and device tokens are owner-scoped.

## Push delivery contract
Trusted backend producers insert a notifications row with push_status='pending', then invoke dispatch-notification with {"notification_id":"<uuid>"} and Authorization: Bearer <service-role-key>. Never ship this key to clients or commit it. EXPO_ACCESS_TOKEN is an optional Edge Function secret.

## Release requirements
- SDK 54-compatible expo-notifications ~0.32.17 and Expo config plugin added.
- Associate the app with EAS and configure extra.eas.projectId before device token registration can complete.
- Configure Android FCM v1 and Apple APNs credentials in EAS before production delivery.
- Remote push is not supported in Expo Go on Android SDK 53+; test using an EAS development build on physical devices.
- Web push is not included.

## Event integration
No fake notifications are seeded. WordPress editorial events, Radar activity and funding/entity updates must create notification rows from trusted backend producers and invoke the dispatcher. This phase provides the notification store and delivery pipeline.

## Verification
- Supabase migration applied to project jxavpdoijxicagrnywrd.
- Edge Function deployed with JWT verification and additional service-role bearer validation.
- CI typecheck and Expo web export to be checked on PR.
- Native permission, APNs/FCM delivery and tap behavior need physical-device verification.


## Backend event publishing
- Deployed Edge Functions: `publish-notification` and `dispatch-notification`, both active with JWT verification and additional service-role bearer validation.
- Trusted backend producers call `publish-notification` with a user ID, one of the six supported categories, title, body, optional app-relative deep link and optional JSON data. The function creates the in-app notification and calls the dispatcher.
- Never expose or commit the service-role key. WordPress webhook/event producer integration is still a separate deployment task because no verified WordPress webhook source or secret was configured in this phase.

## Verification update
- Supabase migration applied to project `jxavpdoijxicagrnywrd`; RLS enabled and policy counts verified for all three tables.
- GitHub CI uses `npm install` to reconcile the new SDK-compatible dependency during build. Run `npm install` locally after pulling to synchronize the package lock.
