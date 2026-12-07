# Plinthwise redesign script (Site Tape)

Give this whole file to your coding assistant (Claude Code, Antigravity, Cursor) opened in
`D:\Projects\BuildEstimate-Pro`. Work through the steps in order, one commit per step.
Visual reference: https://claude.ai/artifact/RtnJE5jktLcTMtppBJS2jA (brand sheet + 4 sample screens).

---

## 0. What this app is (read first)

- Static PWA, no framework. `index.html` (~5,300 lines: markup + inline `<script>` blocks) and
  `assets/js/*.js` (app, storage, engine, boq, materials, suppliers, quotations, takeoff-canvas).
- CSS is Tailwind v3, built locally: `npm run build:css` -> `assets/css/app.css`.
  Config: `tailwind.config.js`. Classes are scanned from `index.html` and `assets/js/**/*.js`.
  **Every class change needs `npm run build:css` or it will not show.**
- Live site: GitHub Pages from `main` -> https://heyshahid.github.io/Plinthwise/
- Desktop/Android apps copy the same files (see `scripts/copy-web.js`, `.github/workflows/apps.yml`).

## 1. Rules that must not break

1. Do not rename JS globals: `BuildEstimateApp`, `BuildEstimateStorage`, `BuildEstimateBOQ`,
   `BuildEstimateMaterials`, `BuildEstimateSuppliers`, `BuildEstimateQuotations`,
   `BuildEstimateDrawing`, `BuildEstimateEngine`.
2. Do not change localStorage keys (`buildestimate_*`). Users would lose their projects.
3. Keep every element `id` that JS reads (`view-*`, `tab-*`, `projForm*`, `boqForm*`, `boqKpi*`,
   `headerPageTitle`, `dashWelcomeBanner`, etc.). Search the JS for an id before removing it.
4. Keep `data-view="..."` on nav links and the `.sidebar-nav-link` / `.app-view` classes:
   `BuildEstimateApp.switchView()` uses them. Active link classes are set in
   `assets/js/app.js` -> `switchView()` (`bg-blue-50 text-blue-600 font-bold`); update them there.
5. Any user or imported text inserted with `innerHTML` must stay wrapped in `escHTML(...)`;
   ids in `onclick` stay wrapped in `safeId(...)`. Do not remove these.
6. Keep print styles working (quotation PDF): `@media print` block in `index.html` `<head>`.
7. After each step: `npm run build:css`, `npm test` (11 tests must pass), open the app and click
   through Dashboard, Projects, Takeoff Tools, BOQ, Quotations, Get the App on desktop and at 390 px width.

## 2. Design tokens

| Token | Hex | Use |
| --- | --- | --- |
| Ink | `#1B1B1B` | Text, sidebar, primary dark buttons, app icon |
| Tape | `#FFCC00` | Main call-to-action buttons, totals on dark, active marker |
| Tape hover | `#F2C200` | Hover on yellow buttons |
| Paper | `#F7F5F0` | Page background |
| Card | `#FFFFFF` | Cards, tables, modals |
| Line | `#DDD8CF` | Borders and dividers |
| Concrete | `#5E5953` | Secondary text |
| Concrete light | `#8A847C` | Placeholders, disabled |
| Rust | `#B5502C` | Warnings, delete, "QUOTATION" heading |
| Site green | `#2F7D32` | Success, "Won", profit |

Contrast rules: yellow is never text on paper or white. Yellow sits behind ink text, or on ink.
Body text is Ink; secondary text no lighter than Concrete (`#5E5953`).

Typography (Google Fonts): **Barlow Condensed** 700/800 for headings (uppercase for page titles
and section labels), **Barlow** 400/500/600 for body, **IBM Plex Mono** 500 for codes
(quotation numbers, BOQ item numbers). Numbers use `font-variant-numeric: tabular-nums`.

Shape: radius 4 px on cards, buttons and inputs (2 px on badges). No soft shadows; use a 1 px
`Line` border. No gradients, no glass blur, no emoji in UI.

Logo: stepped plinth (three stacked bars) + wordmark `PLINTHWISE` in Barlow Condensed 800.
On ink: base bar `#FFCC00`, upper bars `#F7F5F0`. On light: all three bars ink.
Icon files are already in `icons/` and `desktop/build/icon.png`.

## 3. Step 1: global re-theme through Tailwind config (biggest win, no HTML edits)

The markup mostly uses `slate-*` (neutrals) and `blue-*` (primary). Remap those two palettes in
`tailwind.config.js` so the whole app changes in one build:

