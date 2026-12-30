# Intensely

A mobile fitness app for High-Intensity Circuit Training (HICT). Build custom workouts, browse a full exercise library, and execute timed interval sessions with guided exercise progression.

Runs on iOS, Android, and web.

## Features

### Home Screen

- **Start Workout** — Pick one of your saved workouts and begin a session.
- **New Workout** — Open the workout builder. If you leave a workout half built, it restores your draft until you close the app.
- **Exercise Library** — Browse, search, and filter exercises.

The side menu also links to Home, New Workout, My Workouts, Exercise Library, and Profile.

### Workout Builder

Create workouts with full control over structure and timing:

- 1-10 circuits with 1-5 sets per circuit
- Work intervals: 15, 20, 30, or 45 seconds
- Rest intervals: 30, 60, 90, or 120 seconds
- Optional warm up and cool down (2, 5, or 10 minutes each), counted in the builder's estimated duration
- Sync exercises across all circuits, or customize each circuit with different exercises
- Pick exercises from the library with search, quick filters, and favorites
- Live duration and difficulty estimates
- Name your workout on save, then start it right away or keep it for later

### Live Workout Execution

Full-screen guided workout experience:

- Large countdown timer with color-coded intervals (work, rest, circuit rest)
- Overall progress bar showing workout completion
- Current circuit, set, and exercise indicators
- Exercise name, instructions, and target muscle groups
- Pause, resume, skip, previous, and quit controls
- Elapsed time tracking
- Summary with duration and estimated calories on completion (needs the backend API, see [Configuration](#configuration))

### Exercise Library

- Search by name, category, or muscle
- Quick filters: Bodyweight Only, Apartment Friendly, Verified Only, and Favorites
- Detailed filters for body region, difficulty, target muscles, equipment, workout goals, movement pattern, and more
- Exercise details with an animated demonstration, step-by-step instructions, tips, common mistakes, and target muscles
- Video tutorial links where available
- Favorite exercises for quick access
- Create your own exercises, and edit or delete them later

### My Workouts

- View all your saved workouts in one place
- See circuits, sets, work and rest intervals, estimated duration, calories, and difficulty at a glance
- Preview, start, edit, or delete a workout
- Pull-to-refresh

### Account & Profile

- Email/password sign up, login, and password reset
- Persistent login sessions
- Edit your first and last name
- Workout preferences that set the builder's defaults for circuits, sets, intervals, warm up, and cool down
- Light and dark themes that follow your device setting
- Sign out with confirmation

## Project Structure

- `mobile/` — The Expo app for iOS, Android, and web. All app code lives in `mobile/src/`.
- `backend/` — Express and Prisma API
- `animation-pipeline/` — Scripts that generate the exercise animations
- `docs/` — Guides and design documentation

## Getting Started

### Prerequisites

- Node.js 20.19.4+
- npm
- Xcode (Mac) for iOS, Android Studio for Android, or a web browser

### Installation

```bash
cd mobile

# Install dependencies
npm install

# Start the development server
npm start

# Or run directly on a platform
npm run ios      # builds and runs the native app
npm run android  # builds and runs the native app
npm run web
```

### Configuration

Create a `.env` file in the `mobile/` directory:

```env
EXPO_PUBLIC_SUPABASE_URL=your-supabase-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
EXPO_PUBLIC_CDN_BASE_URL=your-animation-cdn-url   # optional, for exercise animations
```

The app reads and writes exercises, workouts, favorites, and profiles directly in Supabase. Workout session tracking uses the API in `backend/`. Set its URL in `mobile/src/config/env.ts`, where the production URL is still a placeholder.

## Tech Stack

- **React Native** with **Expo**
- **TypeScript**
- **React Navigation** (drawer + stack navigators)
- **Supabase** (authentication and data)
- **Axios** (backend API client)
- **Zustand** (state management)
- **AsyncStorage** (session persistence on iOS and Android)

## Building for Production

```bash
cd mobile

# Build for web (outputs to dist/)
npm run build

# Build for iOS
eas build --platform ios

# Build for Android
eas build --platform android
```

## License

All rights reserved.
