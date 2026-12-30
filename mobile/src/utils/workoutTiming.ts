/**
 * How long a workout takes. This is the one place that knows the order in which
 * WorkoutExecutionScreen runs its intervals, so every estimate matches the timer.
 *
 * Order: warm-up, then each set of each circuit (all exercises back to back,
 * then one rest), a circuit rest between circuits, then the cool-down.
 */

export const CIRCUIT_REST_SECONDS = 60;

interface WorkoutTiming {
  /** Number of exercises in each circuit */
  exercisesPerCircuit: number[];
  sets: number;
  workSeconds: number;
  restSeconds: number;
  warmUpSeconds?: number;
  coolDownSeconds?: number;
}

export function getWorkoutSeconds({
  exercisesPerCircuit,
  sets,
  workSeconds,
  restSeconds,
  warmUpSeconds = 0,
  coolDownSeconds = 0,
}: WorkoutTiming): number {
  const circuitSeconds = exercisesPerCircuit.reduce(
    (sum, exercises) => sum + sets * (exercises * workSeconds + restSeconds),
    0
  );
  const betweenCircuits = Math.max(0, exercisesPerCircuit.length - 1) * CIRCUIT_REST_SECONDS;
  return warmUpSeconds + circuitSeconds + betweenCircuits + coolDownSeconds;
}
