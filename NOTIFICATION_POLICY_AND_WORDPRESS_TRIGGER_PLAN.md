# TFN Notification Policy & WordPress Trigger Plan

**Status:** Product direction recorded; implementation deferred.  
**Scope:** TFN News & Media app only. This is not the separate TFN startup ecosystem/social-networking app.

## 1. Product principle

TFN should not send a push notification for every article published on the website. Notifications must be selective, useful, relevant to the recipient and capable of bringing users back to the app for a meaningful reason.

WordPress remains the editorial CMS and source of truth. Editors should continue publishing each article once; there must be no duplicate editorial upload workflow.

## 2. Notification trigger groups

### A. Editorial alerts — editor-controlled

Create a dedicated WordPress category intended only as a notification trigger. Working name: **TFN Push Alerts** (proposed slug: `tfn-push-alerts`; final name/slug to be confirmed during implementation).

- Keep this category out of normal public category navigation and visible editorial category presentation, where the WordPress setup permits.
- Only an article explicitly assigned this category qualifies to enter the editorial push-notification workflow.
- Articles without this category must not trigger editorial push notifications.
- Assignment makes an article eligible for evaluation; it should not automatically mean every user receives a push.
- The notification engine should still apply user preferences, relevance, deduplication, frequency caps and delivery eligibility.
- Editors use the existing WordPress publishing workflow. No separate app upload is introduced.

Potential editorial use cases include major funding announcements, acquisitions, significant AI/technology developments, important startup ecosystem news and major policy changes. Editors retain control over what merits an alert.

### B. Personalised alerts — user relevance

These are generated from meaningful matches between an event and an individual user's interests or activity, for example:

- A followed company or entity has a significant update.
- A story or event matches the user's selected interests or industry.
- A relevant Radar follow has a verified update.

Use the existing Notification Intelligence capabilities where applicable: interest matching, Radar matching, role/industry matching, consent-aware engagement signals, relevance scoring, deduplication and frequency caps.

Do not assume every ordinary WordPress article should create a personalised alert. The event source and eligibility rules must be explicitly defined and verified.

### C. Re-engagement alerts — return to the app

Use carefully controlled, inactivity-based campaigns to invite users back when there is meaningful new content or activity.

Illustrative timing for future testing (not approved production thresholds):
- Around 3 days inactive: generally no notification by default.
- Around 7 days: consider one personalised catch-up notification.
- Around 14 days: consider a stronger weekly/editorial catch-up.
- Around 30 days: consider a limited win-back message.

These are hypotheses, not existing system behaviour or final product commitments. Before implementation, define inactivity using reliable app activity data and test cadence, message value and opt-out impact.

Rules:
- Do not send when the user has disabled the relevant notification category or push permission.
- Do not send when there is no genuinely new, relevant content to show.
- Suppress or reset re-engagement after the user returns to the app.
- Avoid repeated reminders to users who ignore notifications.
- Respect quiet hours, frequency caps, consent and applicable privacy requirements.
- Prefer a useful catch-up summary or relevant content over generic "come back" messages.

## 3. Shared processing and delivery

The three trigger groups should feed the existing TFN Notification Intelligence and delivery architecture, but retain separate trigger policies and analytics.

Conceptual flow:

1. **WordPress editorial event:** an article is published with the dedicated TFN Push Alerts category.
2. **Personalisation/Radar event:** a verified relevant event is available for a user.
3. **Re-engagement scheduler:** an eligible user reaches a tested inactivity threshold and has meaningful new content available.
4. **Notification Intelligence:** evaluates relevance, consent, preferences, deduplication, frequency caps and delivery decision.
5. **Delivery:** create an in-app notification and send a push only when the user and device are eligible.

The current deployed `publish-notification` and `dispatch-notification` Edge Functions and Phase 11.1 intelligence should be inspected before integration. Do not assume the existing publishing function accepts raw WordPress post payloads. Reuse existing tables and logic where appropriate; do not create a parallel notification system.

## 4. WordPress event handling policy

For the editorial trigger, the intended event is the first transition of a supported article to published while assigned the notification category.

- Draft saves: no notification.
- Ordinary published articles without the trigger category: no editorial push.
- Existing article edits: no new alert by default.
- Scheduled articles: evaluate when they actually become published.
- Unpublish/delete: do not treat the article as currently available.
- Republish: define an explicit policy and prevent accidental duplicate alerts.

The secure integration should validate event authenticity and published status, fetch/verify article data from WordPress where appropriate, use idempotency/replay protection, log failures and support safe retries. WordPress publishing must not wait for the full push-delivery process.

## 5. Analytics

Measure each trigger group separately:
- Eligible events and users.
- In-app notifications created.
- Push notifications attempted and delivered where measurable.
- Notification open rate.
- Article opens/reads following notification.
- App returns following re-engagement.
- Opt-outs and notification permission changes.
- Duplicate, suppressed and failed events.

Use these measures to improve usefulness, not to maximise notification volume.

## 6. Current implementation status and dependencies

**Already implemented/deployed (per Phase 11 and 11.1 handoffs):**
- Notification centre and preferences.
- Push-device registration and dispatch infrastructure.
- Relevance scoring and reason tracking.
- Consent-aware behavioural signal use.
- Deduplication and frequency caps.
- Delivery decisions and notification intelligence.

**Not yet connected or verified:**
- WordPress publishing events are not connected to the notification engine.
- The dedicated hidden WordPress category and its exact name/slug have not been created or verified.
- The end-to-end category-to-notification workflow has not been implemented or tested.
- A reliable re-engagement scheduler, inactivity policy and campaign analytics are not established.
- Push credentials, EAS setup and physical-device push validation remain separate launch dependencies.

## 7. Deferred implementation plan

This document records product direction for future integration and stability work. Do not implement this now solely because it is documented.

When implementation is scheduled:
1. Inspect the actual TFN WordPress setup, REST API, categories, post types and custom publishing hooks.
2. Inspect the deployed Supabase Edge Function contracts and notification schema.
3. Confirm the category name/slug and public-visibility behaviour.
4. Implement a secure, retryable and idempotent WordPress event bridge.
5. Connect the category-gated editorial event to existing Notification Intelligence.
6. Design re-engagement scheduling separately, based on verified activity data and user preferences.
7. Test with test accounts before sending any real user notifications.

**Do not broaden this into notifications for every article. The explicit category gate and selective user relevance are core product requirements.**
