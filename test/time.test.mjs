import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseCouponEndMs,
  shanghaiDateOfMs,
  shanghaiTimeOfMs,
} from '../src/core/time.mjs';

test('coupon date-only range expires at end of day Asia/Shanghai', () => {
  assert.equal(
    parseCouponEndMs('2026.12.20-2026.12.20'),
    Date.parse('2026-12-20T23:59:59+08:00'),
  );
});

test('coupon range with explicit times uses the end time', () => {
  assert.equal(
    parseCouponEndMs('2026.11.30 20:00-2026.12.31 19:59'),
    Date.parse('2026-12-31T19:59:00+08:00'),
  );
});

test('invalid coupon time is rejected', () => {
  assert.equal(parseCouponEndMs('not a date'), null);
  assert.equal(parseCouponEndMs(''), null);
});

test('bean expiry timestamps are rendered in Asia/Shanghai', () => {
  assert.equal(shanghaiDateOfMs(Date.parse('2027-03-05T03:00:00+08:00')), '2027-03-05');
  assert.equal(shanghaiDateOfMs(Date.parse('2026-12-20T15:59:59Z')), '2026-12-20');
  assert.equal(shanghaiTimeOfMs(Date.parse('2026-12-20T15:59:59Z')), '12-20 23:59');
});
