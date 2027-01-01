# Intensely Mobile App

## Run it on an iPhone

You need a Mac or PC with Node 22 (Expo does not support Node 23 or 25), and [Expo Go](https://apps.apple.com/app/id982107779)
from the App Store. Expo Go only runs the newest Expo SDK, so update it if it says the project is incompatible.

```bash
cd mobile
npm ci
cp -n ../.env .env        # the app needs the Supabase address and key; keeps an existing .env
npx expo start --clear
```

Scan the QR code with the iPhone's Camera app while both are on the same Wi-Fi. If the phone can't connect,
run `npx expo start --tunnel` instead (it needs a free Expo account: `npx expo login`).

- The app uses the live database. Workouts you create or finish on the phone are real.
- Links in password reset emails (`intensely://`) don't open in Expo Go. They need a real build.

## Release on the App Store

Builds run on Expo's servers, so the Mac doesn't need Xcode. You need a paid Apple Developer account and a
free Expo account.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init                                         # first time only: links the project to Expo
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

The build lands in TestFlight. Test it there, then submit it for review in App Store Connect.

- `eas init` prints a project ID. Put it in `app.config.js` as `extra.eas.projectId`.
- `eas.json` holds the Supabase address and public key, because Expo's servers don't get your `.env`.
- For a new release, raise `version` in `app.config.js`. The build number goes up by itself.
- The privacy and support pages in `public/` are linked from the app and the store listing. Keep them true
  when the app starts to store something new.
