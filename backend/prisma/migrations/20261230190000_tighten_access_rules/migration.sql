-- Tighten access rules and support warm-up / cool-down.
-- Safe to run more than once, and compatible with the app version it replaces.

-- ============================================================================
-- 1. MIGRATION HISTORY: no access through the public API
-- ============================================================================
-- The old policy was meant for the service role but applied to everyone.
-- Prisma connects as the table owner, so it is not affected.

DROP POLICY IF EXISTS "Service role can manage migrations" ON "_prisma_migrations";
REVOKE ALL ON TABLE "_prisma_migrations" FROM anon, authenticated;

-- ============================================================================
-- 2. ADMINS
-- ============================================================================
-- Kept outside the public schema, so the API does not expose it.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE TABLE IF NOT EXISTS private.admins (
  user_id TEXT PRIMARY KEY
);
REVOKE ALL ON TABLE private.admins FROM PUBLIC, anon, authenticated;

-- Same ID as ADMIN_USER_IDS in mobile/src/config/env.ts
INSERT INTO private.admins (user_id)
VALUES ('78a1424f-d85d-4898-81c3-3704d53c1cfb')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM private.admins WHERE user_id = auth.uid()::text)
$$;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon, authenticated;

-- ============================================================================
-- 3. EXERCISES: only an admin can publish, and nobody can hard delete
-- ============================================================================
-- Owners keep control of their exercise until it is verified. After that it is
-- shared content. Deleting is a soft delete (deleted_at), because a hard delete
-- cascades into every workout that uses the exercise.

DROP POLICY IF EXISTS "Authenticated users can create exercises" ON "exercises";
CREATE POLICY "Authenticated users can create exercises"
  ON "exercises"
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid())::text = created_by
    AND (is_verified = false OR (SELECT private.is_admin()))
  );

DROP POLICY IF EXISTS "Users can update own exercises" ON "exercises";
CREATE POLICY "Users can update own exercises"
  ON "exercises"
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid())::text = created_by AND is_verified = false)
  WITH CHECK ((SELECT auth.uid())::text = created_by AND is_verified = false);

DROP POLICY IF EXISTS "Users can delete own exercises" ON "exercises";

-- Deleted exercises stay readable, so workouts that use them still work. The app
-- leaves them out of the library.
DROP POLICY IF EXISTS "Anyone can view verified exercises" ON "exercises";
CREATE POLICY "Anyone can view verified exercises"
  ON "exercises"
  FOR SELECT
  USING (is_verified = true);

DROP POLICY IF EXISTS "Admins can view all exercises" ON "exercises";
CREATE POLICY "Admins can view all exercises"
  ON "exercises"
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "Admins can update all exercises" ON "exercises";
CREATE POLICY "Admins can update all exercises"
  ON "exercises"
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- The app never creates families, and everyone sees them
DROP POLICY IF EXISTS "Authenticated users can create exercise families" ON "exercise_families";

-- ============================================================================
-- 4. USERS: the email always comes from the sign-in account
-- ============================================================================
-- Otherwise a user could claim someone else's address, and the unique index on
-- users.email would stop that person from getting a profile.

CREATE OR REPLACE FUNCTION private.set_user_email_from_auth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  account RECORD;
BEGIN
  -- Only for requests from the app. Direct database access has no auth.uid().
  IF auth.uid() IS NOT NULL THEN
    SELECT email, email_confirmed_at INTO account
    FROM auth.users
    WHERE id = auth.uid();

    IF FOUND AND account.email IS NOT NULL THEN
      NEW.email := account.email;
      NEW.email_verified := account.email_confirmed_at IS NOT NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.set_user_email_from_auth() FROM PUBLIC;

DROP TRIGGER IF EXISTS set_user_email_from_auth ON "users";
CREATE TRIGGER set_user_email_from_auth
  BEFORE INSERT OR UPDATE ON "users"
  FOR EACH ROW EXECUTE FUNCTION private.set_user_email_from_auth();

-- ============================================================================
-- 5. WORKOUTS: free the name of a deleted workout, add warm-up and cool-down
-- ============================================================================
-- The live database has this index under a different name than the migrations.

DROP INDEX IF EXISTS "unique_workout_name_per_user";
DROP INDEX IF EXISTS "workouts_name_created_by_key";
CREATE UNIQUE INDEX IF NOT EXISTS "unique_active_workout_name_per_user"
  ON "workouts" ("name", "created_by")
  WHERE "deleted_at" IS NULL;

ALTER TABLE "workouts" ADD COLUMN IF NOT EXISTS "warm_up_seconds" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "workouts" ADD COLUMN IF NOT EXISTS "cool_down_seconds" INTEGER NOT NULL DEFAULT 0;

-- Make the API notice the new columns right away
NOTIFY pgrst, 'reload schema';
