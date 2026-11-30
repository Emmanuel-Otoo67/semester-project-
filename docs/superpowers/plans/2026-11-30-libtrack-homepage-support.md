# LibTrack Homepage and Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the public LibTrack homepage content and add a dedicated support form that delivers messages to `otooprof@gmail.com` through Resend.

**Architecture:** Keep the React/Vite website and Spring Boot API. Extract shared public-site navigation/footer for homepage and `/support`; add one narrowly public Spring endpoint, validate and throttle submissions, then send plain-text mail through Resend’s HTTP API using server-only configuration. No database changes or dependencies.

**Tech Stack:** React 18, TypeScript, React Router 7, Vite, Vitest, Spring Boot 3.5, Java 21 `HttpClient`, Jakarta Validation, JUnit 5, MockMvc.

**Spec:** `docs/superpowers/specs/2026-11-30-libtrack-homepage-support-design.md`

## Global Constraints

- Preserve the black, `#FDBF2D`, white, and soft-neutral LibTrack identity.
- Use only the actual student signup/profile, staff catalogue, entrance QR attendance, and loan/return workflows described in the spec.
- Keep the recipient fixed to `otooprof@gmail.com`; submitted email is reply-to only.
- Keep `RESEND_API_KEY` and verified `RESEND_FROM_EMAIL` on the Render API service; never expose secrets to Vite/Vercel.
- Keep the support route anonymous and leave every other protected route protected.
- Do not persist submissions, add a database migration, or add dependencies.
- Do not log support message contents or email addresses.

## Review Focus

1. Resend is unset or misconfigured: return a safe retryable error and never report delivery — test in Task 1.
2. Visitor alters recipient or supplies HTML/CRLF content: recipient remains fixed and message is plain text — test in Task 1.
3. Requests omit, exceed, or malform fields: reject server-side with field validation — test in Task 1.
4. Honeypot or request throttle trips: do not call Resend — test in Task 1.
5. Anonymous access is broadened by the security matcher: only support is public — test in Task 1.

---

### Task 1: Public support endpoint and Resend delivery

**Files:**
- Create: `src/main/java/com/libtrack/support/api/SupportController.java`
- Create: `src/main/java/com/libtrack/support/api/SupportRequest.java`
- Create: `src/main/java/com/libtrack/support/api/SupportReceipt.java`
- Create: `src/main/java/com/libtrack/support/service/SupportEmailService.java`
- Create: `src/main/java/com/libtrack/support/service/ResendSupportEmailService.java`
- Create: `src/main/java/com/libtrack/support/service/SupportRequestThrottle.java`
- Create: `src/test/java/com/libtrack/support/api/SupportAuthorizationTest.java`
- Create: `src/test/java/com/libtrack/support/service/ResendSupportEmailServiceTest.java`
- Modify: `src/main/java/com/libtrack/platform/config/SecurityConfig.java`
- Modify: `src/main/resources/application.yml`

**Interfaces:**
- `POST /api/v1/public/support` consumes JSON `{name,email,subject,message,website}` and returns an acknowledgement only after Resend accepts the email.
- `SupportRequest` uses server validation: name 1–120 chars, email valid and at most 254 chars, subject 1–160 chars, message 1–5,000 chars; `website` is a honeypot and any nonempty value is discarded without sending.
- `SupportEmailService.send(SupportRequest request)` sends to the fixed recipient and sets the request email as reply-to.
- Throttle allows at most 3 real submissions per client address in a 15-minute fixed window; keep its storage bounded and thread-safe.
- Resend configuration reads `${RESEND_API_KEY}` and `${RESEND_FROM_EMAIL}` on the API server. Missing configuration produces a safe service-unavailable response; provider details are not returned to clients.

- [ ] **Step 1: Write failing API/security tests** for anonymous support submission, malformed payload rejection, nonempty honeypot not invoking mail delivery, throttle rejection, and anonymous denial on an existing protected API route.
- [ ] **Step 2: Run the focused API tests and confirm the intended failures** because the endpoint and explicit public security matcher do not exist yet.
- [ ] **Step 3: Implement the request DTO, controller, and throttle** with the signatures and exact limits above; set a fixed recipient in server code/config, never in request data.
- [ ] **Step 4: Write failing Resend client tests** using a local JDK `HttpServer` to assert API-key authorization, fixed recipient, reply-to, plain-text message, success handling, and safe handling of non-2xx/timeout responses.
- [ ] **Step 5: Run the Resend client tests and confirm they fail** because the Resend integration does not exist yet.
- [ ] **Step 6: Implement `ResendSupportEmailService`** with Java 21 `HttpClient`, a bounded request timeout, no message logging, and sanitized failures.
- [ ] **Step 7: Run the focused backend tests** and confirm all support, security, validation, honeypot, throttle, and provider behaviors pass.
- [ ] **Step 8: Run the backend test suite** with `./mvnw test` (PowerShell: `./mvnw.cmd test`); fix regressions before continuing.
- [ ] **Step 9: Commit** as `feat: add secure LibTrack support email endpoint`.

