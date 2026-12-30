# Changelog

## Unreleased

- Avoid Chrome's local-network permission prompt during the "浏览点击商品" task by using timed validation for `item.jd.com` pages.
- Handle tasks such as "浏览年度账单" that disappear from the list after successful validation.
- Move the default daily schedule to 07:30 Asia/Shanghai.

## 0.1.1 - 2026-12-20

- Fix global npm install path resolution when invoked through npm's `.bin` symlink.

## 0.1.0 - 2026-12-20

- Initial publishable layout.
- Daily sign-in, sign-center tasks, shopping-rebate claim and PC sign-in.
- Read-only coupon-expiry, bean-expiry, order-todo and price-protection inspection.
- Markdown daily digest and macOS notification.
- macOS LaunchAgent installer, configurable browser profile, tests and docs.
- Published to npm as `jd-bean-keeper` and hosted at `algovate/jd-bean-keeper`.
