async function collectOrderCounts(page) {
  const raw = await page.evaluate(() => {
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const containers = [...document.querySelectorAll('div')].filter((e) => {
      const t = e.innerText || '';
      return t.includes('待付款') && t.includes('待收货') && t.includes('退款/售后') && t.length < 300;
    }).sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
    const box = containers[0];
    if (!box) return null;
    const anchors = [...box.querySelectorAll('a')];
    const read = (label) => {
      const a = anchors.find((x) => (x.innerText || '').includes(label));
      if (!a) return null;
      const n = a.querySelector('[class*="statusNumber"]');
      return n ? (Number((n.innerText || '').trim()) || 0) : 0;
    };
    return {
      待付款: read('待付款'),
      待收货: read('待收货'),
      待评价: read('待评价'),
      退款售后: read('退款/售后'),
    };
  });
  if (!raw) return null;
  return {
    pendingPay: raw['待付款'],
    pendingReceive: raw['待收货'],
    pendingReview: raw['待评价'],
    afterSale: raw['退款售后'],
  };
}

export { collectOrderCounts };
