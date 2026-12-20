# Contributing

Thanks for taking a look.

1. Use Node.js 20+ and run `npm test`.
2. Keep browser-API selectors in the `src/features/*` modules.
3. Never commit cookies, tokens, account names, order numbers, real reports or logs.
4. Do not add features that bypass captchas/risk controls, auto-pay, auto-confirm receipt, or submit fabricated reviews.

For browser flows, describe the observed page state and the exact fallback in the PR. JD pages change often, so graceful feature-level errors are preferred over crashing the whole run.
