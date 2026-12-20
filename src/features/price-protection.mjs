async function readPriceProtectionPage(page) {
  return page.evaluate(() => {
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const trs = [...document.querySelectorAll('tr.tr-th, tr.co-th')];
    const items = [];
    let current = { orderId: '', date: '' };

    for (const tr of trs) {
      if (tr.classList.contains('tr-th')) {
        const text = norm(tr.innerText);
        current = {
          orderId: (text.match(/订单号[:：]\s*(\d+)/) || [])[1] || '',
          date: norm(tr.querySelector('.time')?.innerText),
        };
        continue;
      }
      const td = tr.querySelector('td[orderid]');
      const btn = tr.querySelector('a[id^="applyBT_"]');
      const text = norm(tr.innerText);
      const detail = norm(
        tr.querySelector('.show-detail')?.innerText ||
        tr.querySelector('[class*="applyResult"]')?.innerText ||
        tr.querySelector('.status')?.innerText,
      );
      let disabled = !btn;
      if (btn) {
        const st = window.getComputedStyle(btn);
        disabled = /cursor:\s*default/i.test(btn.getAttribute('style') || '') ||
          st.cursor === 'default' ||
          /已超过价保周期|不支持/.test(text);
      }
      items.push({
        orderId: current.orderId || td?.getAttribute('orderid') || '',
        date: current.date,
        skuId: td?.getAttribute('skuid') || '',
        name: norm(tr.querySelector('.p-name')?.innerText),
        price: (text.match(/￥\s*([\d.]+)/) || [])[1] || '',
        quantity: norm(tr.querySelector('.count')?.innerText),
        canApply: !!btn && !disabled,
        note: detail || (disabled ? '不可申请' : ''),
      });
    }

    const nextEl = [...document.querySelectorAll('a')].find((a) => /下一页/.test(norm(a.innerText)));
    const next = nextEl && /^https?:/i.test(nextEl.href) ? nextEl.href : null;
    return { items, next, title: document.title, url: location.href };
  });
}

async function collectPriceProtection(page) {
  const seen = new Set();
  const all = [];
  let url = 'https://pcsitepp-fm.jd.com/';
  let pagesScanned = 0;
  const visited = new Set();

  for (let i = 0; i < 6 && url && !visited.has(url); i++) {
    visited.add(url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    try { await page.waitForSelector('tr.co-th', { timeout: 5000 }); } catch (_) {}
    const pageData = await readPriceProtectionPage(page);
    pagesScanned += 1;
    for (const item of pageData.items) {
      const key = `${item.orderId}|${item.skuId}|${item.name}`;
      if (!seen.has(key)) { seen.add(key); all.push(item); }
    }
    url = pageData.next;
  }

  const canApply = all.filter((x) => x.canApply);
  return {
    pagesScanned,
    checkedCount: all.length,
    canApplyCount: canApply.length,
    // Read-only: do NOT submit any price-protection application here.
    canApply: canApply.slice(0, 8).map((x) => ({
      orderId: x.orderId,
      date: x.date,
      name: x.name.slice(0, 80),
      price: x.price,
      quantity: x.quantity,
    })),
    statusCounts: {
      expired: all.filter((x) => /已超过价保周期/.test(x.note + ' ' + x.name)).length,
      unsupported: all.filter((x) => /不支持/.test(x.note) && !x.canApply).length,
    },
  };
}

export { collectPriceProtection };
