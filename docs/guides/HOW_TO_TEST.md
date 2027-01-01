# How to test the Intensely app

Run everything from `mobile/` with Node 22. The app needs a `mobile/.env` with the Supabase address and key:

```bash
cd mobile
npm ci
cp -n ../.env .env        # keeps an existing .env
```

There is no API server to start. The app talks to Supabase directly, and **it uses the live database**, so accounts
and workouts you create while testing are real.

## Automatic checks

```bash
npm run typecheck
npm test
```

GitHub runs both on every pull request. They use a fake database, so they never touch the live one.

## Run the app

- **Web browser:** `npm run web`. Fastest for checking screens and navigation.
- **Your iPhone:** follow [mobile/README.md](../../mobile/README.md).
- **iOS simulator:** `npm run ios`. Needs a Mac with Xcode.
- **Android emulator:** `npm run android`. Needs Android Studio. Android is untested so far.

## If something goes wrong

- **Phone can't connect:** put the phone and computer on the same Wi-Fi, or add `--tunnel` to the start command.
- **Blank screen or old values:** restart with `npx expo start --clear`.
- **"Network request failed":** check the values in `mobile/.env`, then restart with `--clear`.
