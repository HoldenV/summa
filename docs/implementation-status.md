# Implementation Status

## Implemented in this repository

- Domain-first architecture with KenKen validation and scoring modules.
- State split by concern: puzzle session, user auth, friend graph, leaderboard.
- Offline-first features: puzzle/session cache and pending-attempt queue persistence.
- Idempotent attempt queueing and exponential backoff sync service.
- Social UX scaffolding: friend acceptance, friends/global leaderboard views.
- Score receipt UI with explicit sync status messaging.
- Firestore contracts, rules, indexes, and emulator config files.
- Cloudflare Worker skeleton for cron generation and attempt validation endpoint.
- CI pipeline for typecheck, lint, and tests.
- Domain + data contract tests and sync service behavior tests.

## Best-effort placeholders requiring real infrastructure

- Firebase credentials and project wiring in environment variables.
- Worker deployment, secrets, and Firestore write integration.
- Real leaderboard reads/writes and friendship persistence from backend.
- Firestore emulator integration tests that execute rules at runtime.
- Production observability backend (Sentry/Datadog/etc.) beyond console reporting.
