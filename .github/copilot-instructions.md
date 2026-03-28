# Project Guidelines

## Core Architecture & Strict Boundaries

This project follows strict one-way dependency boundaries (see `docs/adr/0001-architecture-boundaries.md`):

- `src/ui/**` → can import from `state`, `data`, `domain`.
- `src/state/**` → can import from `data`, `domain`.
- `src/data/**` → can import from `domain` only.
- `src/domain/**` → **MUST remain completely isolated**. No imports from React Native, Expo, Firebase, State, or UI. Keep domain logic deterministic and testable.

## Tech Stack

- **Frontend**: React Native, Expo 54, React 19.1
- **State**: Zustand 5.0
- **Backend/Data**: Firebase 12.11, Offline-first caching (async-storage)
- **Language**: TypeScript 5.9 (Strict mode)
- **Testing**: Vitest 4.1 (`tests/` directory mirrors `src/`)

## Code Conventions

- **Types**: Use separate type imports (`import type { X }`) to comply with `typescript-eslint`. Group types in `types.ts` files within domain boundaries.
- **Components**: Use `Readonly<Props>` in function signatures.
- **State Management**: Zustand stores should follow the `use[Name]Store` convention.
- **Data Layer**: Use the repository pattern. Firebase contracts define document IDs and collection names.
- **Error Handling**: Context metadata must be passed with errors (scope, stage, ids) using `reportError()`.
- **Domain Logic**: Implement as pure functions (e.g., validators, scoring).

## Product Constraints (V1)

_Do not implement features violating these without explicitly asking the user if a new ADR is needed:_

- Puzzle mode is KenKen only.
- Social features are limited to a Friends leaderboard.
- Anonymous-first authentication.
- Backend is the source of truth for score acceptance and leaderboard writes.
