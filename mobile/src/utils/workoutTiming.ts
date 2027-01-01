/**
 * The order in which a workout's intervals run, and how long they take. This is
 * the one place that knows it, so every estimate matches the timer.
 *
 * Order: warm-up, then each set of each circuit (all exercises back to back,
 * then one rest), a circuit rest between circuits, then the cool-down.
 */

import type { Workout } from '../types/api';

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

export type IntervalType = 'warmUp' | 'work' | 'rest' | 'circuitRest' | 'coolDown';

/** One interval of a workout. The indexes start at 0. */
export interface WorkoutPosition {
  circuit: number;
  set: number;
  exercise: number;
  interval: IntervalType;
}

function exerciseCount(workout: Workout, circuit: number): number {
  return workout.circuits?.[circuit]?.exercises.length ?? 0;
}

export function getFirstPosition(workout: Workout): WorkoutPosition {
  return { circuit: 0, set: 0, exercise: 0, interval: workout.warmUpSeconds > 0 ? 'warmUp' : 'work' };
}

/** The interval after this one, or null when the workout is over. */
export function getNextPosition(workout: Workout, position: WorkoutPosition): WorkoutPosition | null {
  const { circuit, set, exercise, interval } = position;

  switch (interval) {
    case 'warmUp':
    case 'circuitRest':
      return { ...position, interval: 'work' };
    case 'work':
      return exercise < exerciseCount(workout, circuit) - 1
        ? { ...position, exercise: exercise + 1 }
        : { ...position, interval: 'rest' };
    case 'rest':
      if (set < workout.setsPerCircuit - 1) {
        return { circuit, set: set + 1, exercise: 0, interval: 'work' };
      }
      if (circuit < (workout.circuits?.length ?? 0) - 1) {
        return { circuit: circuit + 1, set: 0, exercise: 0, interval: 'circuitRest' };
      }
      return workout.coolDownSeconds > 0 ? { ...position, interval: 'coolDown' } : null;
    case 'coolDown':
      return null;
  }
}

/** The next work interval after this one, or null when there is none left. */
export function getNextWork(workout: Workout, position: WorkoutPosition): WorkoutPosition | null {
  let next = getNextPosition(workout, position);
  while (next && next.interval !== 'work') next = getNextPosition(workout, next);
  return next;
}

/** The start of the exercise before this one, or null at the first exercise. */
export function getPreviousPosition(workout: Workout, position: WorkoutPosition): WorkoutPosition | null {
  const { circuit, set, exercise } = position;

  if (exercise > 0) {
    return { circuit, set, exercise: exercise - 1, interval: 'work' };
  }
  if (set > 0) {
    return { circuit, set: set - 1, exercise: exerciseCount(workout, circuit) - 1, interval: 'work' };
  }
  if (circuit > 0) {
    return {
      circuit: circuit - 1,
      set: workout.setsPerCircuit - 1,
      exercise: exerciseCount(workout, circuit - 1) - 1,
      interval: 'work',
    };
  }
  return null;
}

export function getIntervalSeconds(workout: Workout, interval: IntervalType): number {
  switch (interval) {
    case 'warmUp':
      return workout.warmUpSeconds;
    case 'work':
      return workout.intervalSeconds;
    case 'rest':
      return workout.restSeconds;
    case 'circuitRest':
      return CIRCUIT_REST_SECONDS;
    case 'coolDown':
      return workout.coolDownSeconds;
  }
}
