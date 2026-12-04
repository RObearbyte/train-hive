# Web push: setup (owner)

Push notifications for the web app (installed or in a browser tab). Until these steps are done, the web app says notifications are not available yet; everything else keeps working. Phone-app push (docs/PUSH_SETUP.md) is separate and unchanged, but the same dispatcher, cron job and secrets deliver both.

## 1. Make the key pair (once)

In your own terminal, in the project folder:

```powershell
node scripts/generate-vapid-keys.mjs
```

It prints a public and a private key and saves nothing. Keep them in your password manager. The **private** key goes only into the Supabase secrets (step 3): never into the app, the repository or a chat. Changing the keys later makes every browser subscribe again the next time the app is opened.

## 2. Database

Apply the migration `20261206000100_web_push.sql` (before the new web build is uploaded):

```powershell
npx supabase@latest db push --linked
```

## 3. Function secrets and deploy

`VAPID_SUBJECT` is an address the browsers' push services may use to reach you; use your privacy or a dedicated contact address.

```powershell
npx supabase@latest secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
```

```powershell
npx supabase@latest functions deploy dispatch-notifications --no-verify-jwt
```

The Vault secrets and the schedule from docs/PUSH_SETUP.md (section 6) must be in place.

## 4. Web build

Set `EXPO_PUBLIC_VAPID_PUBLIC_KEY` (the public key) in the web build environment (`.env.local` for a local export), then export and upload as in docs/WEB_DEPLOY.md. The privacy notice changed (browser push services): run `npm run legal:build` for the web pages.

## 5. Test

1. Open the published site in Chrome or Edge (computer or Android). Profile, Notifications, **Enable notifications**, Allow. It then says this device receives push notifications.
2. From another account, publish an announcement. A notification appears; tapping it opens the announcement, both with TrainHive open and with every TrainHive window closed.
3. iPhone or iPad (iOS 16.4 or later): in Safari add TrainHive to the Home Screen, open it from there, sign in, then enable notifications.
4. Profile, Privacy: turn push notifications off. No more messages arrive.
5. Sign out on a test account: no more messages arrive in that browser.

## 6. If nothing arrives

- Supabase, Edge Functions, `dispatch-notifications`, Logs: `web_push` lines show counts and codes. `WebPushNotConfigured`: a secret is missing. `WebPush_401` / `WebPush_403`: the keys do not match the web build, or the subject is not `mailto:` / `https:`. `not_registered`: the browser dropped the subscription; opening the app registers it again.
- On the computer, check that the system's own notification settings allow the browser.
- The browser pane inside the Claude desktop app cannot receive pushes; use a normal browser.

## How it works

The browser's subscription is stored as a token in `device_push_tokens` (platform `web`), so consent, sign-out, account deletion, the data export and clean-up treat it like a phone. The dispatcher encrypts each message for that browser (RFC 8291), signs it with the VAPID key (RFC 8292) and sends it straight to the browser's push service (Google, Mozilla, Apple or Microsoft; no other address is accepted). `public/sw.js` shows it.
