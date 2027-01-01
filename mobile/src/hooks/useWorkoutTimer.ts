import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Workout } from '../types/api';
import {
  getFirstPosition,
  getIntervalSeconds,
  getNextPosition,
  getPreviousPosition,
  WorkoutPosition,
} from '../utils/workoutTiming';

const TICK_MS = 250;

/** What the screen shows */
interface TimerView {
  position: WorkoutPosition;
  secondsRemaining: number;
  elapsedSeconds: number;
  isPaused: boolean;
}

interface Clock {
  workout: Workout;
  position: WorkoutPosition;
  /** When the current interval ends */
  endsAt: number;
  /** When the workout started, moved later by the length of every pause */
  startedAt: number;
  pausedAt: number | null;
}

interface WorkoutTimerEvents {
  /**
   * The timer itself moved to another interval (not Skip or Previous).
   * lateMs is how long ago that was due: large after the app was in the background.
   */
  onIntervalChange: (position: WorkoutPosition, lateMs: number) => void;
  /** The last interval ended, by itself or with Skip (lateMs is then 0). */
  onFinish: (result: { completedAt: Date; durationSeconds: number; lateMs: number }) => void;
}

/**
 * Runs a workout's intervals.
 *
 * Phones and browsers stop or slow down JavaScript timers while the app is not
 * in front, so this never counts ticks. It remembers when each interval ends and
 * compares that with the clock, which also catches up on every interval that
 * ended in the meantime.
 */
export function useWorkoutTimer(events: WorkoutTimerEvents) {
  const clockRef = useRef<Clock | null>(null);
  const [view, setView] = useState<TimerView | null>(null);
  const [isTicking, setIsTicking] = useState(false);

  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  });

  const show = useCallback((clock: Clock, now: number) => {
    const next: TimerView = {
      position: clock.position,
      secondsRemaining: Math.max(0, Math.ceil((clock.endsAt - now) / 1000)),
      elapsedSeconds: Math.max(0, Math.floor((now - clock.startedAt) / 1000)),
      isPaused: clock.pausedAt !== null,
    };
    setView((shown) =>
      shown &&
      shown.position === next.position &&
      shown.secondsRemaining === next.secondsRemaining &&
      shown.elapsedSeconds === next.elapsedSeconds &&
      shown.isPaused === next.isPaused
        ? shown
        : next
    );
  }, []);

  /** Ends the timer. What it last showed stays on the screen. */
  const stop = useCallback(() => {
    clockRef.current = null;
    setIsTicking(false);
  }, []);

  const finish = useCallback(
    (clock: Clock, finishedAt: number, lateMs: number) => {
      stop();
      eventsRef.current.onFinish({
        // Skipping the last interval while paused ends the workout now, not when it was paused
        completedAt: new Date(clock.pausedAt === null ? finishedAt : Date.now()),
        durationSeconds: Math.max(0, Math.floor((finishedAt - clock.startedAt) / 1000)),
        lateMs,
      });
    },
    [stop]
  );

  const tick = useCallback(() => {
    const clock = clockRef.current;
    if (!clock || clock.pausedAt !== null) return;

    const now = Date.now();
    let lateMs: number | null = null;
    while (now >= clock.endsAt) {
      lateMs = now - clock.endsAt;
      const next = getNextPosition(clock.workout, clock.position);
      if (!next) {
        show(clock, clock.endsAt);
        finish(clock, clock.endsAt, lateMs);
        return;
      }
      clock.position = next;
      clock.endsAt += getIntervalSeconds(clock.workout, next.interval) * 1000;
    }

    show(clock, now);
    if (lateMs !== null) eventsRef.current.onIntervalChange(clock.position, lateMs);
  }, [finish, show]);

  useEffect(() => {
    if (!isTicking) return;
    const timer = setInterval(tick, TICK_MS);
    // Catch up at once when the app comes back, instead of at the next tick
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [isTicking, tick]);

  const start = useCallback(
    (workout: Workout) => {
      const now = Date.now();
      const position = getFirstPosition(workout);
      const clock: Clock = {
        workout,
        position,
        endsAt: now + getIntervalSeconds(workout, position.interval) * 1000,
        startedAt: now,
        pausedAt: null,
      };
      clockRef.current = clock;
      show(clock, now);
      setIsTicking(true);
    },
    [show]
  );

  /** Starts another interval from the top, and stays paused if the timer is paused. */
  const jumpTo = useCallback(
    (clock: Clock, position: WorkoutPosition) => {
      const now = clock.pausedAt ?? Date.now();
      clock.position = position;
      clock.endsAt = now + getIntervalSeconds(clock.workout, position.interval) * 1000;
      show(clock, now);
    },
    [show]
  );

  const skip = useCallback(() => {
    const clock = clockRef.current;
    if (!clock) return;
    const next = getNextPosition(clock.workout, clock.position);
    if (next) jumpTo(clock, next);
    else finish(clock, clock.pausedAt ?? Date.now(), 0);
  }, [finish, jumpTo]);

  const previous = useCallback(() => {
    const clock = clockRef.current;
    const position = clock && getPreviousPosition(clock.workout, clock.position);
    if (clock && position) jumpTo(clock, position);
  }, [jumpTo]);

  const togglePause = useCallback(() => {
    tick(); // may end the workout, if its last interval is already over
    const clock = clockRef.current;
    if (!clock) return;

    const now = Date.now();
    if (clock.pausedAt === null) {
      clock.pausedAt = now;
    } else {
      const pausedMs = now - clock.pausedAt;
      clock.endsAt += pausedMs;
      clock.startedAt += pausedMs;
      clock.pausedAt = null;
    }
    show(clock, now);
  }, [show, tick]);

  return { view, start, stop, skip, previous, togglePause };
}
