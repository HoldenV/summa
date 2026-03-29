# Summa

Expo + React Native puzzle app backed by Firebase.

## Stack

- Expo SDK 54 / React Native 0.81
- Firebase Auth + Firestore
- Zustand for app state
- Vitest for unit tests
- EAS for builds and store-ready binaries

## Project Layout

- `src/app`: app shell, bootstrap flow, route state
- `src/domain`: puzzle rules, scoring, domain types
- `src/data`: Firebase access, cache, sync, repository code
- `src/state`: Zustand stores
- `src/ui`: screens, reusable components, theme, feedback
- `firebase`: Firestore rules and indexes
- `tests`: domain and data-layer coverage

## Local Setup

1. Copy `.env.example` to `.env`.
2. Fill in the Expo public Firebase values.
3. Install dependencies with `npm install`.
4. Start the app with `npm run start`.

## Quality Checks

- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run verify`

## Firebase Notes

- The repo is configured for Firebase project alias `summa-d6c9f` via `.firebaserc`.
- Auth supports guest, email/password, and Google sign-in.
- Firestore stores users, friendships, scores, and synced attempts.

## EAS

- Build profiles live in `eas.json`.
- Use `preview` for internal builds and `production` for release builds.
- This repo is linked to EAS project `dddbd8f9-2faf-464c-9356-0c1054cd3375`.
- Run `eas login` locally, or provide `EXPO_TOKEN` in CI, before using EAS commands.
- Useful commands: `npm run eas:build:preview`, `npm run eas:build:production`, `npm run eas:submit:production`.
- If this project belongs to a team account, add the Expo `owner` field to `app.json` once you know the account slug.
