import { shanghaiDateOfMs, shanghaiTimeOfMs, parseCouponEndMs } from '../core/time.mjs';

async function readCouponPage(page) {
  return page.evaluate(() => {
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const items = [...document.querySelectorAll('.coupon-item')]
      .filter((e) => e.offsetParent !== null)
      .map((e) => {
        const q = (sel) => norm(e.querySelector(sel)?.innerText);
        const rangeItems = [...e.querySelectorAll('.range-item')].map((x) => norm(x.innerText));
        const scopeLine = rangeItems.find((x) => /^限品类/.test(x)) || '';
        const rangeText = norm(e.querySelector('.c-range')?.innerText);
        return {
          num: (rangeText.match(/券编号[:：]\s*(\d+)/) || [])[1] || '',
          value: q('.c-price'),
          limit: q('.c-limit'),
          time: q('.c-time'),
          scope: scopeLine.replace(/^限品类\s*[:：]\s*/, '').slice(0, 60),
        };
      })
      .filter((x) => x.num && x.time);
    const nextEl = [...document.querySelectorAll('a')].find((a) => /下一页/.test(norm(a.innerText)));
    const next = nextEl && /^https?:/i.test(nextEl.href) ? nextEl.href : null;
    const countMatch = document.body.innerText.match(/优惠券\s*[（(](\d+)[）)]/);
    return {
      items,
      next,
      uiCount: countMatch ? Number(countMatch[1]) : null,
      title: document.title,
      url: location.href,
    };
  });
}

async function collectCoupons(page, { dateKey, now = Date.now() } = {}) {
  const coupons = [];
  const seen = new Set();
  const visited = new Set();
  let url = 'https://quan.jd.com/user_quan.action';
  let pagesScanned = 0;
  let uiCount = null;

  for (let i = 0; i < 8 && url && !visited.has(url); i++) {
    visited.add(url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(800);
    try { await page.waitForSelector('.coupon-item', { timeout: 5000 }); } catch (_) {}
    await page.waitForTimeout(600);
    const pageData = await readCouponPage(page);
    pagesScanned += 1;
    if (pageData.uiCount != null) uiCount = pageData.uiCount;
    for (const c of pageData.items) {
      if (!seen.has(c.num)) {
        seen.add(c.num);
        coupons.push(c);
      }
    }
    url = pageData.next;
  }

  const parsed = coupons
    .map((c) => ({ ...c, endMs: parseCouponEndMs(c.time) }))
    .filter((c) => c.endMs != null && c.endMs > now)
    .sort((a, b) => a.endMs - b.endMs);
  const soon = parsed.filter((c) => c.endMs - now <= 3 * 24 * 60 * 60 * 1000);
  const within24h = parsed.filter((c) => c.endMs - now <= 24 * 60 * 60 * 1000);
  const todayCount = parsed.filter((c) => shanghaiDateOfMs(c.endMs) === dateKey).length;

  return {
    pagesScanned,
    parsedCount: coupons.length,
    uiCount,
    within24h: within24h.length,
    within3d: soon.length,
    currentDayCount: todayCount,
    upcoming: soon.slice(0, 6).map((c) => ({
      value: c.value,
      limit: c.limit,
      time: c.time,
      scope: c.scope,
      num: c.num,
      expiresAt: new Date(c.endMs).toISOString(),
      expiresLabel: shanghaiTimeOfMs(c.endMs),
    })),
  };
}

export { collectCoupons };
