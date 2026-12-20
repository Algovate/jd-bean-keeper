function renderDigest(s) {
  const L = [];
  L.push(`# 京东每日摘要 · ${s.date}`);
  L.push('');
  const label = s.status === 'success' ? '成功' : s.status === 'partial' ? '部分完成' : '失败';
  L.push(`运行结果：**${label}**`);
  L.push('');
  L.push(`- 京豆余额：**${s.accountAfter ?? s.beanPage?.balance ?? '未知'}**（本次任务收益 ${(s.accountAfter ?? 0) - (s.accountBefore ?? 0)}）`);
  if (s.sign) L.push(`- 签到：${s.sign.completionFlag ? '已完成' : '未完成'}（连签 ${s.sign.signedInDays} 天）`);
  if (s.tasks && s.tasks.length) {
    L.push(`- 今日任务：**${s.tasks.filter((t) => t.completed).length}/${s.tasks.length}** 已完成`);
  }
  if (s.pendingReviews && !s.pendingReviews.error) {
    L.push(`- 待评价：**${s.pendingReviews.commentCount}** 件；待晒单：**${s.pendingReviews.showOrderCount}** 件（仅统计，不自动代写）`);
  }
  if (s.orderCounts) {
    L.push(`- 订单待办：待付款 ${s.orderCounts.pendingPay ?? '-'}，待收货 ${s.orderCounts.pendingReceive ?? '-'}，退款/售后 ${s.orderCounts.afterSale ?? '-'}`);
  }
  if (s.beanExpiry && !s.beanExpiry.error) {
    const points = (s.beanExpiry.next || []).map((x) => `${x.date} ${x.amount}个`).join('，');
    L.push(`- 京豆到期：**${s.beanExpiry.total}** 个将要过期${points ? `（最近：${points}）` : ''}`);
  } else if (s.beanExpiry?.error) {
    L.push('- 京豆到期：巡检失败（详见运行日志）');
  }
  if (s.coupons && !s.coupons.error) {
    L.push(`- 优惠券：**${s.coupons.within3d}** 张将在 3 天内到期（今天到期 ${s.coupons.currentDayCount} 张；24 小时内 ${s.coupons.within24h} 张）`);
    for (const c of s.coupons.upcoming || []) {
      L.push(`  - ${c.value} / ${c.limit} — ${c.expiresLabel} 到期 — ${c.scope || '见券详情'}`);
    }
  } else if (s.coupons?.error) {
    L.push('- 优惠券：巡检失败（详见运行日志）');
  }
  if (s.priceProtection && !s.priceProtection.error) {
    L.push(`- 价格保护：检查 ${s.priceProtection.checkedCount} 个订单商品，**${s.priceProtection.canApplyCount}** 个页面显示可“申请价保”（只读巡检，未自动提交）`);
    for (const x of s.priceProtection.canApply || []) {
      L.push(`  - 订单 ${x.orderId}（${x.date}）：${x.name} ￥${x.price}`);
    }
  } else if (s.priceProtection?.error) {
    L.push('- 价格保护：巡检失败（详见运行日志）');
  }
  if (s.manualCollect && !s.manualCollect.error) {
    L.push(`- 购物返豆：有 ${s.manualCollect.pending} 个待领取订单，已领取 ${s.manualCollect.claimedBeans} 京豆`);
  }
  if (s.errors?.length) {
    L.push('');
    L.push('错误信息：');
    for (const e of s.errors) L.push(`- ${String(e).split('\n')[0]}`);
  }
  return L.join('\n') + '\n';
}

export { renderDigest };
