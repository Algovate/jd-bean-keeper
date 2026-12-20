function shanghaiParts(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(d);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return p;
}

function shanghaiDateOfMs(ms) {
  const p = shanghaiParts(new Date(ms));
  return `${p.year}-${p.month}-${p.day}`;
}

function shanghaiTimeOfMs(ms) {
  const p = shanghaiParts(new Date(ms));
  return `${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function parseCouponEndMs(timeText) {
  // Examples: 2026.12.20-2026.12.20 / 2026.11.30 20:00-2026.12.31 19:59
  const m = String(timeText || '').match(
    /(\d{4})\.(\d{1,2})\.(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?\s*-\s*(\d{4})\.(\d{1,2})\.(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/,
  );
  if (!m) return null;
  const hasTime = m[9] !== undefined;
  const hh = hasTime ? m[9].padStart(2, '0') : '23';
  const mm = hasTime ? m[10].padStart(2, '0') : '59';
  const ss = hasTime ? '00' : '59';
  const iso = `${m[6]}-${m[7].padStart(2, '0')}-${m[8].padStart(2, '0')}T${hh}:${mm}:${ss}+08:00`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export { shanghaiParts, shanghaiDateOfMs, shanghaiTimeOfMs, parseCouponEndMs };
