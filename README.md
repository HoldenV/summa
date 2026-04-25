# Summa

Summa is an Expo + React Native puzzle app with Firebase-backed auth, local-first persistence, and score-driven puzzle play.

For a quick snapshot of the current simplified product surface, see [docs/current-product.md](/Users/holdenvail/repos/summa/docs/current-product.md).

## Stack

- Expo SDK 55 (`expo@55.0.9`)
- React Native 0.83 (`react-native@0.83.4`)
- React 19 (`react@19.2.4`)
- Firebase 12.11 (Auth + Firestore)
- Zustand 5 for client state
- Vitest 4 for tests
- EAS for cloud and local build flows

## Architecture

This repository enforces one-way boundaries:

- `src/ui/**` can import from `state`, `data`, `domain`
- `src/state/**` can import from `data`, `domain`
- `src/data/**` can import from `domain`
- `src/domain/**` must remain isolated and deterministic

The lint config codifies these boundaries with restricted-import rules.

### Runtime Flow

1. `index.ts` registers the app entry.
2. `App.tsx` re-exports `src/app/SummaApp.tsx`.
3. `useAppBootstrap` hydrates settings, user, puzzle state, and stats.
4. `AppRouteScreen` drives animated route transitions between all screens.

## Current Product Surface

The app is intentionally narrower than earlier versions. The active screen set is:

- `Login`: Google, email/password, or guest entry
- `Account Setup`: one-time username selection for signed-in users
- `Home`: start daily or custom boards, resume an in-progress game, open settings, open account
- `Game`: puzzle board play with scoring-aware completion
- `Game Settings`: in-session rules and assistance preferences
- `Receipt`: post-game score breakdown and momentum summary
- `Settings`: theme, haptics, animations, gameplay defaults, and developer sync diagnostics
- `Account`: compact personal record plus sign-out

Social surfaces are intentionally out of scope right now. The current app shell does not include friends or leaderboard routes.

## Repository Layout

- `src/app`: app shell, bootstrap, routing, route types
- `src/ui`: screens, reusable components, theme, and feedback primitives
- `src/state`: Zustand stores for user, puzzle, settings, and stats
- `src/data`: cache, Firebase access, repositories, sync services, observability
- `src/domain`: pure puzzle/scoring/account logic and shared domain types
- `docs`: living product notes and future ideas
- `config/tooling`: static tooling config (`knip`)
- `config/quality`: quality scan config (SonarQube)
- `firebase`: Firestore rules and indexes
- `tests`: domain, data, and Firebase contract tests
- `tests/support`: ad-hoc test/debug bootstrap helpers

## Local Setup

1. Use Node in the supported range from `package.json` engines (`>=20.19.4 <21`).
1. Install dependencies with `npm install`.
1. Create local env with `cp .env.example .env`.
1. Fill required env vars in `.env` (Firebase + Google web client ID).
1. Start the dev client with `npm run start`.

## Command Reference

### Development

- `npm run start`: Expo dev client start
- `npm run start:clear`: clear Metro cache and start
- `npm run ios`: run iOS native build (`expo run:ios --device`)
- `npm run ios:clean`: run iOS with no build cache
- `npm run android`: run Android native build

### Quality

- `npm run typecheck`: TypeScript strict type check
- `npm run lint`: ESLint with zero warnings
- `npm run lint:fix`: auto-fix lint issues
- `npm run format`: Prettier write
- `npm run format:check`: Prettier check
- `npm run test`: run Vitest test suite
- `npm run test:watch`: Vitest watch mode
- `npm run knip`: unused dependency and export analysis
- `npm run verify`: parallel run of typecheck + lint + format check + test + knip
- `npm run verify:full`: verify + deprecated dep and audit checks

### Maintenance

- `npm run deps:deprecated`: check deprecated direct dependencies
- `npm run deps:outdated`: list outdated dependencies
- `npm run audit`: npm security audit (moderate+)
- `npm run clean:build`: remove install/build artifacts and reinstall cleanly

### SonarQube

- `npm run sonar:scan`: run scanner with `config/quality/sonar-project.properties`
- `npm run sonar`: run scan and open dashboard URL

### EAS

- `npm run eas:build:preview`
- `npm run eas:build:production`
- `npm run eas:build:local:android`
- `npm run eas:build:local:ios`
- `npm run eas:build:local:ios:simulator`
- `npm run eas:submit:production`

## Data and Sync Notes

- Puzzle generation is deterministic per date/seed and aims for unique, logically solvable puzzles.
- Attempts and scores are stored with deterministic IDs (`userId__puzzleId`).
- App settings are local-first, tracked with change/sync timestamps, and pushed to cloud only for signed-in users.
- User stats hydrate from cache first, then reconcile against cloud state using the latest completed run as the authority.
- Attempt sync uses exponential backoff (`750ms * 2^retry`, capped by retry index).
- Backend acceptance rejects suspiciously fast solves (`< 5s`) before persistence.

## Firebase and Auth

- Firebase project alias is configured in `.firebaserc`.
- Auth providers supported: anonymous (guest), email/password, and Google Sign-In.
- Google Sign-In requires native/dev build testing (not Expo Go for full parity).

## Testing

- Tests run in `node` environment via Vitest.
- Current suite includes 10 test files across `tests/domain`, `tests/data`, and `tests/firebase`.
- Coverage is currently strongest in domain and data logic.

## Notes for Contributors

- Keep domain logic pure and side-effect free.
- Use `import type` for TypeScript type imports.
- Include structured context when reporting errors via `reportError()`.
- Preserve architecture boundaries when adding features.
