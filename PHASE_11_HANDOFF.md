# Phase 11 — Notifications handoff

## Implemented
- In-app notification center, newest first, unread state, mark one read and mark all read.
- Per-category preferences for breaking, important, Radar, funding, followed entities and personalized picks. In-app and push channels are independent; absent preference rows default enabled.
- Expo push permission and token registration for physical iOS/Android devices, plus device-level token disable.
- Notification response deep links route to an app-relative path, otherwise to /notifications.
- Trusted server-side Edge Functions: `publish-notification` creates an in-app record for a specified user and invokes `dispatch-notification`; the dispatcher respects push preferences and sends to active Expo push tokens.

## Database
Migration: `20261213190000_phase_11_notifications.sql`.
Tables: `public.notifications`, `public.notification_preferences`, `public.push_devices`. RLS is enabled on all three. Users can read their own notifications and update only `read_at`; notification creation is reserved for trusted backend services. Preferences and device tokens are owner-scoped.

## Backend event publishing
Trusted backend producers call `publish-notification` with `user_id`, `category`, `title`, `body`, optional app-relative `deep_link` and optional JSON `data`, using `Authorization: Bearer <service-role-key>`. It creates the in-app row and calls `dispatch-notification`. Both Edge Functions require JWT verification and additionally validate the service-role bearer. Never ship this key to clients or commit it. `EXPO_ACCESS_TOKEN` is an optional Edge Function secret.

## Release requirements and blockers
- SDK 54-compatible `expo-notifications ~0.32.17` and Expo config plugin added.
- EAS project ID is not configured in app config. Link the app to an EAS project and expose `extra.eas.projectId` before client push-token registration can complete.
- Configure Android FCM v1 and Apple APNs credentials in EAS before production push delivery. A paid Apple Developer account is required for APNs credentials.
- Remote push is not supported in Expo Go on Android SDK 53+; use an EAS development build on physical iOS/Android devices. Web push is not included.
- No WordPress webhook/event producer is configured yet. The secure ingestion endpoint is ready for a trusted TFN backend/WordPress integration, but does not poll or fabricate editorial events.
- `package.json` includes `expo-notifications ~0.32.17`. Run `npm install` locally after pulling so `package-lock.json` is synchronized.

## Verification and merge
- Supabase migration applied to project `jxavpdoijxicagrnywrd`; RLS enabled and policy counts verified for all three tables.
- Edge Functions `publish-notification` and `dispatch-notification` are deployed and active.
- GitHub Actions CI passed on PR #13: TypeScript type-check and Expo web export.
- PR #13 squash-merged into `feat/phase-7-personalization` on 2026-12-13.
- Merge commit: `774c592e9814278641524e012ebc8304ff73c4e8`.
- Native permission prompts, APNs/FCM delivery and notification-tap behavior still require physical-device verification.