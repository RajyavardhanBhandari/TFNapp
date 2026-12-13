# TFN News & Media App

The Founder Nation's mobile-first startup and business news application.

## Product and architecture

- React Native + Expo + TypeScript + Expo Router.
- Supabase provides app account, preference, personalization, saved-story and notification services.
- WordPress remains TFN's editorial CMS and source of truth. Published website content is consumed through the existing WordPress API pipeline; no duplicate editorial upload workflow.
- The app is distinct from the separate TFN startup ecosystem/social networking product.
- iOS and Android are target platforms; browser preview remains a first-class development workflow.

## Current implementation status

The following phases have been merged into `feat/phase-7-personalization`:

- Phase 0 — Foundation
- Phase 1 — WordPress Content Engine
- Phase 2 — App Shell
- Phase 3 — Home
- Phase 4 — Article
- Phase 5 — Search
- Phase 6 — Accounts
- Phase 7 — Personalization
- Phase 8 — Quick
- Phase 9 — Recommendation Engine
- Phase 10 — TFN Radar
- Phase 11 — Notifications
- Phase 11.1 — Notification Intelligence V1
- Phase 12 — Saved & Sharing
- Phase 13 — Trending
- Phase 14 — Funding & Business editorial hub

Phase completion means code integration/CI where verified; it does not imply physical-device or production release validation. See each `PHASE_*_HANDOFF.md` for scope, known limitations and remaining checks.

## Launch readiness: current blockers

- Apple Developer Program account: not yet created.
- Google Play Console account: not yet created.
- EAS project/build configuration and native iOS/Android build validation remain to be completed.
- Push notification delivery still requires EAS project identity plus APNs/FCM credentials and physical-device verification.
- WordPress-to-notification event production is not connected.
- Universal/app links and production deep-link association are not configured.
- Supabase security check currently reports leaked-password protection disabled; enable it in Supabase Auth settings after confirming the project's plan supports it.
- Dependency audit and remediation review remain outstanding; do not apply blanket `npm audit fix`.
- Structured founder/startup/investor directories and verified funding datasets are not wired into the app; Phase 14 currently provides editorial discovery only.
- Full native iOS/Android regression, accessibility, offline/error-state, performance and crash checks remain outstanding.
- Store listing assets, privacy disclosures, support URL, account deletion path verification and review notes remain to be prepared.

## Store account ownership decision

Before enrolling, decide which legal entity should own and publish the app. Apple and Google account seller/developer identity should match the intended long-term publisher. Organization enrollment may require legal-entity verification and a D-U-N-S number. Do not create personal accounts casually if the intended publisher is a company.

As checked on 2026-12-14, Apple lists its Developer Program at US$99/year (local pricing may vary; India enrollment is through the Apple Developer app), while Google lists a US$25 one-time Play Console registration fee. Confirm the current price and account requirements during enrollment.

## Next roadmap

1. Phase 15 — Ads & Monetisation: decide the V1 monetisation policy and approved ad inventory/provider before integrating an SDK. Keep ads disabled until consent, privacy disclosures, placement limits, and store compliance are settled.
2. Phase 16 — V1 Launch: production configuration, security hardening, EAS builds, native device testing, store assets, privacy/review preparation and staged release.

## Local development

```bash
npm install
npm run web
npm run typecheck
```

For native development:

```bash
npm run ios
npm run android
```

## Architecture notes

Keep a clear separation between WordPress editorial content, app users and preferences, engagement signals, notification delivery and future structured entities. Do not present editorial coverage as independently verified company/funding data. Do not expose service-role credentials or other server secrets in the client.
