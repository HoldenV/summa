# ADR 0001: Architecture Boundaries

## Status

Accepted

## Context

The app needs to stay clean and fast while adding Firebase and worker-backed features.

## Decision

Use strict one-way boundaries:

- `src/ui/**` may import from `src/state/**`, `src/data/**`, `src/domain/**`.
- `src/state/**` may import from `src/data/**`, `src/domain/**`.
- `src/data/**` may import from `src/domain/**` only.
- `src/domain/**` may not import from React Native, Firebase, or app-specific state/UI modules.

## Consequences

- Domain logic remains deterministic and testable.
- Data adapters are replaceable and mockable.
- UI remains thin and easier to iterate on.
