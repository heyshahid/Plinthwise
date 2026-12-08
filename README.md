# Plinthwise 3

Plans in. Priced quotes out. Construction estimating for builders everywhere.

This is the new version. It includes the calculation engine and the web app shell
(see `AGENTS.md` for the plan and the order of work).

## What is here

- `apps/web` — React app shell with responsive navigation, theme switching and an offline PWA.

- `packages/engine` — every calculation in one place, in SI units, with an explanation for
  each number: concrete and ready-mix, site mix (cement, sand, aggregate, water), rebar grids
  with laps and mats, brick and block masonry, timber stud framing, drywall, paint, bids
  (markup or margin, contingency, tax) and payment milestones, plus the geometry for plan
  takeoff (area, length, scale).
- 34 tests: the v2.9 results that were right, and one test for each bug the audit found.

## Fixed from v2.9

| Area | v2.9 | Now |
| --- | --- | --- |
| Slab steel | Two different weights on one screen (1,758 lb vs 977 lb) | One method: the bar grid; a kg/m³ figure only as a labelled rough estimate |
| Metric bar weight | 10 / 12 / 20 mm borrowed US bar weights (−9% to +12%) | π/4 · d² · 7850 kg/m³ |
| Mixing water | 28 L per bag on screen, w/c 0.5 in the engine | w/c ratio only |
| Cement bag volume | 1.25 cft | 50 kg ÷ 1440 kg/m³ = 1.226 cft (demo slab: 64 bags, not 62) |
| Stud framing | Wall height ignored, headers 20% of wall length | Stud length and stock from height; headers from each opening |
| Rebar grid | One mat, no laps | Mats, lap splices (default 40 d), stock length |
| Milestones | Fixed 30/30/30/10 | Any plan that adds up to 100% |

## Run

```
npm install
npm test
npm run typecheck
npm run dev
```

Node 20 or newer. To verify the offline shell locally, run `npm run build` and then
`npm run preview`. Open the preview online once to cache the app shell.
