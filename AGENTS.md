# AGENTS.md — how to work on Plinthwise

Read this first, every session. It is the short form of the product plan.

## What we are building

Plinthwise is a worldwide construction estimating app for small and mid-size builders:
upload a drawing, measure it, price it with local rates, and send a branded quote the client
accepts on a link. It works offline, on web, iPhone, Android, Windows and Mac.

One line: **"Plans in. Priced quotes out."**

This code lives on the **`v3` branch** of `heyshahid/Plinthwise`. The `main` branch is the live
v2.9 app (GitHub Pages, local folder `BuildEstimate-Pro`): never push v3 work to `main`. v2.9 stays
live until this version replaces it. Its audit lives in the plan doc, tab "Purani app ka audit".

## Golden rules

1. **All maths lives in `packages/engine`.** No screen, PDF or server function computes a
   quantity or a price itself. If you need a new calculation, add it to the engine with tests.
2. **SI units inside.** Metres, m², m³, kg, litres. Convert at the edges with `ft()`, `inch()`,
   `sqft()`, `cft()`, `toFt()`, `toYd3()` … from `units.ts`. Never mix units inside a formula.
3. **Every result explains itself.** Engine functions return `explain: string[]`. The UI shows it
   when a user taps a total.
4. **Tests are the contract.** `npm test` must pass before any commit. `test/golden.test.ts`
   holds the v2.9 numbers; do not change a golden number without a written reason in the test.
5. **Money stays in the project's own currency.** Exchange rates are for display and comparison
   only; never convert a rate book with them.
6. **Rates priority:** user's own rate → verified vendor rate → base rate × location index
   (label the last one "estimate" in the UI).
7. **AI suggests, the user confirms.** Nothing AI-made is sent to a client without review.
8. **Never commit secrets** (.env, keys). Use environment variables.
9. **Accessibility is not optional:** real buttons and labels, 44 px touch targets, text contrast
   4.5:1, minimum text 12 px, honour `prefers-reduced-motion`.

## Repo layout (target)

```
packages/engine      the only maths (done: concrete, mix, rebar, masonry, framing, drywall,
                     paint, bid, milestones, takeoff geometry) — TypeScript + Vitest
packages/catalogue   (v1 done) phases → categories → sub-categories → items (unit, formula, labour
                     productivity, Economy / Standard / Luxury spec) as data files
packages/regions     region packs as data: units, currency, tax, default rates, templates
                     (us, uk, gulf, south-asia, australia first)
apps/web             (shell done) React + TypeScript + Vite; PWA; the same build wrapped by Capacitor for
                     iOS / Android and by Tauri for Windows / Mac
apps/admin           web dashboard: countries, tax, location index, catalogue, vendor approval
supabase/            SQL migrations, row level security, edge functions
```

## Stack

React 18 + TypeScript + Vite, TanStack Query, Zustand for UI state, IndexedDB (Dexie) for
offline data with a sync queue, Supabase (Postgres, Auth, Storage) as the cloud, Paddle for
payments, pdf.js for drawings, Capacitor (mobile), Tauri (desktop). Vitest for tests,
Playwright for end-to-end.

## Design system (premium, Apple-like)

- Colours: Ink `#1D1D1F`, Tape yellow `#FFCC00` (primary action and highlights only),
  Paper `#F5F5F7`, greys `#6E6E73` / `#86868B` / `#D2D2D7`, site green `#2F7D32`,
  rust `#B5502C` for errors. Light and dark mode.
- Type: `-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", sans-serif`;
  Inter is self-hosted for offline. Tabular numbers for money. Headlines tight
  (letter-spacing −0.02 to −0.045 em), sentence case.
- Shape: cards 18 px radius with soft shadow (no hard borders), pill buttons, 8 px spacing grid.
- Motion: ease `cubic-bezier(.28,.11,.32,1)`, 200–600 ms; content rises in on scroll; numbers
  count up; logo steps build on load. All off under reduced motion.
