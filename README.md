# Summa

Expo + React Native puzzle app backed by Firebase.

## Stack

- Expo SDK 55 / React Native 0.83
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
- Useful commands: `npm run run:ios`, `npm run run:android`, `npm run eas:build:local:ios`, `npm run eas:build:local:android`, `npm run eas:build:preview`, `npm run eas:build:production`, `npm run eas:submit:production`.
- For a clean local iOS launch on a specific simulator, use `npm run run:ios:clean -- -d "iPhone 17"`.
- On this Expo CLI version, the destination flag is `-d` / `--device`, not `--simulator`.
- For a local EAS simulator package that does not require Apple signing credentials, use `npm run eas:build:local:ios:simulator`.
- The existing `eas:build:local:ios` script still targets signed device-style preview builds and may prompt for credentials.
- The Android scripts auto-detect `~/Library/Android/sdk` and prefer Java 21 when available, so `npm run run:android` works even if your shell does not already export Android SDK paths.
- If this project belongs to a team account, add the Expo `owner` field to `app.json` once you know the account slug.

## Google Sign-In Notes

- The app currently uses `@react-native-google-signin/google-signin` with the custom redirect scheme `summa://auth`.
- Expo recommends testing OAuth flows like this in a development build or standalone build instead of Expo Go.
- If Google sign-in fails in a native build, verify the Google and Firebase OAuth configuration matches the app scheme and runtime environment.