```js
// tailwind.config.js
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './assets/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Barlow', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: '#1B1B1B', tape: { DEFAULT: '#FFCC00', hover: '#F2C200' },
        paper: '#F7F5F0', line: '#DDD8CF', concrete: '#5E5953', rust: '#B5502C', site: '#2F7D32',
        // Warm neutrals replace cool slate everywhere it is used
        slate: {
          50: '#F7F5F0', 100: '#EFECE6', 200: '#DDD8CF', 300: '#CBC5BB', 400: '#8A847C',
          500: '#5E5953', 600: '#4A4640', 700: '#36332F', 800: '#26241F', 900: '#1B1B1B', 950: '#121212',
        },
        // "blue" was the primary colour: it becomes ink, with tape-tinted light shades
        blue: {
          50: '#FFF6CC', 100: '#FFEE99', 200: '#FFE066', 300: '#FFD633', 400: '#4A4640',
          500: '#1B1B1B', 600: '#1B1B1B', 700: '#000000', 800: '#000000', 900: '#000000',
        },
        // amber buttons/badges become tape yellow
        amber: { 50: '#FFF9E0', 100: '#FFF3B8', 200: '#FFE680', 300: '#FFDA4D', 400: '#FFD21F',
                 500: '#FFCC00', 600: '#F2C200', 700: '#8A6D00', 800: '#5C4900', 900: '#3D3000' },
      },
      borderRadius: { none: '0', sm: '2px', DEFAULT: '4px', md: '4px', lg: '4px', xl: '4px', '2xl': '6px', '3xl': '8px' },
    },
  },
  plugins: [],
};
```

Then in `index.html` `<head>`:
- Replace the Google Fonts link with:
  `https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@600;700;800&family=IBM+Plex+Mono:wght@500&display=swap`
- In the `<style>` block set `body { font-family: Barlow, system-ui, sans-serif; letter-spacing: 0; }`
  and add: `h1,h2,.font-display{font-family:"Barlow Condensed",Barlow,sans-serif}` and
  `.tabular-nums{font-variant-numeric:tabular-nums}`.
- `<meta name="theme-color" content="#1B1B1B">` (already done).

Run `npm run build:css` and review every screen. Expected: warm paper background, black primary
buttons, square-ish corners. Fix only what looks wrong; do not hand-edit hundreds of classes.

Watch for: `bg-blue-600 text-white` buttons are now ink with white text (fine). Places that used
`text-blue-600` for links are now ink; add `underline` where a link would otherwise not look
clickable. `ring-blue-500` focus rings become ink (fine, visible).

## 4. Step 2: header and sidebar

Header (`<header>` near the top of `<body>`):
- Remove the "Shahid Growth Lab", "Follow @heyshahid" and "Star" buttons. Keep Settings,
  Install App (only when the browser offers install) and Export PDF.
- Page title (`#headerPageTitle`): Barlow Condensed 800, uppercase, 22 px. Remove the grey
  subtitle line under it on mobile.

Sidebar (desktop `aside` and the mobile drawer; both lists exist, change both):
- Background ink `#1B1B1B`, text `#C9C4BC`, active item: text white, background `rgba(255,255,255,0.08)`,
  4 px tape-yellow bar on the left. Update the active classes in `switchView()` in `assets/js/app.js`
  to match (e.g. `bg-white/10 text-white font-semibold border-l-4 border-tape`), and the inactive
  classes accordingly.
- Logo block: stepped-plinth SVG (yellow base bar) + `PLINTHWISE` wordmark, Barlow Condensed 800.
- Group links into five labelled sections; keep each link's `data-view`:
  - **Home**: dashboard
  - **Projects**: projects, history (rename label "Saved Estimates")
  - **Estimate**: takeoffs, drawing-takeoff, cost-estimator
  - **Rates**: materials, labour, suppliers
  - **Quotes**: boq, quotations, reports
  - Bottom, smaller: Get the App (apps), Regional Standards (regional), Help (help), Settings (settings)
- Remove "MIT Open-Source" and version badge from the sidebar footer; show region and currency
  there instead (read from the same place the header Settings button uses).

Mobile bottom bar (`fixed bottom-0` block, about line 2791): ink background, 5 items
Home, Projects, Estimate, Quotes, More (More opens the drawer). Active item: tape-yellow icon and label.
Touch targets at least 44 px.

## 5. Step 3: shared components (put these in the `<style>` block once, use everywhere)

