# Property records (MLS) lookup and autofill for Add Home

Status: built locally against a mock provider on branch `local/hep-mls` (uncommitted).
It is not deployed, and no real provider is connected. Author: Hep, 5 Dec 2026 (IST).

This implements queued Cursor prompt 1: "MLS API address lookup in Add Home to
autofill property details".

## 1. Existing Add Home flow (as found on `main` a52b5496)

| Piece | File | Notes |
|---|---|---|
| Modal and state owner | `src/components/showcase/UploadPropertyModal.jsx` | `form` state (line ~387), `set(k, v)` per-field setter, `phase` = details, spatial or success, `detailsStep` 1–2. Opened from Listings, ShowcaseStudio, LandingPage, FreeStart, ThinkAboutIt and CollectListings. |
| Progress | `ListingSetupProgress.jsx` | 1 "Your card", 2 "Home details", 3 "3D model" (the spatial phase). |
| Step 1 | `ListingSetupDocuments.jsx` | Business card and flyers. |
| Step 2 (address entry) | `ListingSetupPropertyFields.jsx` | `AddressAutocompleteInput` (googleOnly), then city, state, ZIP, description, price, beds, baths, sqft, property type, year built, HOA and est. payment, plus the agent card and photos. |
| Address helpers | `src/lib/addressLookup.js`, `src/lib/addressSearch.js` | Google Places (`VITE_GOOGLE_MAPS_API_KEY`), with Mapbox and Nominatim fallbacks for other screens; Add Home uses Google only. `searchMlsAddresses()` was a stub that returned `status: 'stub'` (left untouched; superseded by this feature). |
| Link import | `base44/functions/fetchListingMeta` + "Have a listing link? Import details" | Scrape and AI enrichment for Zillow and other listing links. **Not touched.** |

Form fields (all strings): `title, address, city, state, zip, description, price,
beds, baths, sqft, lat, lng, property_type, year_built, hoa_fee,
estimated_monthly_payment, realtor_*`.

No other MLS or RESO scaffolding existed. `mls_link` in the form is the listing URL,
not an MLS feed.

## 2. Architecture

```
Browser (Add Home step 2)                         Base44 function (Deno)             Provider
ListingSetupPropertyFields                        base44/functions/mlsLookup         RESO Web API
  └ usePropertyRecordsLookup(address, zip)          entry.ts  (auth, env, glue)        Trestle / Bridge /
      └ controller (debounce, states, cache)        providers.js                       Spark / MLS Grid
          └ client ── base44.functions.invoke ──►     resolveProviderConfig(env)  ──►  GET /Property?$filter…
              (dev only: mock fallback)               createResoProvider / Mock        (OAuth2 or Bearer)
  └ PropertyRecordsSuggestions                        handleLookupRequest
      └ formAutofill (plan: fill / conflicts)       resoMapping.js (RESO DD → record)
```

1. **Credentials are server-side only.** Env vars are read in `entry.ts` through
   `Deno.env.get` and passed to `resolveProviderConfig`. They are never returned to
   the browser, and they are never `VITE_*`. A missing variable is logged by name
   only. Blank template: `docs/mls-integration.env.example`.
2. **Proxy function `mlsLookup`.** Request: `POST { action: 'search', address | listingId, limit }`.
   Response: always HTTP 200 with
   `{ status, provider, sample, matches[], retryAfterMs? }`, so the SDK never throws
   for an expected state; only a malformed action gets a 400. The status is one of
   `ok, no_match, invalid_query, not_configured, unsupported, auth_required,
   rate_limited, timeout, unavailable`.
3. **Provider adapter.** `createResoProvider(config)` is one RESO Web API
   (OData) adapter with presets. Swapping providers is a config change
   (`MLS_PROVIDER` plus credentials):

   | Preset | Auth (per provider docs) | Base URL default | Limits used |
   |---|---|---|---|
   | `trestle` | OAuth2 client_credentials, form body, `scope=api`, token URL `https://api.cotality.com/trestle/oidc/connect/token`; token is valid about 8 h with no refresh token | `https://api.cotality.com/trestle/odata` | `$top` ≤ 1000; `$expand=Media($select…;$orderby=Order)`; 180 per min and 7,200 per h; 429 |
   | `bridge` | Static **Server Token** as Bearer | `https://api.bridgedataoutput.com/api/v2/OData/{MLS_DATASET_ID}` | `$top` ≤ 200; Media requested via `$select`; 5,000 per h, burst 1/15 of that per min; 429 |
   | `spark` | Non-expiring access token as Bearer and `Accept: application/json` | `https://sparkapi.com/Reso/OData` (replication keys must override with `https://replication.sparkapi.com/...`) | `$top` ≤ 25 for IDX keys; `$expand=Media` |
   | `mlsgrid` | Long-lived Bearer token | `https://api.mlsgrid.com/v2` | **Replication only**: needs `OriginatingSystemName`, address is not searchable, so address search returns `unsupported` and only `ListingId` works; 2 per s, 7,200 per h; 429 suspends the token |
   | `reso` | `MLS_AUTH_MODE` = oauth2 or bearer (auto-detected) | `MLS_API_BASE_URL` (required) | generic |

   - **Token handling:** OAuth2 tokens are cached per isolate and renewed 60 s before
     expiry. Concurrent fetches share one token request, and a 401 triggers one
     token refresh and retry.
   - **Address filter:** the portable filter is
     `StreetNumber eq '101' and startswith(toupper(StreetName),'QA') [and PostalCode eq '94116']`,
     using `toupper`, which Trestle, Bridge and Spark document. An alternative is
     `MLS_ADDRESS_FILTER=unparsed`, which uses `contains(toupper(UnparsedAddress),…)`.
     An optional `MLS_STANDARD_STATUS=Active,Pending` adds an `or` chain.
   - **Field selection:** `$select` lists only the fields the app maps. Listing-agent
     contact fields are never requested, which matches the existing "never import
     third-party agent contact" rule.