- Logo: dark rounded tile with a stepped plinth (yellow base, two white steps).
- The design reference is the "Plinthwise — Premium Sample" canvas: landing page, dashboard,
  region setup, client quote page, takeoff with 3D view.

## Supabase (cloud)

- Project "plinthwise-app", ref `gxprkmawrieksbdnrstd`, region eu-central-1 (Frankfurt), **free plan** (keep it free:
  no paid add-ons). URL and publishable key are in `apps/web/.env` (git-ignored; copy
  `apps/web/.env.example`). Never put the service-role key in the app or the repo.
- Table `public.projects` mirrors the Dexie `Project` record (snake_case columns) plus `owner_id`
  and `deleted_at`. Row level security: each signed-in user reads and writes only their own rows.
- Schema changes go in `supabase/migrations/` as new files; never edit an applied migration.
- Sync rules: the device (Dexie) stays the source of truth offline; push local changes when online,
  pull newer rows by `updated_at`; last write wins; deletes become `deleted_at` tombstones so other
  devices learn about them. Sign-in: email one-time code (no passwords).

## Phase 1 (do these in order)

1. `apps/web` skeleton: routing, design tokens, layout (sidebar, tab bar on phone), offline shell.
2. Region setup wizard (country → units, currency, tax, rates, templates) using `packages/regions`.
3. Projects + offline storage (Dexie) + Supabase auth and sync.
4. Catalogue v1: the 5 phases and their categories; concrete, masonry, rebar, plaster, flooring,
   paint, electrical points wired to the engine.
5. Branded quotation: logo, letterhead, terms, signature; 3 designer templates; PDF and Excel;
   share by link, WhatsApp and email; client page with Accept.
6. Suggestion box (form + screenshot) and import of the v2.9 backup JSON
   (`buildestimate_v2_projects`, `_materials`, `_crews`, `_equipment`, `_suppliers`, `_settings`).
7. Pro plan with Paddle; Free plan limits (3 active projects, watermark).

Phase 2: AI plan takeoff, design studio with 3D, smart project folder, team roles, budget vs
actual, multi-page PDF plans, voice input. Phase 3: vendor rates, leads marketplace, site diary,
client portal, more languages.

## Commands

```
npm install
npm test          # all workspaces
npm run typecheck
```

## When you finish a task

Run the tests and the type check, update this file if a rule or the layout changed, and say in
the commit message what changed and why.

## Status (2026-12-08)
- v3 is live: `main` = v3, deployed by `.github/workflows/pages.yml` to https://heyshahid.github.io/Plinthwise/
  (Pages build type: workflow). The old v2.9.1 app is kept unchanged on branch `v2-legacy`.
- Work on `main` from now on (the `v3` branch is the same commit and can be deleted later).
- Done: region wizard, projects (Dexie + Supabase sync), email magic-link sign-in, estimate
  (slab, steel mesh, brick wall, plaster, tiles, paint, electrical points, other work), quotation
  (print / PDF / share), suggestion box (`feedback`, read in the dashboard), import of v2 projects.
- Sign-in is a magic link because Supabase's default email can't be edited without custom SMTP,
  and it allows only ~2 emails an hour. Set up custom SMTP (e.g. Brevo) for real users.
- Supabase Auth URL Configuration must list https://heyshahid.github.io/Plinthwise/** as a redirect URL.
- Catalogue v1 (`packages/catalogue`): 5 phases → 21 categories → sub-categories → ~145 items, incl.
  carpentry (lakri), plumbing, electrical, gas, HVAC, metal work, labour. Items the engine can work out
  carry `engine: <kind>`; others are quantity × user rate. `searchItems()` also matches local words
  (`aka`: sariya, chowkat, mistri…). The `/catalogue` page lets users search and browse by phase.
  "Add to estimate" on each item: pick a project, its estimate opens with the form filled
  (engine kind, or "Other work" with name, unit and category as section) via `?item=<id>`.
  Rate book: in the Add box the user keeps their own Economy / Standard / Luxury rate per item
  (Dexie table `rates`, key currency|unit label|item; synced to `public.rate_book`, cloud key (owner_id, id)) and the chosen
  tier's rate is passed as `&rate=`. No built-in prices: rates are the user's own (golden rule 6).
