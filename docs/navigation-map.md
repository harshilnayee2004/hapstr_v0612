# HapSTR navigation map (realtor `/app/*` and buyer `/my-properties/*`)

Local-only work on branch `local/hep-nav` (from `origin/main` a52b5496), 5 Dec 2026 (IST). Nothing is committed.
Admin (`/admin`), Zillow import and the MLS feature are untouched.

## 1. Before

```mermaid
flowchart LR
  subgraph Realtor["Realtor shell (AppLayout)"]
    RH["/app Home"] --> RL["/app/listings"]
    RL -->|"?upload=1"| AH1["Add home · step 1 Your card"] --> AH2["step 2 Home details"] --> AH3["step 3 3D model"] --> PUB["Listing published (QR / share)"]
    PUB -.->|"'Dashboard' = &lt;a href=/app target=_blank&gt;<br/>opens a 2nd copy of the app"| RH2(("new tab /app"))
    RH --> ROH["/app/open-houses"] --> ROD["/app/open-houses/:id<br/>(no back)"]
    RH --> RB["/app/buyer-intelligence"]
    RH --> RM["/app/messages"]
    RR["/app/analytics Reports<br/>(desktop rail only)"]
    RS["/app/settings<br/>(desktop profile menu only, listed twice)"]
    RLH["/app/listing-history<br/>(orphan)"] --> RPD["/app/property/:id (no back)"]
    ORPH["/app/search · /app/marketing · /app/map · /app/showcase<br/>(orphans: no link in the app)"]
    LOGO["Rail logo"] -.->|"leaves the workspace"| LAND["/buyer-open-house"]
  end
  subgraph Buyer["Buyer shell (BuyerLayout)"]
    BH["/my-properties/dashboard"] --> BC["/collect"] --> BOH["/open-houses"] --> BCMP["/compare"] --> BOF["/offer"]
    BM["/messages"]
    BX["/calendar · /shared · /map<br/>(desktop rail only)"]
    BBC["/business-cards (orphan)"]
    BLOGO["Rail logo"] -.->|"/ → /buyer-open-house"| LAND
  end
```

## 2. Problems found

| # | Problem | Where | Fix |
|---|---------|-------|-----|
| 1 | **Phone dead ends.** Realtor phones had no way to Reports, Settings, the Buyer/Realtor switch, language or sign-in/out (they were in the desktop rail only). Buyer phones could not reach Offer, Calendar, From your agent, 3D map, Business cards. | AppLayout, BuyerLayout | Phone top bar with a **Menu** button that opens a bottom sheet holding every secondary page, the area switch, language and sign in/out. |
| 2 | **No way back** from inner pages (open-house detail, property detail, settings, reports, listing history, buyer offer/calendar/…). | all inner pages | Phone top bar shows **‹ Back to <previous screen>** on every non-tab page; desktop shows a slim back/breadcrumb row. Back pops history when the previous screen is in the same workspace, otherwise goes to the page's declared parent (never out of the app). |
| 3 | **"Dashboard" button after publishing opened `/app` in a new browser tab** (a duplicate copy of the app). | UploadPropertyModal success panel | Now **Done**, which closes the flow in place (the new listing is on the Listings page). "Buyer View" renamed **Preview buyer view ↗** (still a new tab, on purpose). |
| 4 | **Logo left the workspace**: realtor rail logo went to the buyer landing page; buyer rail logo went to `/` → buyer landing. | SidebarNav, BuyerSidebarNav | Logo goes to the workspace home (`/app`, `/my-properties/dashboard`). |
| 5 | **Same place, different names**: phone tabs "Tours"/"Chats", rail "Open Houses"/"My Listings"/"My Buyers", page H1 "Analytics" for "Reports", "Shared by Realtor" for "From agent", "Listing URL History", mixed Title Case. | tab bar, rail, page H1s | One label per destination everywhere: Home · Listings · Open houses · Buyers · Messages · Reports; buyer Home · Browse · Open houses · Compare · Messages. H1s aligned (sentence case). |
| 6 | **Duplicate hop**: profile menu had "Profile" and "Settings", both opening `/app/settings`. | SidebarProfileMenu | One item: **Profile & settings**. |
| 7 | **Orphan routes** with no link anywhere: `/app/search` (old seller-intent prototype), `/app/marketing` ("Coming soon"). | App.jsx | Redirect to `/app`. Also `/app/home`, `/app/dashboard` → `/app`. |
| 8 | **Unknown workspace URLs** fell to the generic Base44 404 (outside the shell, with "Ask the AI to implement it" copy for admins and a full-page-reload "Go Home"). | App.jsx, PageNotFound | `/app/*` and `/my-properties/*` now show a not-found page **inside** the shell with a "Realtor/Buyer home" button. Generic 404 uses router links (Go back / Home) instead of `window.location`. |
| 9 | **Full page reloads for internal links**: 404 "Go Home" (`window.location.href='/'`), buyer collab popup `<a href="/my-properties/collect">`, publish "Dashboard" link. | PageNotFound, BuyerCollabPromptPopup, UploadPropertyModal | Converted to `Link` / in-place actions. |
| 10 | **Step purpose unclear in Add Home**: "Step 2 of 3 · 1 left". | ListingSetupProgress | "**Step 2 of 3 · Home details**" ("· 3D model (optional)" on step 3); announced politely to screen readers. |
| 11 | **Same action, two names**: "Add a home" vs "Start a listing". | Listings empty state | "Add a home" everywhere. |
| 12 | Browser/window title was always **"Base44 APP"**. | index.html | `HapSTR`, and per page "Listings · HapSTR" etc. |

