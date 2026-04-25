# Current Product Snapshot

This note captures the current simplified shape of Summa so future work starts from the same baseline.

## Product Scope

Summa is currently a single-player math sudoku app with a focused loop:

1. Sign in with Google, email/password, or continue as a guest.
2. Pick a username if the account is permanent and still missing one.
3. Start a daily board or a custom board from Home.
4. Play the board, score the run, and review the receipt.
5. Adjust settings or check account progress from lightweight support screens.

## Screen Inventory

- `LoginScreen`: Google, email, and guest entry
- `AccountSetupScreen`: username reservation and first-run account setup
- `HomeScreen`: daily/custom start flow, resume flow, account, and settings access
- `GameScreen`: active board play
- `GameSettingsScreen`: in-game settings
- `PostGameScreen`: run receipt and momentum summary
- `GlobalSettingsScreen`: theme, haptics, animations, gameplay defaults, and developer sync diagnostics
- `AccountScreen`: compact personal record and sign-out

## State and Sync Model

- App settings, puzzle state, and user stats hydrate locally during bootstrap.
- Signed-in users reconcile settings and stats with Firestore after bootstrap completes.
- Pending attempts and score writes sync in the background.
- User stats prefer the most recently completed authoritative result, then optimistic local results are folded back in.
- Attempts and scores use deterministic document IDs in the form `userId__puzzleId`.

## Intentionally Out of Scope

- No friends graph
- No leaderboard screen
- No account-screen recent boards feed

That narrower scope is deliberate. The app currently emphasizes the solo puzzle loop, settings, and score feedback rather than social features.