- Quotation: letterhead (logo, signature image, signer name, usual terms) kept in localStorage
  `plinthwise.business`; 3 designs (Classic, Bold, Minimal); client acceptance block; Excel export
  with `write-excel-file` (loaded only on click).
- Client share link: Quote page → "Make client link" (signed-in only) saves a frozen `QuoteSnapshot`
  (money already formatted) in `public.quote_shares`. Client opens `/q/<uuid>` (no shell, no sign-in);
  reads via RPC `get_quote_share`, accepts via `accept_quote_share` (name + tick; only 'sent' and
  unexpired). Anon cannot read the table itself. Owner sees status, copies / WhatsApps / emails or
  withdraws links. `QuoteDoc.tsx` draws both the builder preview and the client page.
  The two Supabase advisor warnings about anon SECURITY DEFINER functions are intentional.
  Next: notify the builder on accept (email / push), labour productivity per
  item (needs real data per region, do not guess).
- Pricing decided (2026-12-08): Pro USD 8 / month, yearly USD 80 (2 months free), one price
  worldwide. Free plan: 3 active projects, watermark on quotations, no client Accept link, no Excel
  export. Do not enforce Free limits until Paddle checkout is live (otherwise users can't upgrade).
- Email: Brevo is the Supabase Auth SMTP (free, 300/day; sender is a Gmail address for now: move to
  a zotirlabs.com sender with DKIM/DMARC before real launch). Sign-in: 6-digit code typed in the app
  (`verifyOtp`), the link still works; the Magic Link email template contains `{{ .Token }}`.
- Edge function `notify-accept` (source in `supabase/functions/`, verify_jwt off by design): the
  client page calls it after accepting; it atomically claims an accepted share with `notified_at`
  null and emails the owner through the Brevo API (secret `BREVO_API_KEY`, sender = first active
  Brevo sender). Failed sends release the claim.
- Paddle (sandbox now): product "Plinthwise Pro", prices in `apps/web/src/paddle.ts` (public; live build
  overrides with VITE_PADDLE_ENV / _CLIENT_TOKEN / _PRICE_MONTHLY / _PRICE_YEARLY). `/pricing` opens
  overlay checkout with customData.user_id. Edge function `paddle-webhook` (verify_jwt off, checks
  Paddle-Signature with secret PADDLE_WEBHOOK_SECRET) upserts `public.subscriptions` (owner read-only).
  `usePlan()` reads it. Legal pages /terms /privacy /refunds: seller "Shahid Akram" (sole trader),
  support shahid@zotirlabs.com, Paddle named as Merchant of Record, 30-day no-questions refund.
- Domain: https://plinthwise.zotirlabs.com (Hostinger CNAME plinthwise -> heyshahid.github.io,
  GitHub Pages custom domain, HTTPS enforced, PLINTHWISE_BASE=/). Supabase Auth Site URL set to it.
- Paddle LIVE catalog (created 2026-12-08, seller ID 498363): product `pro_01m9b3bh1w422da0psr2x7zay5`,
  monthly $8 `pri_01m9b3facnawnejry3aesbhnrn`, yearly $80 `pri_01m9b3gnk9e5ahzsz5ts5akjw5`.
- Waiting on the owner: Paddle live verification (proof of address at the new home pending).
  Then: live client-side token, live notification destination + its secret in Supabase
  (replaces the sandbox PADDLE_WEBHOOK_SECRET), set VITE_PADDLE_* to live in pages.yml, enforce Free limits.