### Task 2: Shared public-site chrome and homepage content

**Files:**
- Create: `src/ui/components/SiteChrome.tsx`
- Modify: `src/ui/pages/HomePage.tsx`
- Modify: `src/ui/pages/HomePage.test.tsx`
- Modify: `src/ui/website.css`

**Interfaces:**
- `SiteHeader` renders the shared LibTrack brand/navigation/sign-in action and accepts an optional active-page label.
- `SiteFooter` renders shared Explore and Account links plus a Support link to `/support`.
- Homepage navigation retains Home, Features, About, FAQ, and adds How it works plus a Support link to `/support`.

- [ ] **Step 1: Update homepage tests first** to assert the How it works link targets `#how-it-works`, Support targets `/support`, About explains the handwritten-record problem, the four actual workflow steps remain visible, and founder attribution says Emmanuel Otoo.
- [ ] **Step 2: Run the focused homepage test and confirm it fails** on the missing navigation/content assertions.
- [ ] **Step 3: Extract shared header/footer into `SiteChrome.tsx`** and update `HomePage.tsx` to use them without changing the hero or dashboard preview.
- [ ] **Step 4: Improve About copy** to describe manual attendance/circulation records, student/staff/kiosk responsibilities, and founder credit without inventing functionality.
- [ ] **Step 5: Run homepage tests and the frontend build**; confirm nav, anchors, mobile menu, reduced-motion behavior, and prior hero tests remain intact.
- [ ] **Step 6: Commit** as `feat: clarify LibTrack public homepage workflow`.

### Task 3: Dedicated support page and form

**Files:**
- Create: `src/ui/pages/SupportPage.tsx`
- Create: `src/ui/pages/SupportPage.test.tsx`
- Modify: `src/ui/routing/AppRoutes.tsx`
- Modify: `src/ui/routing/AppRoutes.test.tsx`
- Modify: `src/ui/website.css`
- Modify: `README.md` or `docs/deployment.md` (add exact setup steps in the existing deployment guidance)
- Modify: `render.yaml`
- Modify: `.env.example`

**Interfaces:**
- Public route `/support` renders the shared `SiteHeader` and `SiteFooter` without mounting `AuthProvider`.
- Form submits `{name,email,subject,message,website}` through `apiFetch` to `POST /api/v1/public/support`.
- Render blueprint declares `RESEND_API_KEY` and `RESEND_FROM_EMAIL` as `sync: false`; `.env.example` documents placeholders without secrets. Deployment docs state that the From sender/domain must be verified in Resend.

- [ ] **Step 1: Write failing route and form tests** for direct `/support` rendering, required/email validation, in-progress/disabled state, successful delivery confirmation, preserved values on error, honeypot field presence, and no auth/session request.
- [ ] **Step 2: Run focused frontend tests and confirm the route/form assertions fail.**
- [ ] **Step 3: Implement the responsive accessible form** using the existing black/gold design tokens, labeled controls, inline errors, live status feedback, honeypot, and explicit submit state.
- [ ] **Step 4: Add `/support` to `AppRoutes`** as a public route and link the shared navigation/footer to it.
- [ ] **Step 5: Document Render environment values** and the verified Resend sender requirement; do not put actual credentials in repo files.
- [ ] **Step 6: Run focused page/route tests and `npm run build`**; confirm the site does not call session APIs when opening public Support.
- [ ] **Step 7: Commit** as `feat: add LibTrack support page and form`.

### Task 4: Integration verification and handoff

**Files:**
- Review only: all Task 1–3 files and the approved spec.

- [ ] **Step 1: Run the full frontend suite** with `npm test` and production build with `npm run build`.
- [ ] **Step 2: Run the full backend suite** with `./mvnw test` (PowerShell: `./mvnw.cmd test`).
- [ ] **Step 3: Review `git diff --check` and `git status`**; ensure no secrets or unrelated files are included.
- [ ] **Step 4: Verify deployment documentation** clearly says the Render service needs a Resend API key and verified sender address; no database migration is required.
- [ ] **Step 5: Commit** any focused integration fixes as `fix: verify LibTrack support delivery flow`.

## Self-review

- Spec coverage: homepage navigation, About/founder/workflow, dedicated support route, server delivery, privacy, abuse checks, security boundaries, deployment setup, and no-schema constraint map to Tasks 1–4.
- Interface consistency: frontend request field names match `SupportRequest`; endpoint path matches security matcher and `apiFetch`; Render environment names match Spring placeholders.
- Error behavior: no provider details reach the client, and the frontend preserves content on failed sends.
- Scope: staff and student portal pages, account flows, database schema, and delivery deployment remain out of scope.
