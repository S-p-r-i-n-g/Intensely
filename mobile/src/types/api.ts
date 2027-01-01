/**
 * API Type Definitions
 * Matches backend schema and API responses
 */

// User Types
export interface User {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  /** Where the profile photo is stored */
  avatarPath?: string | null;
  /** A temporary link that shows it. Missing if the link could not be made */
  avatarUrl?: string | null;
  fitnessLevel: string;
  createdAt: string;
  preferences?: UserPreference | null;
}

export interface UserPreference {
  defaultCircuits: number;
  defaultSets: number;
  defaultIntervalSeconds: number;
  defaultRestSeconds: number;
  defaultWarmUpSeconds: number;
  defaultCoolDownSeconds: number;
}

// Exercise Types
export interface Exercise {
  id: string;
  name: string;
  slug: string;
  familyId?: string;
  createdBy?: string;
  primaryCategory: string;
  difficulty: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
  hictSuitable: boolean;
  smallSpace: boolean;
  quiet: boolean;
  cardioIntensive: boolean;
  strengthFocus: boolean;
  mobilityFocus: boolean;
  minimalTransition: boolean;
  beginnerFriendly: boolean;
  isVerified: boolean;
  movementPattern?: string;
  mechanic?: string;
  description?: string;
  instructions: string[];
  tips: string[];
  commonMistakes: string[];
  thumbnailUrl?: string;
  gifUrl?: string;
  videoUrl?: string;
  defaultReps?: number;
  defaultDurationSeconds?: number;
  caloriesPerMinute?: number;
}

// Workout Types
export interface Workout {
  id: string;
  name: string;
  createdBy?: string;
  isPublic: boolean;
  isTemplate: boolean;
  totalCircuits: number;
  exercisesPerCircuit: number;
  intervalSeconds: number;
  restSeconds: number;
  setsPerCircuit: number;
  warmUpSeconds: number;
  coolDownSeconds: number;
  estimatedDurationMinutes?: number;
  estimatedCalories?: number;
  difficultyLevel?: string;
  equipmentRequired: string[];
  averageRating?: number;
  timesCompleted: number;
  circuits?: Circuit[];
}

export interface Circuit {
  id: string;
  workoutId: string;
  circuitOrder: number;
  intervalSeconds?: number;
  restSeconds?: number;
  sets?: number;
  exercises: CircuitExercise[];
}

export interface CircuitExercise {
  id: string;
  circuitId: string;
  exerciseId: string;
  exerciseOrder: number;
  reps?: number;
  durationSeconds?: number;
  exercise: Exercise;
}

// Workout History Types
export interface CompletedWorkout {
  id: string;
  workout: Workout;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  circuitsCompleted: number;
  totalExercisesCompleted: number;
}

// A finished workout as the history screen shows it
export interface WorkoutHistoryItem {
  id: string;
  /** Missing when the workout is gone for good */
  workoutId?: string;
  name: string;
  completedAt: string;
  durationSeconds?: number;
  caloriesBurned?: number;
}

// API Response Types
export interface ApiResponse<T> {
  success?: boolean;
  data: T;
  status?: number;
  message?: string;
}
