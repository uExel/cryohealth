# HANDOFF — cryohealth — 2026-12-15
Session: frontend-outage-error-handling  Model: claude-sonnet-5-5  Branch: fix/alerts-error-state-and-types  Goal: make the dashboard fail clearly when CryoHealth-api is down, and get it checked and green  Task: PR #85

## State
`main` is at bb28483 and deployed (2026-12-01). PR #85 is open against it and not merged; a human merges and approves the deploy.

**The 2026-12-04 outage is over.** `api.cryohealth.io` returned 502 on every route from 2026-12-04 until 2026-12-15. Cause: CryoHealth-api #31 (30f602d) made `SMTP_HOST` and `SMTP_FROM` required in production, the server had neither, so the API container crash-looped at boot and Cloudflare answered 502. CryoHealth-api PR #51 (SMTP optional) was merged 2026-12-15 07:59 UTC and deployed. After that, `GET /health` returned 200 (`status: ok`, `database: up`, `email: disabled` because SMTP is still unset), and every API route this dashboard calls returned 200. In headless Edge the live dashboard, `/lakes`, a lake detail page, `/alerts` and `/data` all rendered with real data (one early dashboard render logged a single console error that did not recur on a second render; its cause was not identified). Nothing in this repo caused the outage.

Hazard data on the live site is about 30 days old ("Updated 30d ago · Old data": newest lake update 2026-09-27, newest alert 2026-11-15). Why was not investigated.

## What PR #85 contains
It has three commits. The first is an earlier copy of the handoff-check change already on `main` as bb28483, so it adds nothing new.
- `8080120` (earlier session): `ApiError` keeps the HTTP status, so a 404 reads "not found" and any other failure shows a retryable error; a shared `QueryError` component on the dashboard, lakes list, lake and glacier pages; React Query defaults (30 s stale time, never retry 4xx, retry other failures once); hamburger nav below `xl`; fonts loaded by `<link>`; a WebP logo; `VITE_CRYOHEALTH_API_URL` added to `.env.example`.
- `1ea44cc` (this session): the Alerts page showed a blank list when its fetch failed; it now shows `QueryError` with a retry button. `QueryError` no longer tells the user to check their connection when the server may be the problem. An unknown affected population prints "affected: —" instead of "~0 affected". The API client helpers are typed so `tsc --noEmit` passes (92 errors to 0), and `fetchChwProfiles` now passes `total` and `hasMore` through. `.prettierrc` gets `endOfLine: auto` so lint is usable on Windows checkouts. `CLAUDE.md` flags its stale architecture sections.
- This commit: refreshes this file.

## Done this session
- Reproduced and traced the outage across the three repos (git history, GitHub Actions run logs, a local reproduction of the API's boot-time config validation). Evidence is in CryoHealth-api PR #51 and its `docs/ai/HANDOFF.md`.
- Confirmed the dashboard's error states in headless Edge against a mock API and against the real outage: dashboard, lakes, lake detail and glacier pages show an error and retry; `/alerts` was the one page that did not, now fixed.
- Re-checked the live site after the API fix (see State).

## Not done / deferred
- **PR #85 is not merged**, so the live site still has the old Alerts page (blank on failure, "~0 affected").
- **Untested:** sign-in, the CHW workspace and the admin pages, which need real credentials. Response shapes from `/hot-lakes`, `/kpis` and the lake detail were only checked by reading the pages render real data, not by contract tests.
- **Alert emails are off in production** until `SMTP_HOST` and `SMTP_FROM` (and `SMTP_USER` with `SMTP_PASSWORD` if the relay needs auth) are set in the server `.env` and the API is restarted. The dashboard does not depend on email.
- **Stale hazard data** (about 30 days) is unexplained; the geo pipeline may have stopped feeding the API during the outage. Check CryoHealth-geo.
- `CLAUDE.md` still documents the old direct-to-Postgres architecture below its warning note. The real client is `src/lib/cryohealth-client.ts` and `src/lib/cryohealth-api.ts`; the old sections should be rewritten or deleted.
- `src/routeTree.gen.ts` shows as modified in a local checkout because the dev server regenerates it; it is not part of this PR.
- The handoff check's source template lives in uExel/cryo-harness (`bin/uexel-onboard`); it should get the same relaxed rule as bb28483.

## Next action
Merge PR #85 once it is green, approve the deploy, then reload `/alerts` and confirm an unknown affected population prints "affected: —". Then look at why the hazard data is 30 days old.

## Open questions for a human
- Is the 30-day-old hazard data expected? — blocking: no
- Should CI type-check (`bun x tsc --noEmit`)? It only runs lint and build today, which is why 92 type errors went unnoticed. — blocking: no

## Failed approaches (do not retry)
- `bun run lint` on a Windows checkout reported about 16,400 CRLF "Delete `␍`" errors before `.prettierrc` got `endOfLine: auto`. Use `--rule 'prettier/prettier: off'` to see real problems on older checkouts.
- Do not read the CORS errors in the browser console as a CORS bug when the API is down: Cloudflare's 502 page has no CORS headers, so the browser reports CORS instead of the 502.
- This file had double-encoded dashes (`â€”`) from an earlier write on Windows; it is rewritten here as plain UTF-8 with LF line endings. Write it with an editor that keeps UTF-8.

## Loops run
- none

## Files touched
docs/ai/HANDOFF.md in this commit. PR #85 overall: `.env.example`, `.prettierrc`, `CLAUDE.md`, `docs/ai/HANDOFF.md`, `src/assets/cryohealth-logo.webp`, `src/components/cryohealth/{QueryError,SiteHeader}.tsx`, `src/lib/{auth-client,cryohealth-api,cryohealth-client}.ts` and `cryohealth-api.test.ts`, `src/router.tsx`, and the `__root`, `index`, `dashboard`, `alerts`, `lakes.index`, `lakes.$lakeId`, `glaciers.$glacierId` and `admin.glaciers.$glacierId` routes.

## Verification status
tests: `bun test` 26 pass, 0 fail  tsc: `bun x tsc --noEmit` 0 errors  lint: `bun run lint` 0 errors, 14 warnings  build: `bun run build` succeeds, CI build green  review: none  qa: error states checked in headless Edge against a mock API and the real outage; live site re-checked after the API fix, see State

## Resume with
/uexel:orient   (then: gh pr view 85 --repo uExel/cryohealth)
