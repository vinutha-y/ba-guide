# Vinutha's BA Guide

A personal study guide for becoming a Business Analyst: 25 modules across 7 phases,
ECBA exam preparation, a progress track sheet and a study timer. Every learning
resource linked in the guide is free.

The site is a single self-contained `public/index.html`, assembled from the files in
`source/` by a build script. Edit the sources, never the built page.

## Build

```
python -X utf8 source/build.py deploy
```

Writes `public/index.html`. The `-X utf8` flag is required on Windows, or the page is
written in cp1252 and non-ASCII content is mangled.

Modes: `deploy` (adds PWA tags, sync and the service worker), `local` (loads three.js
from `vendor/` instead of the CDN), `artifact` (single file, no sync).

## Run locally

```
npm run dev        # node dev-server.js  — serves public/ on http://localhost:3005
npm test           # node --test test/*.test.mjs
```

`dev-server.js` runs the real `api/progress.js` against an in-memory fake Upstash, so
sync can be exercised offline. It prints nothing on start.

## Deploy

Deploys to Vercel from this repository. `api/progress.js` is a serverless function and
needs three environment variables set in the Vercel project:

| Variable | Purpose |
|---|---|
| `SYNC_KEY` | The passphrase. It is also the bearer token the API checks, so treat it as a secret. |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint (or `KV_REST_API_URL`). |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token (or `KV_REST_API_TOKEN`). |

Without `SYNC_KEY` the API returns 503 and the site still works, storing progress in
`localStorage` on each device.

## Layout

| Path | What it holds |
|---|---|
| `source/` | Page sources: `style.css`, `body.html`, `app.js`, `hero.js`, `track/*` |
| `source/data/` | Module and resource JSON that the build inlines |
| `research/` | Research notes, the content plan and the brand/design decisions |
| `api/` | The Vercel serverless function for cross-device sync |
| `images/` | Roadmap reference images |
| `tools/` | Transcript fetcher used while researching |
