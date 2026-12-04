# TrainHive — Steps to go live

Tick items off as you go. "Owner" means you (the person with the accounts); "Claude" means work I can do in this repository. Nothing below has been done yet unless marked.

Status today: all four milestones are built and tested locally (2003 automated tests pass). The app has **never run against your hosted Supabase project or on a physical phone**, so Phase 1 comes first and everything else depends on it.

---

## Phase 1 — Make it work for you (about 1 day)

| # | Step | Owner |
|---|---|---|
| 1 | In Supabase: **Authentication → Attack Protection**, switch **CAPTCHA off** and click **Save** (the app sends no CAPTCHA token yet; with it on, joining fails). | Owner |
| 2 | In Supabase: **Authentication → Sign In / Providers**, confirm **Allow anonymous sign-ins** is on. | Owner |
| 3 | In Supabase: **Database → Extensions**, enable `pg_cron` and `pg_net` (the every-minute jobs need them). | Owner |
| 4 | In the project folder run `npx supabase@latest link --project-ref cxrdwcmhdsndkzmvilcg`, then `npx supabase@latest db push --remote` to apply every migration (it must reach `20261120000100`). Check with `npx supabase@latest migration list --remote` that no row has a blank Remote column. | Owner |
| 5 | In the SQL editor: `select jobname, schedule from cron.job;` should list the TrainHive jobs (deadline decisions, announcement publishing, reminders, purge). | Owner |
| 6 | Issue your first creator code (SQL editor): `select public.admin_create_creator_code('for me', 14, 1);` or use the first-organizer bootstrap `admin_create_community`. | Owner |
| 7 | `npm start`, open the app on your Android phone in Expo Go, create your community from the start screen with the code. | Owner |
| 8 | Work through the manual test script in `docs/QA_REPORT.md` (steps 1–99) with **two accounts** (two phones, or phone plus browser). Write down every failure and send it to me. | Owner, then Claude fixes |
| 9 | Confirm the deadline job on its own: create a training whose RSVP deadline is 3 minutes away, with the minimum met or not, close the app, and check that it becomes **Confirmed** or **Cancelled** by itself. | Owner |

**Exit criteria:** you and a second person can create a training, RSVP, see counts update live, watch the deadline decision happen without the app open, mark attendance, and read statistics.

---

## Phase 2 — Fix what the first real run finds (1–3 days)

| # | Step | Owner |
|---|---|---|
| 10 | Fix defects from the real run (expect some: nothing has been rendered on a phone or against the real backend until now). | Claude |
| 11 | Re-run the automated suite (`npm test`, `npm run typecheck`, `npm run lint`) after every fix. | Claude |
| 12 | Decide the open product questions (see "Decisions" below). | Owner |

---

## Phase 3 — Installable app for your real members

### 3a. Web version (fastest way for people to use it)
| # | Step | Owner |
|---|---|---|
| 13 | Build the web version task (responsive layout, `/join#code=…` links, hosting files, `docs/WEB_DEPLOY.md`). Status: planned, not started. | Claude |
| 14 | Create a free Netlify or Cloudflare Pages account, build with the three `EXPO_PUBLIC_…` variables, upload the build folder, set a custom domain if you want one. | Owner |
| 15 | In Supabase **Authentication → URL Configuration**, set the site URL to your web address. | Owner |
| 16 | Set `EXPO_PUBLIC_WEB_APP_URL` so invitation messages carry a clickable join link. | Owner |

### 3b. Android installable build (APK)
| # | Step | Owner |
|---|---|---|
| 17 | Create the build configuration (`eas.json`) and link the Expo project. | Claude |
| 18 | Create a free Expo account (expo.dev) and run `npx eas-cli@latest login`, `eas init`. | Owner |
| 19 | ~~Replace the placeholder app icon, adaptive icon and splash screen.~~ Done 2026-12-04 from the TrainHive mark; check them on a phone with the next build. | Done |
| 20 | `npx eas-cli@latest build -p android --profile preview` (about 15–20 minutes), then send members the download link. | Owner |
| 21 | Put the APK link into `EXPO_PUBLIC_APP_DOWNLOAD_URL` for the invitation message. | Owner |

