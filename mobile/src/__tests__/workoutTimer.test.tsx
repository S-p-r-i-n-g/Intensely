import React from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useWorkoutTimer } from '../hooks';
import { Workout } from '../types/api';
import { getFirstPosition, getIntervalSeconds, getNextPosition, getWorkoutSeconds } from '../utils/workoutTiming';

// Warm-up 10, then per circuit 2 sets of (2 x 30 work + 15 rest), 60 between circuits, cool-down 20
const workout = {
  setsPerCircuit: 2,
  intervalSeconds: 30,
  restSeconds: 15,
  warmUpSeconds: 10,
  coolDownSeconds: 20,
  circuits: [{ exercises: [{}, {}] }, { exercises: [{}, {}] }],
} as unknown as Workout;
const TOTAL_SECONDS = 10 + 150 + 60 + 150 + 20;

describe('the order of intervals', () => {
  it('takes as long as the estimate says', () => {
    let seconds = 0;
    for (let p: ReturnType<typeof getNextPosition> = getFirstPosition(workout); p; p = getNextPosition(workout, p)) {
      seconds += getIntervalSeconds(workout, p.interval);
    }
    expect(seconds).toBe(TOTAL_SECONDS);
    expect(
      getWorkoutSeconds({
        exercisesPerCircuit: [2, 2], sets: 2, workSeconds: 30, restSeconds: 15, warmUpSeconds: 10, coolDownSeconds: 20,
      })
    ).toBe(TOTAL_SECONDS);
  });
});

describe('the workout timer', () => {
  const START = new Date('2027-01-01T10:00:00Z').getTime();
  const onIntervalChange = jest.fn();
  const onFinish = jest.fn();

  beforeEach(() => {
    onIntervalChange.mockReset();
    onFinish.mockReset();
    jest.useFakeTimers({ now: START });
  });
  afterEach(() => jest.useRealTimers());

  const startTimer = (plan = workout) => {
    const { result } = renderHook(() => useWorkoutTimer({ onIntervalChange, onFinish }));
    act(() => result.current.start(plan));
    return result;
  };
  const run = (seconds: number) => act(() => { jest.advanceTimersByTime(seconds * 1000); });
  /** The clock moves on but no timer runs, as when the phone suspends the app. */
  const suspend = (seconds: number) => jest.setSystemTime(Date.now() + seconds * 1000);

  it('counts down and moves to the next interval', () => {
    const timer = startTimer();
    run(4);
    expect(timer.current.view).toMatchObject({ secondsRemaining: 6, elapsedSeconds: 4, position: { interval: 'warmUp' } });
    run(6);
    expect(timer.current.view).toMatchObject({ secondsRemaining: 30, elapsedSeconds: 10, position: { interval: 'work' } });
    expect(onIntervalChange).toHaveBeenCalledTimes(1);
  });

  it('catches up on everything it missed in the background', () => {
    const timer = startTimer();
    suspend(10 + 30 + 30 + 5); // 5 seconds into the first rest
    run(0.25);
    expect(timer.current.view).toMatchObject({
      secondsRemaining: 10,
      elapsedSeconds: 75,
      position: { circuit: 0, set: 0, exercise: 1, interval: 'rest' },
    });
    // One event, marked as late so that no old sound plays
    expect(onIntervalChange).toHaveBeenCalledTimes(1);
    expect(onIntervalChange.mock.calls[0][1]).toBeGreaterThanOrEqual(5000);
  });

  it('ends at the time the workout ended, not when the app came back', () => {
    startTimer();
    suspend(3600);
    run(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(
      expect.objectContaining({ completedAt: new Date(START + TOTAL_SECONDS * 1000), durationSeconds: TOTAL_SECONDS })
    );
  });

  it('stands still while paused, also in the background', () => {
    const timer = startTimer();
    run(4);
    act(() => timer.current.togglePause());
    suspend(600);
    run(5);
    expect(timer.current.view).toMatchObject({ secondsRemaining: 6, elapsedSeconds: 4, isPaused: true });
    act(() => timer.current.togglePause());
    run(2);
    expect(timer.current.view).toMatchObject({ secondsRemaining: 4, elapsedSeconds: 6, isPaused: false });
  });

  it('skips and goes back without reporting an automatic change', () => {
    const timer = startTimer();
    act(() => timer.current.skip());
    act(() => timer.current.skip());
    expect(timer.current.view).toMatchObject({ secondsRemaining: 30, position: { exercise: 1, interval: 'work' } });
    act(() => timer.current.previous());
    expect(timer.current.view).toMatchObject({ secondsRemaining: 30, position: { exercise: 0, interval: 'work' } });
    expect(onIntervalChange).not.toHaveBeenCalled();
  });

  it('does not get stuck on a rest of 0 seconds', () => {
    const timer = startTimer({ ...workout, warmUpSeconds: 0, restSeconds: 0 });
    run(60);
    expect(timer.current.view).toMatchObject({ position: { set: 1, exercise: 0, interval: 'work' } });
  });
});

describe('the error screen', () => {
  it('replaces a crashed app and can restart it', () => {
    let broken = true;
    const App = () => {
      if (broken) throw new Error('Crash');
      return <>Working app</>;
    };
    render(<ErrorBoundary><App /></ErrorBoundary>);
    expect(screen.getByText('Something went wrong')).toBeTruthy();

    broken = false;
    fireEvent.click(screen.getByText('Restart App'));
    expect(screen.getByText('Working app')).toBeTruthy();
  });
});
