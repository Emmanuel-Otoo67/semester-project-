# LibTrack Homepage and Support Design

**Date:** 2026-11-30  
**Status:** Approved in conversation; awaiting written-spec review

## Goal

Make LibTrack’s public website explain the real library workflow, purpose, and founder clearly, and provide a dedicated support page whose form sends messages to `otooprof@gmail.com` through Resend.

## Confirmed design

- Preserve the existing LibTrack identity: black, orange-yellow (`#FDBF2D`), white, and soft neutral surfaces.
- Keep the current hero and existing public-page shell as the visual baseline.
- Keep the actual four-step workflow: student account/profile creation, staff catalogue preparation, entrance QR check-in/out, and staff checkout/renewal/return with student loan history.
- Add a visible **How it works** navigation item that links to the existing workflow section.
- Expand **About** to explain that LibTrack replaces scattered handwritten attendance and circulation records with shared, current records, and clarify the student, staff, and entrance-kiosk interfaces.
- Include a founder credit for **Emmanuel Otoo**. This name is inferred from the project/account identity and should be corrected if the founder wants a different public display name.
- Add a dedicated `/support` page using the existing public website styling. Navbar and footer Support links open this page.
- Support form fields: name, reply email, subject, and message. Provide required-field/email validation, disabled/submitting state, clear success and retryable error states, a hidden honeypot field, and responsive/keyboard-accessible controls.
- The form sends a message to the fixed recipient `otooprof@gmail.com`. The visitor’s email is used only as `reply_to`; the visitor cannot choose or alter the destination.

## Email delivery architecture

- Add a narrowly scoped public endpoint: `POST /api/v1/public/support`.
- Permit only this endpoint anonymously in Spring Security. Existing staff/student authorization rules remain in force for all other API routes.
- Validate and cap all fields server-side: name 120 chars, email 254 chars, subject 160 chars, message 5,000 chars. Reject invalid requests with the project’s standard validation response.
- Send through Resend’s HTTP API using Java 21 `HttpClient`; do not add an SDK or database table.
- Read `RESEND_API_KEY` and `RESEND_FROM_EMAIL` from server environment configuration. The From address must be verified in Resend. Set them on the Render API service; never expose the key in Vite/Vercel variables or browser code.
- Use a fixed destination and plain-text message content. Set the submitted email as `reply_to`. Do not log message contents, email addresses, API keys, or Resend request headers.
- Return a generic success response only after Resend accepts the message. On provider failure, return a safe retryable error without leaking provider secrets or raw response details.
- Apply a lightweight per-IP request throttle and honeypot check before sending. The throttle is per running API instance and is an abuse deterrent, not a durable/global quota; Resend account limits remain the final delivery safeguard.
- Do not store submitted messages in the LibTrack database.

## Page and interaction behavior

- `/` retains the current hero, features, FAQ, CTA, and footer, with the approved workflow and About content improved and the How it works navigation link added.
- `/support` contains a focused heading, short guidance about what to include, the form, a success state that confirms delivery to LibTrack support, and a way back to the homepage.
- Form validation runs in the browser for immediate feedback and on the API for enforcement. A network/provider error preserves entered values so the visitor can retry.
- Email controls must work on desktop, tablet, and mobile, with visible focus, associated labels, accessible error/status announcements, and reduced-motion respect.

## Out of scope

- No database migration, support inbox/dashboard, attachment upload, authentication requirement, marketing email, or changes to staff/student portals in this phase.
- No claims about response-time guarantees or support availability.
- This phase does not deploy or configure Render secrets; it documents the exact environment variables needed after implementation.

## Acceptance criteria

1. Homepage navigation has a working How it works link and links to the new Support page.
2. About explains the real record-keeping problem, the actual LibTrack interfaces/workflow, and founder attribution.
3. `/support` renders the form and its loading, success, validation, and failure states responsively.
4. A valid submission reaches `otooprof@gmail.com` through Resend with the visitor set as reply-to.
5. An invalid/oversized request is rejected server-side, the honeypot and throttle do not send mail, and provider failure does not falsely report success.
6. Anonymous access is limited to the support endpoint; all existing protected API routes stay protected.
7. No secrets or submitted message content are included in frontend assets, API responses, or logs.
8. No schema migration or dependency is introduced.

## Open review item

Confirm the public founder name **Emmanuel Otoo**. The display value is based on the account/project identity available in this workspace.