Kept as-is on purpose (business logic or intentional): auth redirects that reload (`Login`, `Register`, MFA, logout, `AuthContext`), the error-boundary reload, `OpenHouseWall` QR-scan jump to another open house (a reload resets that page's state safely), "Preview buyer view / Preview as guest" opening a new tab, gates that send guests to sign in for Buyers / Reports / Messages.

## 3. After

```mermaid
flowchart LR
  subgraph Shell["Workspace shell (same frame for realtor and buyer)"]
    direction TB
    RAIL["Desktop: side rail (active state, counts)"]
    TOP["Phone: top bar — tab roots: logo + Menu · inner pages: ‹ Back + compact title"]
    TABS["Phone: bottom tabs (5) with active dot + unread count"]
    MENU["Phone: Menu sheet — secondary pages, area switch, language, sign in/out"]
  end
  subgraph R["Realtor tabs"]
    RH["Home /app"]:::tab
    RL["Listings"]:::tab
    ROH["Open houses"]:::tab
    RB["Buyers"]:::tab
    RM["Messages"]:::tab
  end
  RL -->|"Add a home"| AH1["Step 1 of 3 · Your card"] --> AH2["Step 2 of 3 · Home details"] --> AH3["Step 3 of 3 · 3D model (optional)"] --> PUB["Listing published"] -->|"Done (in place)"| RL
  ROH --> ROD["Open house"] -->|"‹ Open houses"| ROH
  MENU --> RR["Reports"] -->|"‹ Home"| RH
  MENU --> RS["Profile & settings"] -->|"‹ Home"| RH
  MENU --> RLH["Listing link history"] -->|"‹ Listings"| RL
  OLD["/app/search · /app/marketing · /app/home · /app/dashboard"] -->|redirect| RH
  NF["/app/anything-else"] -->|"in-shell not found"| RH
  subgraph B["Buyer tabs"]
    BH["Home"]:::tab
    BC["Browse"]:::tab
    BOH["Open houses"]:::tab
    BCMP["Compare"]:::tab
    BM["Messages"]:::tab
  end
  MENU --> BOF["Offer · Affordability"] -->|"‹ Compare"| BCMP
  MENU --> BX["Calendar · From your agent · 3D map · Business cards"] -->|"‹ Home"| BH
  classDef tab fill:#F8FAFC,stroke:#0F172A,color:#0F172A
```

The route table that drives tabs, titles, parents and back targets lives in `src/lib/workspaceRoutes.js` (unit-tested in `workspaceRoutes.test.js`).

## 4. App-feel measures

- **Persistent shell**: rail (desktop) + top bar, bottom tabs and Menu sheet (phone) stay mounted; only the page area changes.
- **Scroll memory per tab**: each tab root (and Back) returns to where you were; re-tapping the active tab glides to the top (smooth, or instant with reduced motion).
- **Transitions**: 180 ms opacity fade on route change (`cubic-bezier(0.22,1,0.36,1)`); opacity only, so fixed overlays never jump; `prefers-reduced-motion` turns it off. Menu sheet slides 240 ms in / 180 ms out (fade only with reduced motion).
- **No blank flashes**: workspace pages are code-split (`src/routes/lazyPages.js`) with a Suspense skeleton inside the shell (appears only after 300 ms); auth loading shows a shell-shaped skeleton instead of a full-screen spinner. Tabs preload their page on hover/touch, and tab roots are warmed when the browser is idle (skipped on Save-Data/2G). A stale-chunk error after a deploy reloads once (at most every 30 s) instead of crashing.
- **Large-title pattern** on phone inner pages: the compact title fades into the top bar only after the page's own H1 scrolls away; a hairline appears only when content scrolls under the bar.
- **PWA**: `manifest.webmanifest` (realtor, start `/app`) and `manifest-buyer.webmanifest` (buyer, start `/my-properties/dashboard`), swapped by the shell you are in. Name "HapSTR", theme/background `#F8FAFC`, navy icons generated from `public/images/hapstr-logo.png` (192, 512, maskable 512, Apple 180, favicon 48), app shortcuts. `viewport-fit=cover`, safe-area insets on the shell, top bar strip, tab bar and sheet.
- **Mobile polish**: 44 px+ tap targets in the shell (tabs 76×64, top-bar buttons 44×44, rail items ≥44), `touch-action: manipulation` on controls (no double-tap zoom delay; pinch zoom still allowed), no tap highlight flash, 16 px phone inputs inside the shells (stops iOS focus-zoom), `theme-color` meta.

## 5. Service worker (`public/sw.js`, hand-written)

- **Registered only in production builds**, or in dev when `VITE_ENABLE_SW=1`. In dev (any port) it is not registered, and any existing one on that origin is removed, so it cannot affect 5173 or other local servers. (Service workers are per origin, which includes the port.)
- **Caches only**: `index.html` (offline fallback), hashed `/assets/*`, `/icons/*`, the manifests and Google Fonts. Max 150 asset entries.
- **Never caches**: `/api/*`, any non-GET request, any request with an `Authorization` header, any other cross-origin request (Base44, PostHog, Amplitude, Cesium, Google tiles, media), or any non-200 response.
- **Navigations are network-first**; the cached shell is used only when offline.
- **Updates**: a new `sw.js` (fetched with `updateViaCache: 'none'`, re-checked whenever the app returns to the foreground) installs in the background, activates immediately (`skipWaiting` + `clients.claim`) and deletes older `hapstr-shell-*` caches. Hashed asset names make this safe; the next navigation loads the new HTML. Bump `VERSION` in `sw.js` to force a full cache reset.
- **Unregister / kill switch**: open any page with `?sw=off` — it unregisters the worker and clears its caches. Removing the `setupServiceWorker()` call (or shipping with the flag off) also unregisters it on the next visit, and foreign/legacy workers are still removed on every load (the old `main.jsx` behaviour).
- UNVERIFIED: that Base44 hosting serves `/sw.js` and `/*.webmanifest` from `public/` with correct MIME types (it does in `vite preview`).
