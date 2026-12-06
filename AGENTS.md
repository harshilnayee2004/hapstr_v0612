# AGENTS.md

## Cursor Cloud specific instructions

This repo is a **frontend-only** Base44 (HapSTR) React app built with Vite. There is **no local backend, database, or Docker stack** — auth, entities, serverless functions, and AI agents all run on the external Base44 cloud. The only locally runnable service is the Vite dev server.

### Services

| Task | Command | Notes |
|------|---------|-------|
| Dev server | `npm run dev` | Vite on port **5173** (`logLevel: 'error'`, so it prints no "Local:" URL — it's still up). |
| Lint | `npm run lint` | eslint. **The repo currently has ~24 pre-existing `unused-imports` errors on `main`** — a non-zero exit here is expected and NOT caused by your changes. Compare against baseline before assuming you broke something. |
| Typecheck | `npm run typecheck` | `tsc -p ./jsconfig.json`. |
| Build | `npm run build` | Vite production build. |
| Preview | `npm run preview` | Serves the build on port 4173. |

### Environment variables

- The app reads `VITE_BASE44_APP_ID` and `VITE_BASE44_APP_BASE_URL` (see `src/lib/app-params.js`). These belong in a git-ignored `.env.local` at the repo root.
- The app id is committed in `base44/.app.jsonc` (`6a1d108cdafa3260a424898e`). A working `.env.local` looks like:
 ```
 VITE_BASE44_APP_ID=6a1d108cdafa3260a424898e
 VITE_BASE44_APP_BASE_URL=https://hapstr-a424898e.base44.app
 ```
- Use the **app subdomain** (`*.base44.app`), not `https://app.base44.com`. Vite proxies `/api` to that URL; the platform domain returns **403** on backend functions (`createAlbum`, `recordTraffic`, etc.).
- After changing `VITE_BASE44_APP_BASE_URL`, restart Vite and clear `localStorage.base44_app_base_url` (or hard-refresh) so the client does not keep the old host.
- Missing env vars do **not** crash the app; they only affect calls to the real Base44 backend.

### Testing without backend access

The `/demo/*` routes require **no auth and no backend** — `/demo/buyers` renders the Buyer Intelligence dashboard entirely from hardcoded mock data (`src/pages/DemoBuyerIntelligence.jsx`). Use these routes plus the public landing page (`/`) to exercise real UI/functionality end to end. Authenticated flows under `/app/*`, `/seller/*`, and `/my-properties/*` need a live Base44 project URL and a registered account, which are not available in this environment.

### Base44 CLI (optional)

`npx base44 whoami` / `base44 exec` need an interactive device login (`base44 login` → https://app.base44.com/login/device`). That auth lives in `~/.base44` and is **not** required for `/demo/*` or Vite. Skip it unless the task needs live entity/function calls.

### Cesium 3D maps (do not regress)

When loading Google photorealistic 3D tiles, **keep the terrain globe visible** (`hideGlobe: false` / never `viewer.scene.globe.show = false`). Hiding the globe exposes tile-seam grid lines whenever building fade / tile transparency is on. Use `resolveMapPinCartesian` for picks instead of hiding the globe. Details: `.cursor/rules/cesium-globe-tile-seams.mdc`.

### Referral Platform (separate product)

`referral-platform/` is a **different Base44 app** with its own backend. Do not point it at HapSTR.

| | HapSTR (repo root) | Referral Platform (`referral-platform/`) |
|---|---|---|
| App ID | `6a1d108cdafa3260a424898e` | `6a9a683d4e06985e077dd796` |
| Dev port | 5173 | 5174 |
| Site | HapSTR production | https://referral-platform-077dd796.base44.app |

Always `cd referral-platform` before `npx base44 deploy` / `entities push`. The client refuses HapSTR’s app id (`src/lib/appIdentity.js`).

### Campaign / UTM link tagging

Share and QR links should include UTMs so admin traffic is not almost-all "Direct Link". Use `buildTaggedUrl` from `src/lib/trafficSource.js`:

- Investor deck: `?utm_source=investor_deck&utm_medium=pdf`
- LinkedIn: `?utm_source=linkedin&utm_medium=social`
- Email: `?utm_source=email&utm_medium=email&utm_campaign=...`
- QR: `?utm_source=qr` (also used by `openHouseQrUrl`)