---

## Phase 4 — Push notifications (about half a day, mostly account setup)

Follow `docs/PUSH_SETUP.md` end to end. Summary:

| # | Step | Owner |
|---|---|---|
| 22 | Create a Firebase project; add the Android app (`com.robearbyte.trainhive`); download `google-services.json`. | Owner |
| 23 | Create an FCM v1 service-account key in Firebase and upload it with `eas credentials`. | Owner |
| 24 | Set `extra.eas.projectId` (from `eas init`) and build a **development or preview build** (Expo Go on Android does not support remote push). | Owner + Claude |
| 25 | Set function secrets (`DISPATCH_SECRET`, `EXPO_ACCESS_TOKEN` if you enable enhanced security) and deploy the function: `npx supabase@latest functions deploy dispatch-notifications --no-verify-jwt`. | Owner |
| 26 | Store `project_url` and `dispatch_secret` in Supabase Vault (exact SQL is in `docs/PUSH_SETUP.md`) so the every-minute job can call the function. | Owner |
| 27 | Test: create a training, check a phone receives the notification; tap it from the closed app and confirm it opens the right screen. Test denied permission too. | Owner |

---

## Phase 5 — Production hardening (before inviting people outside your own club)

| # | Step | Owner |
|---|---|---|
| 28 | **Supabase plan:** the free plan has no point-in-time backups and pauses inactive projects. For a real club, move to Pro, or schedule your own database dumps. | Owner |
| 29 | **Region:** confirm the project is in an EU region (Frankfurt). | Owner |
| 30 | **Abuse limits:** review Authentication → Rate Limits (anonymous sign-ins per hour per IP). CAPTCHA is not supported yet, so these are the protection. | Owner |
| 31 | **Separate staging project:** create a second free Supabase project for testing migrations before applying them to production. | Owner |
| 32 | **Monitoring:** check Supabase Logs for errors weekly; optionally add a crash reporter (Sentry) — the app already routes errors through one logger. | Owner + Claude |
| 33 | **Secrets:** confirm the `service_role` key and database password are only in your password manager; rotate if they were ever pasted anywhere. Never put them in `.env.local`. | Owner |
| 34 | **Migration discipline:** only ever change the database through new migration files and `db push`, never by hand in the dashboard. | Owner |
| 35 | **Support contact:** pick a support email for store listings and the privacy policy. | Owner |

---

## Phase 6 — Legal and privacy (required for any public store)

TrainHive stores a display name, attendance and participation records, push tokens, and an anonymous account id. You are the data controller; if you or your members are in the EU, GDPR applies.

