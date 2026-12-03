# Google sign-in: setup (owner)

The app has **Continue with Google** on the welcome screen, on the sign-in screen and under Secure your account. It works only after these steps. Until then the button leads to an error, so do not publish a build with it before finishing them.

## 1. Google Cloud (console.cloud.google.com)

1. Select the project you already use for Firebase, or create one.
2. **Google Auth Platform** (or APIs & Services, OAuth consent screen): app name `TrainHive`, a support email, audience **External**. Home page `https://train-hive.app`, privacy policy `https://train-hive.app/privacy.html`, terms `https://train-hive.app/terms.html`, authorized domain `train-hive.app`.
3. While the app is in **Testing**, only the test users you list can sign in. Add your own address. Publish the app before real members use it.
4. **Clients, Create client**: type **Web application** (also for the Android app, because sign-in goes through Supabase). Authorized JavaScript origin: `https://train-hive.app`. Authorized redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback` (copy it from the Supabase Google provider page).
5. Copy the client ID and client secret. The secret goes only into Supabase: never into the app, the repository or a chat.

## 2. Supabase dashboard

1. **Authentication, Providers (Sign In / Providers), Google**: enable, paste the client ID and secret, save.
2. In the sign-in settings, turn on **Allow manual linking** (needed to add Google to an existing anonymous account without losing it).
3. **Authentication, URL Configuration**: Site URL `https://train-hive.app`; Redirect URLs `https://train-hive.app/**` and `trainhive://**`. For local testing add `http://localhost:8081/**`.

## 3. Ship the app

Build and upload the web app (docs/WEB_DEPLOY.md) and build a new APK. The legal texts changed (Google login): follow the legal steps in docs/GO_LIVE.md.

## 4. Test

1. On a device with your member account: Profile, Secure your account, Continue with Google. You come back to Profile and it shows the account as secured. Your communities are unchanged.
2. On a second device: Continue with Google on the welcome screen, same Google account. You see the same communities.
3. Try linking a Google account that already belongs to another TrainHive account: a message says so and nothing changes.
4. Cancel on the Google screen: you return without an error.
5. Delete a throwaway account that used Google and check it disappears from Authentication, Users.

## Notes

- If your email was already added to an account with a code, signing in with Google using the same verified address opens that same account.
- A Google login that is new to TrainHive creates an empty account; the welcome screen then says they are signed in and asks them to join with an invitation code.
- An iOS App Store release with Google sign-in also has to offer Sign in with Apple (or another equivalent option under Apple's rules).
