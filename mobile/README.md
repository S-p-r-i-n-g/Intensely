# Intensely Mobile App

## Run it on an iPhone

You need a Mac or PC with Node 22 (Expo does not support Node 23 or 25), and [Expo Go](https://apps.apple.com/app/id982107779)
from the App Store. Expo Go only runs the newest Expo SDK, so update it if it says the project is incompatible.

```bash
cd mobile
npm ci
cp -n ../.env .env        # the app needs the Supabase address and key; keeps an existing .env
npx expo start --go --clear
```

Scan the QR code with the iPhone's Camera app while both are on the same Wi-Fi. If the phone can't connect,
run `npx expo start --go --tunnel` instead (it needs a free Expo account: `npx expo login`).

- `--go` matters: this project also includes `expo-dev-client`, so without it the QR code looks for a custom build.
- The app uses the live database. Workouts you create or finish on the phone are real.
- Links in password reset emails (`intensely://`) don't open in Expo Go. They need a real build.