4. **RESO Data Dictionary mapping** (`resoMapping.js` to a normalized record, then
   `formAutofill.js` to form fields):

   | RESO field | Normalized | Form field |
   |---|---|---|
   | StreetNumber, StreetDirPrefix, StreetName, StreetSuffix, StreetDirSuffix, UnitNumber (fallback: UnparsedAddress first segment) | `address` | `address` and `title` (only if empty) |
   | City, StateOrProvince, PostalCode | `city, state, zip` | same |
   | Latitude, Longitude | `lat, lng` | `lat, lng` |
   | ListPrice | `price` | `price` as `$1,250,000` |
   | BedroomsTotal | `beds` | `beds` |
   | BathroomsFull + 0.5 × BathroomsHalf, else BathroomsTotalInteger | `baths` | `baths` |
   | LivingArea (+ LivingAreaUnits, converting m² to ft²) | `sqft` | `sqft` |
   | LotSizeAcres (or LotSizeSquareFeet ÷ 43,560) | `lotSizeAcres` | not mapped (no form field) |
   | YearBuilt | `yearBuilt` | `year_built` |
   | PropertySubType, else PropertyType (friendly labels) | `propertyType` | `property_type` |
   | PublicRemarks | `description` | `description` |
   | AssociationFee + AssociationFeeFrequency | `hoaFee` | `hoa_fee` as `$889/mo`, `/qtr` or `/yr` |
   | Media[].MediaURL (photos only, ordered by Order) | `photos[]` | not wired yet (see open questions) |
   | ListingKey and ListingId | `id, listingId` | shown, not saved |
   | StandardStatus, ModificationTimestamp | `status, modifiedAt` | not saved |

5. **Frontend wiring.**
   - **Lookup:** `usePropertyRecordsLookup(address + zip)` runs a framework-free
     controller. It debounces (600 ms) and only queries text that looks like a street
     address (a street number plus a street name), to save provider quota. It drops
     stale responses and caches 30 recent queries.
   - **Matches:** they appear under the Address field. Picking one fills **empty
     fields only**. Fields the realtor already filled with a different value are
     listed in a "Replace / Keep mine" prompt. Address, city, state, ZIP and the map
     pin are never overwritten.
   - **Autofilled fields:** each gets an "· Autofilled" tag in its label, which
     disappears when the realtor edits the field. A status line names what was filled.
   - **Scope:** the lookup is disabled in edit mode (`propertyRecordsEnabled={!isEdit}`).
6. **States.**
   - **Loading:** "Checking property records…"
   - **No match:** one muted line, and manual entry continues.
   - **Silent fallback:** `not_configured`, `unsupported` and `auth_required` show
     **no UI**, and lookups stop for the session. `timeout` and `unavailable` are also
     silent and retry on the next address.
   - **Rate limited:** one muted line, and no calls are made until `retryAfterMs`. The
     wait comes from `Retry-After`, Trestle `Hour-Quota-ResetTime` or Bridge
     `*-RateLimit-Reset` headers.
   - **Server-side limits:** the server also applies a best-effort limit of 20 lookups
     per user per minute and a 5-minute result cache.
