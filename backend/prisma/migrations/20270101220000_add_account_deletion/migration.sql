-- Lets people delete their own account from inside the app, which the App Store
-- requires. Safe to run more than once.
--
-- Profile photos are not covered: Supabase only allows deleting files through
-- its storage API, so the app deletes them first.

CREATE OR REPLACE FUNCTION public.delete_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  account UUID := auth.uid();
BEGIN
  IF account IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  -- Exercises only this person could see. One used in someone else's workout
  -- stays, without its creator, because deleting it would change that workout.
  -- So do verified ones, which are part of the shared library.
  DELETE FROM public.exercises e
  WHERE e.created_by = account::text
    AND e.is_verified = false
    AND NOT EXISTS (
      SELECT 1
      FROM public.circuit_exercises ce
      JOIN public.circuits c ON c.id = ce.circuit_id
      JOIN public.workouts w ON w.id = c.workout_id
      WHERE ce.exercise_id = e.id
        AND w.created_by IS DISTINCT FROM account::text
    );

  -- Cascades to workouts, history, favorites, progress and preferences
  DELETE FROM public.users WHERE id = account::text;

  -- Cascades to sign-in sessions
  DELETE FROM auth.users WHERE id = account;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_account() TO authenticated;

NOTIFY pgrst, 'reload schema';
