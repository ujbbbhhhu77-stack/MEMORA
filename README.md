# MEMORA

MEMORA is a dark-blue spaced-repetition vocabulary app starter with Android APK CI.

## Included
- Add English words with multiple Uzbek translations.
- Persistent on-device storage (localStorage) and migration from v1.
- Flashcard review: English first, tap to reveal translations and an optional English example sentence.
- Again / Hard / Good / Easy scheduling.
- Android local notifications: permission request, grouped review reminders, short Again reminders, and rescheduling when app data changes or app reopens.
- JSON backup export/import.
- Optional Gemini sentence generation through a Cloudflare Worker. The API key stays server-side.
- GitHub Actions debug APK build.

## Build APK using GitHub
1. Create a repository named `memora` and upload the contents of this project to its root.
2. Open the repository's **Actions** tab and enable Actions if prompted.
3. Run **Build MEMORA Android APK**, or push to `main`.
4. Open the completed workflow run and download `memora-debug-apk` under Artifacts.
5. Extract the ZIP and install `app-debug.apk` on your Android phone. You may need to allow installation from the file manager.

## Enable AI sentence generation
The AI endpoint is intentionally separate so the Gemini API key is not exposed in the APK or public source code.

1. Install Node.js and Wrangler on a computer, or use Cloudflare's web dashboard.
2. Create a Cloudflare Worker using `server/worker.js` and `server/wrangler.toml`.
3. Add a Worker secret named `GEMINI_API_KEY` (never commit the key to GitHub).
4. Deploy the Worker. Copy its `workers.dev` URL.
5. Copy `.env.example` to `.env`, set `VITE_AI_ENDPOINT` to the Worker URL, then rebuild the APK.
6. The app sends the new word and the full saved vocabulary list to the Worker. The Worker asks Gemini for one concise English B2-C1 sentence per new word.

## Notifications
Android notifications are local and do not need a server. On the first app launch, tap the bell and allow notifications. Review reminders are grouped by due date at 09:00 local time; Again reviews are scheduled near their short due time. Android battery restrictions and manufacturer-specific settings can affect delivery; test on the target phone.

## Storage / sync
Words are saved on that device. Use **Zaxira olish** and **Zaxiradan tiklash** to transfer a JSON backup. Automatic cloud sync is not included yet because it requires a user-owned cloud database and authentication configuration.

## Important
This is a debug/testing APK workflow, not a signed Play Store release. Before public release, add app icon assets, production signing, privacy policy, stronger abuse controls for the AI endpoint, and test notification behavior on the target Android version.