7. **Mock and local development.**
   - **Mock provider:** `createMockProvider()` serves RESO-shaped fixtures
     (`mockFixtures.js`, all labelled "QA Test - Hep", fake street names) through the
     **same mapping** as a real feed.
   - **QA hooks:** street number `429` gives rate_limited, `408` gives timeout and
     `503` gives unavailable. For example, use `101 QA Test Lane` (2 matches) or
     `2200 Sample Ct` (1 match).
   - **Function config:** with no `MLS_PROVIDER`, the function uses the mock only in
     local dev or with `MLS_ALLOW_MOCK=true`. Otherwise it answers `not_configured`,
     so fake records can never reach real realtors on the live app.
   - **Why the browser needs its own mock:** a local Vite run proxies `/api` to
     **production** Base44, where `mlsLookup` is not deployed (404). The browser client
     therefore has modes, set with `VITE_PROPERTY_RECORDS_MODE`:
     - `auto` (dev default): try the function. On 404, a network error or
       `not_configured`, switch to the in-browser mock for the session.
     - `mock`: no network at all. This is the recommended mode for local QA, because
       it sends nothing to production.
     - `remote` (forced in production builds): function only; failures are silent.
     - `off`: lookups disabled.
   - **Bundle check:** the mock is loaded with a dev-only dynamic import, so production
     bundles contain no fixtures. This was verified: `rg "QA Test - Hep" dist` finds
     nothing after `npm run build`.
8. **Files.**
   - Backend: `base44/functions/mlsLookup/{entry.ts, function.jsonc, providers.js,
     resoMapping.js, mockFixtures.js}`.
   - Frontend logic: `src/lib/propertyRecords/{propertyRecordsClient.js,
     propertyRecordsController.js, formAutofill.js}`.
   - UI: `src/hooks/usePropertyRecordsLookup.js`,
     `src/components/showcase/PropertyRecordsSuggestions.jsx`.
   - Small edits: `ListingSetupPropertyFields.jsx`, `ListingSetupField.jsx`
     (the optional `autofilled` tag) and `UploadPropertyModal.jsx` (one prop).
   - The shared pure-JS files live beside `entry.ts`, because Base44 functions cannot
     import parent folders. The frontend imports `resoMapping.js` by relative path.

## 3. Verification (local, 5 Dec 2026 IST)

- **Tests:** run `node --test $(rg --files -g '*.test.js' src base44)`. The new suites
  are `resoMapping`, `providers`, `formAutofill`, `propertyRecordsClient`,
  `propertyRecordsController` and `propertyRecordsFlow`.
- **Build and typecheck:** `npm run build` passes, and `npm run typecheck` shows no
  new errors compared with a baseline copy of `main`.
- **Dev server:** started on 127.0.0.1:5175; the new modules were served and
  transformed (HTTP 200), then the server was stopped. No browser session, no
  sign-in, and no data created.

## 4. Going live

1. **Data licence:** the teammate's MLS approves HapSTR as a vendor, and the data
   licence is signed by the member, the broker and the MLS. The provider depends on
   which platform that MLS uses.
2. **Secrets:** in Base44 editor > Dashboard > Secrets, set `MLS_PROVIDER` plus that
   provider's credentials:
   - **Trestle:** `MLS_CLIENT_ID`, `MLS_CLIENT_SECRET`
   - **Bridge:** `MLS_ACCESS_TOKEN` (the Server Token), `MLS_DATASET_ID`
   - **Spark:** `MLS_ACCESS_TOKEN`, plus `MLS_API_BASE_URL` for replication keys
   - **MLS Grid:** `MLS_ACCESS_TOKEN`, `MLS_ORIGINATING_SYSTEM`; it needs a replica
     before address search can work (see below)
3. **Deploy:** deploy the `mlsLookup` function and **re-Publish** the app. This needs
   Harshil's approval.
4. **Smoke test:** run it with a QA account against a known active listing, and
   confirm that `provider` equals the chosen preset and `sample` is false.

## 5. Risks and open questions

- **MLS Grid:** it has no live address search. Using it needs a scheduled replication
  job into a Base44 entity, with search against that entity. This is a separate feature.
- **Display rules:** IDX and VOW rules may restrict showing or storing fields such as
  remarks and photos, and may need attribution text. This depends on the MLS
  agreement and should be confirmed before go-live.
- **Photos:** media URLs are returned but **not** imported into the gallery. Wiring
  them would reuse the existing rehost path (`rehostListingImages`), which the
  licence must allow.
- **Guests:** Add Home allows guests. Real providers require a signed-in user by
  default (`MLS_REQUIRE_AUTH`), so guests silently fall back to manual entry.
- **Rate limits:** in-memory limits and caches are per isolate and best effort; a
  shared store would be needed at scale.
- **Unverified against a real feed:**
  - Spark's non-replication base URL and its `toupper`/`startswith` support were
    taken from docs and RESO examples.
  - Bridge returning `Media` through `$select` rather than `$expand`.
  - Spark and MLS Grid accepting `$expand=Media` without nested options.

  `MLS_API_BASE_URL` and `MLS_ADDRESS_FILTER` exist so these can be adjusted without
  code changes.
- **Not saved:** `ListingId` is shown but not stored on the Showcase entity, which
  would need a schema change.
