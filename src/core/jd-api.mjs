// Install a small page-context wrapper around the exact JD request-signing SDK
// the page itself uses (window.PSign + window.SHA256). This lets us call the
// same pc_interact_* endpoints as the sign-center drawer with valid h5st.
async function installJdApi(page) {
  await page.evaluate(() => {
    window.__jdDailyApi = async function (method, params) {
      const functionId = params.functionId;
      const appid = params.appid || 'pc_home_page';
      const body = params.body == null ? {} : params.body;

      let uuid = '-1';
      const m = document.cookie.match(/(?:^|;\s*)__jda=([^;]*)/);
      if (m) {
        const bits = m[1].split('.');
        if (bits[1]) uuid = bits[1];
      }

      const g = { client: 'pc', clientVersion: '1.0.0', t: Date.now(), uuid, functionId, appid, body };
      const signInput = {};
      for (const k of ['functionId', 'appid', 'body', 'client', 'clientVersion', 'sign', 't', 'jsonp']) {
        if (k in g) {
          signInput[k] = k === 'body' ? window.SHA256(JSON.stringify(g.body ?? {})) : String(g[k] ?? '');
        }
      }

      let h5st = '';
      const signed = await window.PSign.sign(signInput);
      if (signed && signed.h5st) h5st = signed.h5st;

      let eid = '';
      try {
        eid = await new Promise((resolve) => {
          let done = false;
          const finish = (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v || ''); } };
          const timer = setTimeout(() => finish(''), 2000);
          try { window.getJsToken((o) => finish(o && o.jsToken)); } catch (_) { finish(''); }
        });
      } catch (_) {}

      const P = { ...g, body: JSON.stringify(g.body ?? {}), h5st, 'x-api-eid-token': eid, loginType: 3 };
      const url = 'https://api.m.jd.com/api?' + new URLSearchParams(P).toString();

      let r = null;
      let lastErr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try { r = await fetch(url, { method, credentials: 'include' }); lastErr = null; break; }
        catch (e) { lastErr = e; if (attempt === 0) await new Promise((x) => setTimeout(x, 600)); }
      }
      if (!r) throw lastErr || new Error('JD API fetch failed');
      const text = await r.text();
      try { return JSON.parse(text); }
      catch (_) { throw new Error(`JD API returned non-JSON (${r.status}): ${text.slice(0, 160)}`); }
    };
  });
}

async function rawHomeApi(page, functionId, body) {
  return page.evaluate(({ functionId, body }) =>
    window.__jdDailyApi('POST', { functionId, appid: 'pc_home_page', body }),
  { functionId, body });
}

function isSuccess(res) {
  return !!res && res.code === 0 && (res.subCode === undefined || res.subCode === 0) && res.data !== undefined && res.data !== null;
}

async function homeApi(page, functionId, body) {
  const res = await rawHomeApi(page, functionId, body);
  if (!isSuccess(res)) {
    const msg = (res && (res.message || res.msg)) || 'empty response';
    const err = new Error(`jd ${functionId} failed: ${msg} (code=${res && res.code}, subCode=${res && res.subCode})`);
    err.jdCode = res && res.subCode;
    err.jdMessage = msg;
    if (res && (res.subCode === 100 || /登录/.test(msg))) err.code = 'LOGIN_REQUIRED';
    throw err;
  }
  return res.data;
}

async function rawBeanApi(page, functionId, body) {
  return page.evaluate(({ functionId, body }) =>
    window.__jdDailyApi('POST', { functionId, appid: 'asset-h5', body }),
  { functionId, body });
}

function beanSuccess(res) {
  return !!res && (res.code === '0000' || res.code === '0001');
}

export { installJdApi, rawHomeApi, isSuccess, homeApi, rawBeanApi, beanSuccess };
