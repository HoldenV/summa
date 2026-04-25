# Summa

Summa is an Expo + React Native puzzle app with Firebase-backed auth, local-first persistence, and score-driven puzzle play.

## Quick Start

1. Install dependencies: `npm install`
2. Configure environment: `cp .env.example .env` (Add your Firebase & Google Client IDs)
3. Start the dev client: `npm run start`

## Core Stack

- **Framework**: Expo SDK 55, React Native 0.83, React 19
- **State**: Zustand 5
- **Backend**: Firebase 12.11 (Auth + Firestore)
- **Testing**: Vitest 4

## Development Commands

- `npm run start`: Start Expo dev client
- `npm run ios` / `npm run android`: Run native builds
- `npm run verify`: Run typecheck, lint, format check, and tests

## Architecture

- **`src/app`**: App shell, routing
- **`src/ui`**: Screens, components, theme
- **`src/state`**: Zustand stores
- **`src/data`**: Cache, Firebase access
- **`src/domain`**: Pure business logic (puzzles, scoring)

_Note: The `domain` layer must remain isolated and side-effect free._
