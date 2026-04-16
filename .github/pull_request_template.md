## Summary

Describe what changed and why.

## Quality Checklist

- [ ] I ran `npm run verify` locally and it passed.
- [ ] I added or updated tests for behavior changes.
- [ ] I kept layer boundaries intact (`ui -> state/data/domain`, `state -> data/domain`, `data -> domain`).
- [ ] I avoided unsafe type escapes (`any`, undocumented `@ts-ignore`, broad lint disables).
- [ ] I included error context metadata where relevant (`scope`, `stage`, ids).

## Risk Review

- [ ] This PR changes score calculation, sync behavior, auth, or leaderboard logic.
- [ ] This PR changes CI/workflows, build, or release settings.
- [ ] This PR changes Firebase contracts/rules/indexes.

If any box above is checked, explain rollout, monitoring, and rollback steps here.
