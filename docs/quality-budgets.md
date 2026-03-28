# Quality Budgets

## Performance

- App startup p95 on mid-tier device: <= 3.0s.
- Grid interaction latency p95 (tap -> rendered value): <= 50ms.
- Leaderboard screen first paint from cache: <= 250ms.

## Reliability

- Sync failure rate over 24h: < 1% of submissions.
- Crash-free session rate: >= 99.5%.
- Duplicate attempt acceptance rate: 0%.

## Offline Guarantees

- In-progress puzzle state persisted at least every 30s.
- Pending submissions survive process restarts.
- Daily puzzle remains playable offline after first successful fetch.
