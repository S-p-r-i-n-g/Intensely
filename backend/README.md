# Intensely database

The app talks to Supabase directly, so there is no API server here. This folder holds what defines the database:

- `prisma/schema.prisma`: the tables. The app's tests (`mobile/jest/fakeSupabase.ts`) read it too.
- `prisma/migrations/`: every change made to the database, including the access rules.
- `prisma/seed.ts`: the seven starter exercise families.
- `scripts/import-exercises.ts`: loads `exercise_library_master.csv` from the repository root.
- `scripts/verify-data.ts` and `scripts/verify-rls.js`: read-only checks.

## Use it

```bash
cd backend
npm install
cp .env.example .env      # then set DATABASE_URL
npm run prisma:generate   # needed before the seed, import and verify-data scripts
```

`DATABASE_URL` decides which database every command here changes. Use a local one unless you mean to change the live one.

The migrations use Supabase's `auth.uid()` function and its `anon` and `authenticated` roles, so a plain local Postgres
needs stand-ins for those before `npx prisma migrate deploy` works.
