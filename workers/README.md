# Cloudflare Worker Pipeline

This worker covers:

- UTC midnight daily puzzle generation and publication.
- Attempt validation endpoint with backend score recomputation.
- Global and friend leaderboard materialization.

## Local

1. Install Wrangler globally or in this folder.
2. Run `wrangler dev`.
3. Trigger cron locally with `wrangler dev --test-scheduled`.

## Deploy

Use Cloudflare dashboard secrets for Firebase service credentials and API keys.
