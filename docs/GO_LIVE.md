# Going live with Paddle

Everything in the app is ready. When Paddle approves the live account, these are the only steps left.
The Free plan limits switch on by themselves in step 5; nothing else in the code changes.

| # | Who | Where | What |
|---|---|---|---|
| 1 | Shahid | Paddle **live** → Developer tools → Authentication | Make a **client-side token** (starts `live_`). Make an **API key** with *Customer portal sessions: write* and *Customers: read*. |
| 2 | Shahid | Paddle live → Developer tools → Notifications | New destination: `https://gxprkmawrieksbdnrstd.supabase.co/functions/v1/paddle-webhook`, events `subscription.*`. Copy its secret. |
| 3 | Shahid | Paddle live → Checkout → Website approval | Approve `plinthwise.zotirlabs.com`. |
| 4 | Shahid | Supabase → plinthwise-app → Edge Functions → Secrets | Set `PADDLE_WEBHOOK_SECRET` (live secret from step 2), `PADDLE_API_KEY` (live key from step 1), `PADDLE_ENV` = `production`. Never paste these in chat. |
| 5 | Shahid (Claude gives the exact lines) | `.github/workflows/pages.yml`, under `VITE_SUPABASE_PUBLISHABLE_KEY` | Add four lines: `VITE_PADDLE_ENV: production`, `VITE_PADDLE_CLIENT_TOKEN: live_…`, `VITE_PADDLE_PRICE_MONTHLY: pri_01m9b3facnawnejry3aesbhnrn`, `VITE_PADDLE_PRICE_YEARLY: pri_01m9b3gnk9e5ahzsz5ts5akjw5`. Claude's remote tools cannot write this file. |
| 6 | Shahid | PowerShell | `cd D:\Projects\Plinthwise` then `git push origin main`. |
| 7 | Both | plinthwise.zotirlabs.com/pricing | Buy Pro once with a real card, check "You are on Pro", then refund it in Paddle. |

## What turns on in step 5
- Free: up to 3 active projects; a small "Made with Plinthwise Free" mark on quotes; no client Accept link; no Excel export.
- Pro: no limits.
- Code: `apps/web/src/limits.ts` (`LIMITS_ON` follows `VITE_PADDLE_ENV`).

## Live IDs (read from Paddle; check again before step 5)
- Seller ID 498363
- Product Plinthwise Pro `pro_01m9b3bh1w422da0psr2x7zay5`
- Monthly `pri_01m9b3facnawnejry3aesbhnrn` (USD 8.00)
- Yearly `pri_01m9b3gnk9e5ahzsz5ts5akjw5` (USD 80.00)
