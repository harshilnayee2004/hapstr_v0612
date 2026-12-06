# Referral Platform

Isolated real-estate **referral marketplace** on its own Base44 backend.

> **Not HapSTR.** This package must never share HapSTR’s Base44 app id, entities, auth users, or functions.

## Backend isolation

| | Referral Platform | HapSTR |
|---|---|---|
| Base44 App ID | `6a9a683d4e06985e077dd796` | `6a1d108cdafa3260a424898e` |
| Live site | https://referral-platform-077dd796.base44.app | HapSTR production |
| Editor (one-click build) | https://app.base44.com/apps/6a9a683d4e06985e077dd796/editor | Open **Referral Platform** card, or `/build` |
| Entities | AgentProfile, Referral, Transaction, ReferralFee, … | Showcase, OpenHouse, … |
| Local port | **5174** | 5173 |

Guards in `src/lib/appIdentity.js` and `src/api/base44Client.js` refuse HapSTR’s app id even if a parent monorepo `.env` leaks it.

## Local setup

```bash
cd referral-platform
cp .env.example .env.local   # already points at Referral Platform app id
npm install
npm run dev                  # http://127.0.0.1:5174
```

## Deploy (this app only)

Always run Base44 CLI **from this directory** so `base44/.app.jsonc` targets the Referral Platform app:

```bash
cd referral-platform
npx base44 entities push
npx base44 deploy -y
```

Do **not** run HapSTR’s `base44 deploy` from the repo root expecting it to update this product.

## Product loop

Referral Created → AI Scored → Agent Matched → Accepted → … → Closed → Verified → Fee Due → Paid

Messaging: **Pay only when you close.** · **You are not paying for a lead.**

See `BUILD_NOTES.md` for routes and entity list.