```css
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:44px;padding:0 1rem;border-radius:4px;font:600 15px Barlow,sans-serif}
.btn-primary{background:#FFCC00;color:#1B1B1B}.btn-primary:hover{background:#F2C200}
.btn-dark{background:#1B1B1B;color:#fff}.btn-dark:hover{background:#000}
.btn-ghost{background:#fff;color:#1B1B1B;border:1px solid #DDD8CF}.btn-ghost:hover{border-color:#1B1B1B}
.btn-danger{background:#fff;color:#B5502C;border:1px solid #B5502C}
.card{background:#fff;border:1px solid #DDD8CF;border-radius:4px}
.label-caps{font:700 12px "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#5E5953}
.input{min-height:44px;border:1px solid #CBC5BB;border-radius:4px;background:#fff;padding:0 .75rem}
.input:focus{outline:2px solid #1B1B1B;outline-offset:1px}
.badge{display:inline-block;padding:2px 8px;border-radius:2px;font:600 12px Barlow,sans-serif}
.badge-draft{background:#EFECE6;color:#36332F}.badge-sent{background:#FFF3B8;color:#5C4900}
.badge-won{background:#E3EFDD;color:#1F5A22}.badge-lost{background:#F6E3DC;color:#7A3219}
.money{font-family:"Barlow Condensed",sans-serif;font-weight:800;font-variant-numeric:tabular-nums}
```

Use `.btn-primary` for the one main action per screen (New Project, Save, Generate Quotation).
Everything else `.btn-ghost` or `.btn-dark`. Delete buttons `.btn-danger`.

## 6. Step 4: screen by screen

**Dashboard** (`renderDashboard()` in `assets/js/app.js` builds most of it):
- Welcome banner: title "YOUR ESTIMATES" (Barlow Condensed, uppercase), one line under it with the
  active project. Actions: `+ New estimate` (btn-primary), `Upload drawing` (btn-ghost).
  Remove the purple "Contractor Bid" button colour (use btn-ghost).
- KPI cards (5): label `.label-caps`, value `.money` 32 px ink. "Estimated project value" card gets
  ink background with the number in tape yellow.
- Quick-action tiles: remove emoji icons; use simple stroke SVG icons in ink.
- "Estimate Cost Distribution" bars: materials ink, labour tape `#FFCC00`, equipment/profit concrete `#8A847C`.
  Remove the "ACI 318 / Eurocode / 1.54 dry factor / PWA cache" box (developer detail).

**Projects**: table/cards with project name (600), client and type in concrete, value `.money`,
status `.badge-*`. Row actions as icon buttons with `aria-label`.
Also make "Client Name" optional in the project form (remove `required` and the `*` in
`index.html` around `projFormClient`); home builders have no client.

**Takeoff Tools** (`#view-takeoffs`, tabs `#tab-concrete`, `#tab-framing`, `#tab-paint`, `#tab-bid`):
- Tab bar: underline style, active tab ink text with 3 px tape-yellow underline.
- Inputs: `.input`, unit badge on the right inside the field in concrete.
- Result panel: ink card, big totals `.money` in tape yellow, secondary lines in `#C9C4BC`.

**Drawing Takeoff**: toolbar buttons `.btn-ghost`, active tool `.btn-dark`. Canvas area paper
background with 1 px line border.

**BOQ**: table header ink background with white Barlow Condensed uppercase labels; item no. in
IBM Plex Mono; amounts right aligned, tabular. Division filter as `.input`.

**Quotations** (`assets/js/quotations.js` -> `render()` builds the preview):
- Preview looks like the PDF: white page, "QUOTATION" in rust Barlow Condensed 28 px, company logo
  placeholder top-left, totals block with ink background and tape-yellow total.
- Check print (`printProposal()` / Export PDF) still gives one clean page, black text on white.

**Materials / Labour / Suppliers**: same table style as BOQ. Inline price edit fields `.input`.

**Get the App**: already uses the new colours; switch card radius to 4 px and buttons to the
shared classes.

**Settings / Regional / Help**: cards with `.label-caps` section titles; no other special treatment.

## 7. Step 5: polish and checks

- Remove leftover `shadow-*`, `backdrop-blur-*`, gradients and `animate-pulse` dots.
- Search for remaining colourful classes and decide case by case:
  `grep -oE "(bg|text|border)-(purple|indigo|violet|sky|cyan|teal|emerald|rose)-[0-9]+" index.html assets/js/*.js | sort | uniq -c`
  Map success to site green, danger to rust, everything else to ink/concrete.
- Accessibility: every icon-only button has `aria-label`; text contrast at least 4.5:1;
  focus outline visible; touch targets 44 px.
- Phone (390 px): no sideways scrolling on any screen, bottom bar does not cover the last row.
- Offline: load once, turn network off, reload; styles and fonts fall back cleanly.
- Bump the service worker cache name in `sw.js` (`plinthwise-v2.7`) and the `?v=` in the
  `navigator.serviceWorker.register('./sw.js?v=..')` call so installed users get the new look.

## 8. Ship

```bash
npm run build:css
npm test
git add -A && git commit -m "Site Tape redesign"
git push origin main            # updates https://heyshahid.github.io/Plinthwise/
gh workflow run apps.yml -R heyshahid/Plinthwise -f tag=v2.7.0   # rebuilds Android, Windows, macOS
```
Also bump `"version"` in `package.json` and `desktop/package.json` to 2.7.0 before tagging.
