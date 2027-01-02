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
- Links in confirmation and password reset emails open `/open/...` on the website, whose button opens the app (`intensely://`). That needs a real build, not Expo Go.
- The email templates in Supabase link to `{{ .SiteURL }}/open/confirmed?token_hash={{ .TokenHash }}` and `{{ .SiteURL }}/open/reset-password?token_hash={{ .TokenHash }}`, not to `{{ .ConfirmationURL }}`: mail scanners open that one and use it up.

## Release on the App Store

Builds run on Expo's servers, so the Mac doesn't need Xcode. You need a paid Apple Developer account and a
free Expo account.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

The build lands in TestFlight. Test it there, then submit it for review in App Store Connect.

- The project ID in `app.config.js` links the app to its project on expo.dev.
- `eas.json` holds the Supabase address and public key, because Expo's servers don't get your `.env`.
- For a new release, raise `version` in `app.config.js`. The build number goes up by itself.
- The privacy and support pages in `public/` are linked from the app and the store listing. Keep them true
  when the app starts to store something new.
