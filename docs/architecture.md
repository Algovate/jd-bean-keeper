# Architecture

## Layers

```text
bin/jd-bean-keeper
  ├─ single-instance lock + log
  ├─ make bootstrap (absolute file:// import)
  └─ ego-browser nodejs  ──▶  src/cli.mjs  ──▶  src/run.mjs
                                                   │
               ┌───────────────────────────────────┼───────────────────────────────────┐
               ▼                                   ▼                                   ▼
       src/core/jd-api.mjs                 src/features/*                       ~/.local/state/jd-bean-keeper/reports: digest
       page-context PSign wrapper          beans, coupons, price-protection,     ~/.local/state/jd-bean-keeper/logs: JSONL + text
                                           order-summary                         macOS notification
```

## Modules

| Path | Responsibility |
| --- | --- |
| `src/run.mjs` | One daily run: sign in, finish tasks, collect read-only data, build the digest, close the ego task space |
| `src/core/jd-api.mjs` | Injects a page-context wrapper around `window.PSign` / `window.SHA256` and exposes `homeApi` / `rawBeanApi` |
| `src/core/time.mjs` | Asia/Shanghai date formatting and coupon expiry parsing |
| `src/core/report.mjs` | Render the Markdown digest from the saved JSON summary |
| `src/core/notify.mjs` | macOS notification via `osascript` |
| `src/features/beans.mjs` | Task summaries, task item selection, timed browser visit |
| `src/features/coupons.mjs` | Paginated coupon page reading and expiry grouping |
| `src/features/price-protection.mjs` | Read-only parsing of the price-protection page; never clicks 申请价保 |
| `src/features/order-summary.mjs` | Reads the four order counters from the home order card |
| `src/config.mjs` | Loads `config.local.json` over safe defaults |

## Daily flow

1. Visit `bean.jd.com/myJingBean/list` and wait for its own PC sign-in request to finish.
2. Visit `home.jd.com`, install the page-context API wrapper, query the sign-center detail.
3. If not signed, call `pc_interact_doSign` (new drawer source first, legacy source as fallback) and re-read.
4. For each unfinished sign-center assignment: call `pc_interact_doInteractiveAssignment` with `actionType: 1`, open the configured JD page in a separate tab for about 6.5 s, validate with `actionType: 0`, then re-read the task list. This mirrors the UI's state machine and makes retries safe.
5. Read pending reviews, bean-expiry details, home order counters, coupon pages and the price-protection page. Price protection is always read-only.
6. Write a Markdown digest and JSONL summary; optionally send a one-line macOS notification.

## Safety boundaries

- Credentials live only in the ego-browser profile. The project never exports or logs cookies.
- Requests are signed by the same `window.PSign` object the JD page itself uses.
- No payment, order creation, receipt confirmation, return, or user-generated content submission exists in the code.
- `collectPriceProtection` reads DOM state only; it does not call `orderApply`.
- Optional collectors are wrapped in feature-level `try/catch`, so a markup change cannot corrupt sign-in state.
- A command/control challenge or expired login stops the run; there is no bypass path.

## Runtime data

Everything personal is confined to `~/.local/state/jd-bean-keeper/`, outside the checkout:

```text
~/.local/state/jd-bean-keeper/logs/jd-daily-<date>-<time>.log   # detailed run log
~/.local/state/jd-bean-keeper/logs/launchd.log                  # launcher + all output
~/.local/state/jd-bean-keeper/logs/runs.jsonl                   # structured history
~/.local/state/jd-bean-keeper/reports/latest.md                 # latest digest
~/.local/state/jd-bean-keeper/reports/<date>.md                 # digest by day
```

`config.local.json`, legacy `logs/` and `reports/` are gitignored. The runtime state directory is outside the repository entirely. Before opening an issue, redact order IDs, product names, balances and account details.

## Why ego-browser instead of raw HTTP?

JD's request signing (`h5st`) depends on the page's `PSign` runtime and browser context. Reusing the logged-in browser page is simpler, less brittle and avoids exporting cookies. The tradeoff is that the project needs ego-browser and cannot run in a plain headless HTTP environment.