| # | Step | Owner |
|---|---|---|
| 35a | **Re-check the legal details before launch** (controller name, postal address, privacy email: `EXPO_PUBLIC_CONTROLLER_NAME`, `EXPO_PUBLIC_CONTROLLER_ADDRESS`, `EXPO_PUBLIC_PRIVACY_EMAIL`). They appear publicly in the app and on the web policy pages; set them in the web build environment and as EAS variables for every Android build profile you ship. Consider a dedicated privacy email and a non-home address. | Owner |
| 35b | **Replace the test placeholders** in the EAS variables (`EXPO_PUBLIC_CONTROLLER_NAME`, `EXPO_PUBLIC_CONTROLLER_ADDRESS`, `EXPO_PUBLIC_PRIVACY_EMAIL`) with your real details for every environment real members will use (EAS production, the web build, `.env.local`), rebuild the app and the web app, and run `npm run legal:build`. During testing they hold placeholders ("TrainHive Test (placeholder)", `privacy@example.com`). | Owner |
| 35c | **Remove the permanent test community's access:** revoke its reusable never-expiring invitation codes (`update public.invitation_codes set revoked_at = now() where ...`), and delete or isolate the test community and test accounts (best: test in a separate staging Supabase project, item 31). | Owner |
| 36 | Write a **privacy policy** (what is stored, why, how long, who can see it, Supabase as processor, how to ask for deletion) and host it at a public URL. I can draft it. | Owner + Claude |
| 37 | Define the **data deletion process**: how a member asks, and the SQL/RPC you run to delete their account (an in-app "Delete my account" action is a sensible addition; I can build it). Google Play requires an account-deletion path for apps with accounts. | Owner + Claude |
| 38 | Short **terms of use** (organizers are responsible for their communities' content). | Owner |
| 39 | Decide **retention** (for example attendance history kept for N years; notification rows are already purged after 90–180 days). | Owner |
| 40 | If members can be under 16, check local rules on consent for minors. | Owner |

### GDPR operations documents (G3, 2026-11-23)

Read these first; each one names the owner actions it needs. All are drafts and none contains your personal details (placeholders like `[CONTROLLER NAME]`).

- `docs/RECORD_OF_PROCESSING.md` — record of processing (Art. 30), including the **retention register for every table** and the procedures for e-mail requests and operator erasure.
- `docs/DPIA_DRAFT.md` — DPIA screening and draft assessment (workout logs, emergency contacts); you sign the conclusion.
- `docs/PROCESSORS_CHECKLIST.md` — DPAs with Supabase, Expo, Google Firebase and the web host; EU region check; sub-processors; transfers.
- `docs/BREACH_RUNBOOK.md` — what to do in the first hour, 72-hour notification to ANSPDCP, member message templates, key rotation steps.
- `docs/CLAIMS_AUDIT.md` — every claim of the privacy notice and the terms checked against the code; gaps and the exact text changes.

| # | Step | Owner |
|---|---|---|
| 40a | **Sign / accept the DPAs** and confirm the Supabase project is in an EU region (`docs/PROCESSORS_CHECKLIST.md`). | Owner |
| 40b | **Event discussions are live in the app but not described in the privacy notice or the terms** (`docs/CLAIMS_AUDIT.md`, gap A). Before real members: either describe them (flip `FEATURES.eventPosts`, add the listed text, version 3) or hide the feature. | Owner decides, Claude implements |
| 40c | **Inactive-account clean-up is built but switched OFF.** Turn it on only deliberately, after: the app calls `record_app_open` (mobile task), the notice describes it (`docs/CLAIMS_AUDIT.md`, gap B), and `select public.retention_preview();` shows numbers you expect. Then `select public.admin_set_retention_enabled(true);`. | Owner |
| 40d | Fill in and sign the **DPIA** conclusion; fill in the **breach runbook** contacts in your private copy. | Owner |
| 40e | **Lawyer review** of the notice, the terms, the record of processing and the DPIA; only then set `LEGAL_REVIEWED = true`. | Owner + lawyer |
| 40f | Decide whether attendance history should be capped at N years (today it is kept for the life of the community, anonymized on deletion) and check the Supabase Auth audit-log retention (`docs/RECORD_OF_PROCESSING.md` section 7). | Owner |
| 40g | **Check account deletion on the hosted project once** (after the migrations are pushed): delete a throwaway account in the app, then confirm it is gone from `auth.users` and `auth.identities`. If the database is not allowed to delete Auth users, deploy the fallback Edge Function (`npx supabase@latest functions deploy delete-account`, no secrets needed) and ask for the app change; otherwise leave it undeployed. Guide: `docs/ACCOUNT_DELETION_FALLBACK.md`. | Owner (+ Claude if the fallback is needed) |
| 40h | **Invitation expiry is now set by the server** (migration `20261203000100_invitation_duration.sql`): push the migration **before** installing the app version that sends a duration. Old APKs keep working; an expiry they send that is in the past or more than 90 days ahead by the server clock is now refused. | Owner |
| 40i | **Account recovery by email** (code in the app, no passwords): follow `docs/ACCOUNT_RECOVERY_SETUP.md` (Email provider on, both email templates show `{{ .Token }}`, custom SMTP, rate limits) and run its two-device test. Without the templates the app cannot work (members get a link, not a code); without SMTP only the project team can receive codes. | Owner |
| 40j | If you use a **custom SMTP provider** it is a processor: sign its DPA, add it to `docs/PROCESSORS_CHECKLIST.md` and name its kind in the privacy notice (`docs/CLAIMS_AUDIT.md` E7). Mention the optional email in the Play **Data safety** form (item 43: "Email address", optional, account management, not shared, deletable on request). | Owner |

---

## Phase 7 — Google Play Store

| # | Step | Owner |
|---|---|---|
| 41 | Create a **Google Play Console** developer account (one-time 25 USD fee, identity verification can take days). | Owner |
| 42 | Prepare store assets: app name, short and full description, 512×512 icon, 1024×500 feature graphic, at least 2 phone screenshots, a contact email, the privacy-policy URL. | Owner + Claude |
| 43 | Fill the **Data safety** form and **content rating** questionnaire (honest answers from Phase 6). | Owner |
| 44 | Build a signed **production AAB**: `npx eas-cli@latest build -p android --profile production` (EAS manages the signing key; back up the credentials it shows you). | Owner |
| 45 | Run a **closed test**. Google currently requires new personal accounts to run a closed test with a minimum number of testers for a minimum number of days before production access; check the exact current numbers in Play Console. | Owner |
| 46 | Apply for production access, then publish. Reviews can take days. | Owner |
| 47 | Plan updates: increment `version` and `android.versionCode` for every release; use `eas update` for small JavaScript-only fixes. | Owner |

---

## Phase 8 — iPhone (optional, later)

| # | Step | Owner |
|---|---|---|
| 48 | Apple Developer Program (99 USD/year); an App Store listing; push through APNs (EAS handles most of it). The web version works on iPhone in the meantime. | Owner |

---

## Launch plan

1. **Pilot** with your own club (5–15 people) for 2–4 weeks on the web version or the APK. Run real trainings, attendance and announcements.
2. Collect feedback weekly; I fix and ship.
3. Only then open the Play Store release and invite other clubs by giving them creator codes.

---

## Decisions still open (need you)

- **Attendance rate:** "Not recorded" sessions count in the denominator (the spec's formula); the screen says so. Keep, or compute over recorded sessions only?
- **RSVP reliability:** counts only RSVPs "going" with a recorded outcome (kinder than the literal spec wording). Keep?
- **One display name across communities** (the app says so when you join a second one). Keep?
- **Account recovery:** DONE in the app (2026-11-24): an optional email with a 6-digit code (Profile, Secure your account; Welcome, I already have an account). It works once you do the Supabase setup in `docs/ACCOUNT_RECOVERY_SETUP.md` (item 40i). Still open: whether to ask or nudge members to add an email (today it is only offered in Profile), and Google sign-in (not built; email codes only).
- **CAPTCHA support** for the anonymous sign-in, once you have public traffic.

## Known limitations to tell your members

- Losing the phone or clearing app data loses the account **unless the member added an email** (Profile, Secure your account). With an email they sign in again with a code on any device. Tell members to add one.
- Web and phone are separate identities until the member adds an email and signs in with it on the other device (the web and the phone then share one account).
- The email cannot be removed on its own (Supabase limitation); deleting the account removes it. The data download does not list the email yet.
- Codes expire after one hour by default and the built-in Supabase mail sender only delivers a few emails per hour: set up your own SMTP first.
- Web push needs its own keys and setup (docs/WEB_PUSH_SETUP.md); not yet tried against a real browser push service.
- Two organizers editing the same **training** at once can overwrite each other (communities are protected).
- Delivery receipts for push are not tracked.
- The organizer's per-member statistics list caps at 500 members.

## What cannot be verified without you

Real Realtime updates, the scheduled jobs on the hosted project, push delivery through Expo and Firebase, rendering and gestures on a physical phone, screen-reader behaviour, and the Play Store review. The QA report lists each of these.
