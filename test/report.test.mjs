import test from 'node:test';
import assert from 'node:assert/strict';

import { renderDigest } from '../src/core/report.mjs';

function sampleSummary() {
  return {
    date: '2026-12-20',
    status: 'success',
    accountBefore: 100,
    accountAfter: 106,
    sign: { completionFlag: true, signedInDays: 1 },
    tasks: [{ completed: true }, { completed: false }],
    pendingReviews: { commentCount: 3, showOrderCount: 1 },
    orderCounts: { pendingPay: 0, pendingReceive: 2, afterSale: 0 },
    beanExpiry: { total: 10, next: [{ date: '2027-03-05', amount: 4 }] },
    coupons: {
      within3d: 9,
      currentDayCount: 8,
      within24h: 8,
      upcoming: [
        { value: '¥ 5 东券', limit: '满16可用', expiresLabel: '12-20 23:59', scope: '部分生鲜' },
      ],
    },
    priceProtection: {
      checkedCount: 8,
      canApplyCount: 1,
      canApply: [{ orderId: '123', date: '2026-12-19', name: '测试商品', price: '10.00' }],
    },
    manualCollect: { pending: 0, claimedBeans: 0 },
    errors: [],
  };
}

test('digest includes the core daily counters and actionable reminders', () => {
  const md = renderDigest(sampleSummary());
  assert.match(md, /# 京东每日摘要 · 2026-12-20/);
  assert.match(md, /运行结果：\*\*成功\*\*/);
  assert.match(md, /京豆余额：\*\*106\*\*/);
  assert.match(md, /今日任务：\*\*1\/2\*\*/);
  assert.match(md, /待评价：\*\*3\*\* 件；待晒单：\*\*1\*\* 件/);
  assert.match(md, /优惠券：\*\*9\*\* 张将在 3 天内到期/);
  assert.match(md, /价格保护：检查 8 个订单商品，\*\*1\*\* 个/);
  assert.match(md, /测试商品/);
});

test('digest renders a feature error without throwing', () => {
  const s = sampleSummary();
  s.status = 'partial';
  s.coupons = { error: 'page moved' };
  s.priceProtection = { error: 'page moved' };
  const md = renderDigest(s);
  assert.match(md, /运行结果：\*\*部分完成\*\*/);
  assert.match(md, /优惠券：巡检失败/);
  assert.match(md, /价格保护：巡检失败/);
});

test('digest handles minimal summary without optional features', () => {
  const md = renderDigest({ date: '2026-12-21', status: 'success', tasks: [] });
  assert.match(md, /京豆余额：\*\*未知\*\*/);
  assert.doesNotMatch(md, /undefined/);
});
