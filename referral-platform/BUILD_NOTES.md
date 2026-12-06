# Referral Platform — Build Notes

## Backend isolation (critical)

This product is a **separate Base44 application** from HapSTR and every other project.

| Field | Value |
|-------|-------|
| **App name** | Referral Platform |
| **App ID** | `6a9a683d4e06985e077dd796` |
| **Preview (vibe code)** | https://app.base44.com/apps/6a9a683d4e06985e077dd796/editor |
| **Dashboard** | https://app.base44.com/apps/6a9a683d4e06985e077dd796/editor/workspace/overview |
| **Site URL** | https://referral-platform-077dd796.base44.app |
| **One-click build** | https://referral-platform-077dd796.base44.app/build |

HapSTR (`6a1d108cdafa3260a424898e`) must never be configured as `VITE_BASE44_APP_ID` here. The client rejects that id at runtime (`src/lib/appIdentity.js`).

Auth users, entity tables, functions, and hosted site for this product live only under the Referral Platform app.

### One click to start building (Referral Platform only)

Use the **Referral Platform** card in Base44 Apps — not HapSTR.

1. Click **Referral Platform** in Apps → opens this app’s editor, or
2. On the live site, click **Continue building** (nav) / open `/build` → jumps straight to the editor.

Editor URL: https://app.base44.com/apps/6a9a683d4e06985e077dd796/editor

`src/pages.config.js` sets `mainPage: "Landing"` so the Apps card is not an empty-page 404. Redeploy from this folder (`npm run build && npx base44 deploy -y`) after login so the card preview refreshes.

### Preview vs Dashboard (vibe coding)

HapSTR-style **Preview** (live app + AI chat credits) is:

https://app.base44.com/apps/6a9a683d4e06985e077dd796/editor

Click the **Preview** tab (not Dashboard). The left chat (“What do you want to build?”) spends Base44 credits on **this** app.

| Surface | URL |
|---------|-----|
| **Preview + vibe code** | https://app.base44.com/apps/6a9a683d4e06985e077dd796/editor |
| Dashboard only | https://app.base44.com/apps/6a9a683d4e06985e077dd796/editor/workspace/overview |

`src/pages.config.js` registers pages (`mainPage: Landing`) so Preview’s page dropdown works like HapSTR. After pulling this branch in Base44 (GitHub sync or `npx base44 deploy -y` from `referral-platform/`), open Preview and vibe-code there.



## Local Development

```bash
cd referral-platform   # or /home/ubuntu/referral-platform
cp .env.example .env.local
npm install
npm run dev            # http://127.0.0.1:5174
```

### Environment

`.env.example` / `.env.local`:

```
VITE_BASE44_APP_ID=6a9a683d4e06985e077dd796
VITE_BASE44_APP_BASE_URL=https://app.base44.com
```

## Commands

| Task | Command |
|------|---------|
| Dev server | `npm run dev` |
| Production build | `npm run build` |
| Preview build | `npm run preview` |
| Push entities | `npm run entities:push` |
| Deploy this app | `npm run deploy` |

Always deploy from **this folder** so the linked `base44/.app.jsonc` is the Referral Platform app.

## Working product loop (demo)

Use **Quick test login** on `/login` (Referrer / Receiver / Admin) — no Base44 auth required.

1. **Referrer** → `/app/referrals/new` → score → match → send  
2. **Receiver** → open referral → Accept (mock payment method + fixed success fee)  
3. **Receiver** → advance pipeline → **Closed** (creates a Transaction in the admin verification queue)  
4. **Admin** → `/app/admin` → **Verify & Charge** (charges the fixed success fee via mock Stripe)  
5. Switch personas anytime with the chips in the app shell  

Real email/Google signup still works; onboarding no longer forces demo mode after a successful profile save.

## Live AI person search (Find Someone)

`/app/find` now calls Base44 `InvokeLLM` with `add_context_from_internet: true` (`src/services/llmPersonSearch.js`) to resolve **real people** from the web, then maps them onto network paths when they match known agents.

- Needs a **real Base44 login** (not Quick test) for the live web path.
- If the LLM call fails, UI falls back to local keyword network search and shows the error.

## Demo Mode

Quick-test personas and in-memory sample data power the full loop above when Base44 is unavailable. Prefixed `referral_*` keys avoid colliding with HapSTR browser storage.

## Messaging

- "Pay only when you close."
- "You are not paying for a lead."

## Routes

| Route | Page |
|-------|------|
| `/` | Landing |
| `/login` | Email + Google auth |
| `/register` | Account creation |
| `/onboarding` | Agent profile setup |
| `/app` | Dashboard (metrics + Kanban) |
| `/app/referrals` | Referral list |
| `/app/referrals/new` | Submit → score → match → send |
| `/app/referrals/:id` | Detail, timeline, accept modal |
| `/app/opportunities` | Open referrals for receiving agents |
| `/app/agents` | Agent marketplace |
| `/app/agents/:id` | Agent profile + reviews |
| `/app/transactions` | Transaction tracker |
| `/app/payments` | Fee ledger + payment method |
| `/app/analytics` | Recharts dashboards |
| `/app/profile` | Agent profile editor |
| `/app/admin` | Verification queue + platform settings |

## Entities (11) — Referral Platform backend only

AgentProfile, Referral, ReferralMatch, Transaction, TransactionEvent, ReferralFeeAgreement, ReferralFee, Payment, Notification, PlatformSettings, Review

## Services

- `src/services/scoringEngine.js` — deterministic 1–100 AI score
- `src/services/matchingEngine.js` — agent ranking
- `src/services/feeCalculator.js` — referral fee calculation
- `src/services/stripeMock.js` — mock payment method + charges
