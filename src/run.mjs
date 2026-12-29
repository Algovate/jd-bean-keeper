// One daily run: sign in, finish tasks, then collect read-only summaries.
import fs from 'node:fs/promises';
import path from 'node:path';

import { loadConfig, STATE_DIR } from './config.mjs';
import { shanghaiParts, shanghaiDateOfMs } from './core/time.mjs';
import { renderDigest } from './core/report.mjs';
import { sendMacNotification } from './core/notify.mjs';
import { installJdApi, homeApi, rawBeanApi, beanSuccess } from './core/jd-api.mjs';
import { taskSummary, chooseTaskItem, browseInVisitor } from './features/beans.mjs';
import { collectCoupons } from './features/coupons.mjs';
import { collectPriceProtection } from './features/price-protection.mjs';
import { collectOrderCounts } from './features/order-summary.mjs';

const HOME_URL = 'https://home.jd.com/';
const BEAN_URL = 'https://bean.jd.com/myJingBean/list';
const BROWSE_WAIT_MS = 6500; // JD asks for 5 seconds; leave a margin

export async function runDaily({ rootDir }) {
  if (!rootDir) throw new Error('runDaily: rootDir is required');
  const config = await loadConfig(rootDir);
  const profileName = config.profileName;
  const logDir = path.join(STATE_DIR, 'logs');
  const reportDir = path.join(STATE_DIR, 'reports');
  const stamp = shanghaiParts();
  const dateKey = `${stamp.year}-${stamp.month}-${stamp.day}`;
  const runTime = `${stamp.hour}${stamp.minute}${stamp.second}`;
  const logLines = [];
  const summary = {
    date: dateKey,
    startedAt: new Date().toISOString(),
    status: 'running',
    sign: null,
    tasks: [],
    manualCollect: null,
    pendingReviews: null,
    beanExpiry: null,
    orderCounts: null,
    coupons: null,
    priceProtection: null,
    accountBefore: null,
    accountAfter: null,
    errors: [],
  };

  function log(...args) {
    const line = args.map((v) => typeof v === 'string' ? v : JSON.stringify(v)).join(' ');
    logLines.push(line);
    console.log(line);
  }

  async function flushLog() {
    await fs.mkdir(logDir, { recursive: true });
    await fs.writeFile(path.join(logDir, `jd-daily-${dateKey}-${runTime}.log`), logLines.join('\n') + '\n', 'utf8');
    await fs.appendFile(path.join(logDir, 'runs.jsonl'), JSON.stringify(summary) + '\n', 'utf8');
  }

let taskSpace = null;
let visitor = null;

try {
  await fs.mkdir(logDir, { recursive: true });
  log(`=== JD daily beans run ${dateKey} ${stamp.hour}:${stamp.minute}:${stamp.second} Asia/Shanghai ===`);

  const allProfiles = await profiles();
  const profile = allProfiles.find((x) => x.name === profileName) || allProfiles.find((x) => x.id === 'Profile 1');
  if (!profile) throw new Error(`找不到已登录的 ego 浏览器配置 "${profileName}"。请先从 Chrome 导入该配置。`);
  log(`Browser profile: ${profile.name} (${profile.id})`);

  // Use a fresh space for every run. It may be retried safely because all actions
  // re-read current JD task state first and only finish outstanding items.
  const spaceName = `jd-daily-${dateKey}-${runTime}`;
  taskSpace = await createTaskSpace(spaceName, { profileId: profile.id });
  const page = taskSpace.page('p1');

  // 1) "我的京豆" page. The page's own script performs the daily sign-in on load.
  log('Opening bean.jd.com (daily sign-in page)...');
  await page.goto(BEAN_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  // Give the page's own pc_interact_sign_execute request time to finish before
  // navigating away. (A fallback pc_interact_doSign is still tried below.)
  await page.waitForTimeout(4000);
  const beanPageState = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    balance: (document.querySelector('.my-card-bean-num')?.innerText || '').replace(/\s+/g, ' ').trim(),
    signPanel: (document.querySelector('#mybean-sign')?.innerText || '').replace(/\s+/g, ' ').trim(),
    hasLogout: [...document.querySelectorAll('a')].some((a) => /退出/.test(a.innerText || '')),
  }));
  log('Bean page:', beanPageState);
  if (/passport\.jd\.com|login\.jd\.com/i.test(beanPageState.url) || /欢迎登录|请先登录/.test(beanPageState.title + beanPageState.signPanel)) {
    const e = new Error(`京东登录已失效：请在 ego 浏览器的 ${profileName} 配置中重新登录京东`);
    e.code = 'LOGIN_REQUIRED';
    throw e;
  }
  summary.beanPage = beanPageState;

  // 2) "签到中心" on home.jd.com. This is where 签到 + 今日任务 live.
  log('Opening home.jd.com sign center APIs...');
  await page.goto(HOME_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => !!(window.PSign && window.SHA256 && window.getJsToken), undefined, { timeout: 30000 });
  await installJdApi(page);

  let signDetail = await homeApi(page, 'pc_interact_querySignDetail', { source: 'myjd' });
  const todayReward = () => {
    const day = (signDetail.signInfoPeerDayList || []).find((d) => d.currentDay === 1) ||
                (signDetail.signInfoPeerDayList || []).find((d) => d.signStatus === 1);
    return day && day.rewardInfo ? Number(day.rewardInfo.quantity) || 0 : 0;
  };
  const signAlreadyDone = !!signDetail.completionFlag;
  log(`Sign before: completionFlag=${signDetail.completionFlag}, signedInDays=${signDetail.signedInDays}, todayReward=${todayReward()}`);

  let doSignCalled = false;
  if (!signDetail.completionFlag) {
    log('Sign not done yet; calling pc_interact_doSign...');
    doSignCalled = true;
    let signRes = null;
    try {
      signRes = await homeApi(page, 'pc_interact_doSign', {
        itemId: signDetail.itemId,
        source: 'jingdou_channel',
        encryptAssignmentId: signDetail.encryptAssignmentId,
      });
      log('doSign response:', signRes);
    } catch (e1) {
      log(`doSign (jingdou_channel) failed: ${e1.message}`);
      try {
        signRes = await homeApi(page, 'pc_interact_doSign', {
          itemId: signDetail.itemId,
          source: 'myjd',
        });
        log('legacy myjd doSign response:', signRes);
      } catch (e2) {
        log(`legacy myjd doSign also failed: ${e2.message}`);
      }
    }
    await page.waitForTimeout(1200);
    signDetail = await homeApi(page, 'pc_interact_querySignDetail', { source: 'myjd' });
  }

  const signedOk = !!signDetail.completionFlag;
  summary.sign = {
    alreadyDoneAfterBeanPage: signAlreadyDone,
    doSignCalled,
    completionFlag: signedOk,
    signedInDays: signDetail.signedInDays,
    signCycleDays: signDetail.signCycleDays,
    todayReward: todayReward(),
  };
  log(`Sign after: completionFlag=${signedOk}, signedInDays=${signDetail.signedInDays}, todayReward=${todayReward()}`);
  if (!signedOk) throw new Error('京东签到未能完成（登录状态正常，但 pc_interact_doSign 未成功）。');

  // 3) "今日任务": read live state, start each outstanding task, browse its
  //    linked page for >5s, then validate/claim it using the same API sequence
  //    the sign center uses (actionType 1 -> browse -> actionType 0).
  let beforeAcct = await homeApi(page, 'pc_interact_queryMyAccountInfo', {});
  summary.accountBefore = beforeAcct.jingDouTotalAmount;
  let taskData = await homeApi(page, 'pc_interact_queryInteractiveInfo', { source: 'myjd' });
  let tasks = taskData.assignmentDetailList || [];
  log('Tasks before:', JSON.stringify(taskSummary(tasks)));

  for (const initial of tasks) {
    let t = initial;
    const id = t.encryptAssignmentId;
    let guard = 0;
    const limit = Number(t.assignmentTimesLimit) || 0;

    while (!t.completionFlag && (Number(t.completionCnt) || 0) < limit && guard < limit + 1) {
      guard += 1;
      const item = chooseTaskItem(t);
      if (!item) { log(`  ${t.assignmentName}: no available item, skip`); break; }

      const args = {
        encryptAssignmentId: id,
        assignmentType: t.assignmentType,
        itemId: t.itemId || item.itemId,
        actionType: 1,
      };
      log(`  ${t.assignmentName}: start ${Number(t.completionCnt) || 0}/${limit} -> ${item.name}`);
      const startRes = await homeApi(page, 'pc_interact_doInteractiveAssignment', args);

      // Browse the same URL that the page would open with window.open.
      if (!visitor) visitor = await taskSpace.newPage();
      await browseInVisitor(visitor, page, item.url, { waitMs: BROWSE_WAIT_MS, log });

      const checkRes = await homeApi(page, 'pc_interact_doInteractiveAssignment', { ...args, actionType: 0 });
      const rewards = checkRes.successRewardList || [];
      log(`  ${t.assignmentName}: validation returned ${JSON.stringify(rewards)}`);

      // State is the source of truth; re-read after every attempt.
      await page.waitForTimeout(700 + Math.floor(Math.random() * 700));
      taskData = await homeApi(page, 'pc_interact_queryInteractiveInfo', { source: 'myjd' });
      const updated = (taskData.assignmentDetailList || []).find((x) => x.encryptAssignmentId === id);
      if (!updated) {
        // Some seasonal tasks (e.g. 浏览年度账单) disappear from the list
        // right after their final validation succeeds. Treat that as
        // completed instead of aborting the rest of the daily run.
        const nextCount = (Number(t.completionCnt) || 0) + 1;
        if (rewards.length > 0 || nextCount >= limit) {
          log(`  ${t.assignmentName}: disappeared after validation, treating as completed`);
          t = { ...t, completionCnt: nextCount, completionFlag: true };
          break;
        }
        throw new Error(`任务 ${t.assignmentName} 在刷新后消失`);
      }
      t = updated;
    }

    summary.tasks.push({
      name: t.assignmentName,
      completionCnt: t.completionCnt,
      limit: t.assignmentTimesLimit,
      completed: !!t.completionFlag,
      rewardEach: (t.rewardsList || []).reduce((a, x) => a + (Number(x.quantity) || 0), 0),
    });
    log(`  ${t.assignmentName}: ${t.completionFlag ? 'DONE' : 'STILL INCOMPLETE'} (${t.completionCnt}/${t.assignmentTimesLimit})`);
  }

  // 4) Other no-content "领取" entry on 我的京豆: 购物返豆 manual collect.
  //    PLUS accounts are usually auto-credited and return an empty list.
  try {
    let allOrders = [];
    for (let pageOffset = 0; pageOffset < 50; pageOffset += 5) {
      const r = await rawBeanApi(page, 'SHOP_BEAN_GET_MANUAL_COLLECT_ORDER_LIST', {
        pageOffset, pageSize: 5, data: { buId: 301, collectStatus: 0 },
      });
      if (!beanSuccess(r) || !r.data || !Array.isArray(r.data.data) || r.data.data.length === 0) break;
      allOrders = allOrders.concat(r.data.data);
      if (r.data.data.length < 5) break;
    }
    let claimedBeans = 0;
    if (allOrders.length) {
      const orderIdSet = allOrders.map((o) => o.orderId).filter(Boolean);
      const claim = await rawBeanApi(page, 'SHOP_BEAN_MANUAL_COLLECT_BEANS', {
        buId: 301, collectStatus: 0, channel: 1, orderIdSet,
      });
      if (beanSuccess(claim) && Array.isArray(claim.data)) {
        claimedBeans = claim.data.reduce((a, x) => a + (Number(x.orderJpeasNum) || 0), 0);
      }
      log(`购物返豆: found ${allOrders.length} pending order(s), claimed ${claimedBeans} beans`);
    } else {
      log('购物返豆: no manually-claimable orders (empty/manual collect list)');
    }
    summary.manualCollect = { pending: allOrders.length, claimedBeans };
  } catch (e) {
    log(`购物返豆 check skipped: ${e.message || e}`);
    summary.manualCollect = { error: String(e.message || e) };
  }

  // 4b) Read-only tally of 评价 / 晒单. Submitting these requires an original,
  //     truthful review plus real photos; JD's rule page explicitly excludes
  //     AIGC / copied / meaningless reviews from bean rewards. So only record
  //     the pending count here; do not post reviews automatically.
  try {
    const c = await rawBeanApi(page, 'BEAN_USER_COMMONT_ORDER', {});
    if (beanSuccess(c) && c.data) {
      summary.pendingReviews = {
        commentCount: Number(c.data.commentCount) || 0,
        showOrderCount: Number(c.data.showOrderCount) || 0,
      };
      log(`评价晒单（仅统计，不自动代写）: 待评价 ${summary.pendingReviews.commentCount} 件，待晒单 ${summary.pendingReviews.showOrderCount} 件`);
    }
  } catch (e) {
    log(`评价晒单数量读取失败: ${e.message || e}`);
    summary.pendingReviews = { error: String(e.message || e) };
  }

  // 4c) 京豆过期明细（只读）。expireList 是未来逐日的过期数量。
  try {
    const ex = await rawBeanApi(page, 'BEAN_EXPIRED_DETAILS', {});
    if (beanSuccess(ex) && ex.data) {
      const next = (ex.data.expireList || [])
        .filter((x) => Number(x.expirePoints) > 0)
        .map((x) => ({ date: shanghaiDateOfMs(Number(x.date)), amount: Number(x.expirePoints) }))
        .sort((a, b) => a.date.localeCompare(b.date));
      summary.beanExpiry = {
        dayWindow: Number(ex.data.expireDayNum) || null,
        total: Number(ex.data.expiredBeanNum) || 0,
        next: next.slice(0, 5),
      };
      log(`京豆到期: 共 ${summary.beanExpiry.total} 个将过期; 明细 ${JSON.stringify(summary.beanExpiry.next)}`);
    }
  } catch (e) {
    log(`京豆过期明细读取失败: ${e.message || e}`);
    summary.beanExpiry = { error: String(e.message || e) };
  }

  // 4d) 订单待办数量（只读，来自首页“我的订单”卡片）。
  try {
    const oc = await collectOrderCounts(page);
    if (oc) {
      summary.orderCounts = oc;
      log(`订单待办: 待付款 ${oc.pendingPay}, 待收货 ${oc.pendingReceive}, 待评价 ${oc.pendingReview}, 退款/售后 ${oc.afterSale}`);
    } else {
      log('订单待办: 首页未找到可解析的订单卡片');
    }
  } catch (e) {
    log(`订单待办读取失败: ${e.message || e}`);
  }

  // 5) Final account balance and task state (the claim is only reported after
  //    re-reading it from JD, not merely from a local counter).
  const afterAcct = await homeApi(page, 'pc_interact_queryMyAccountInfo', {});
  summary.accountAfter = afterAcct.jingDouTotalAmount;
  const finalTaskData = await homeApi(page, 'pc_interact_queryInteractiveInfo', { source: 'myjd' });
  const finalTasks = finalTaskData.assignmentDetailList || [];
  summary.tasks = taskSummary(finalTasks);
  summary.status = finalTasks.every((x) => x.completionFlag) && signedOk ? 'success' : 'partial';
  summary.endedAt = new Date().toISOString();
  summary.endpoint = 'OK';
  log(`Balance: ${summary.accountBefore} -> ${summary.accountAfter} (delta ${(summary.accountAfter ?? 0) - (summary.accountBefore ?? 0)})`);
  log(`Task completion: ${finalTasks.filter((x) => x.completionFlag).length}/${finalTasks.length}; status=${summary.status}`);
  log('All tasks:', JSON.stringify(summary.tasks));

  if (visitor) { try { await visitor.close(); visitor = null; } catch (_) {} }

  // 6) 优惠券到期巡检（只读）。默认按“即将过期”顺序遍历所有分页。
  try {
    summary.coupons = await collectCoupons(page, { dateKey });
    log(`优惠券: 扫描 ${summary.coupons.pagesScanned} 页，解析 ${summary.coupons.parsedCount} 张；3天内到期 ${summary.coupons.within3d} 张（今天 ${summary.coupons.currentDayCount} 张，24小时内 ${summary.coupons.within24h} 张）`);
    for (const c of summary.coupons.upcoming) {
      log(`  - ${c.value} ${c.limit} | ${c.expiresLabel} 到期 | ${c.scope || '见券详情'}`);
    }
  } catch (e) {
    log(`优惠券巡检失败: ${e.message || e}`);
    summary.coupons = { error: String(e.message || e) };
  }

  // 7) 价格保护巡检（只读！不点击“申请价保”）。按钮变灰表示页面判定不可申请。
  try {
    summary.priceProtection = await collectPriceProtection(page);
    log(`价格保护巡检（只读）: 检查 ${summary.priceProtection.checkedCount} 个商品，${summary.priceProtection.canApplyCount} 个显示“申请价保”`);
    for (const x of summary.priceProtection.canApply) {
      log(`  - 订单 ${x.orderId} (${x.date}) ${x.name} ￥${x.price}`);
    }
  } catch (e) {
    log(`价格保护巡检失败: ${e.message || e}`);
    summary.priceProtection = { error: String(e.message || e) };
  }

  summary.endedAt = new Date().toISOString();
  const digest = renderDigest(summary);
  try {
    await fs.mkdir(reportDir, { recursive: true });
    await fs.writeFile(path.join(reportDir, 'latest.md'), digest, 'utf8');
    await fs.writeFile(path.join(reportDir, `${dateKey}.md`), digest, 'utf8');
  } catch (e) {
    log(`日报写入失败: ${e.message || e}`);
  }

  // 一条简短的本机通知；完整详情在 ~/.local/state/jd-bean-keeper/reports/latest.md。
  const notificationBits = [
    `京豆 ${summary.accountAfter ?? '-'}`,
    `任务 ${summary.tasks.filter((x) => x.completed).length}/${summary.tasks.length}`,
    `待评价 ${summary.pendingReviews?.commentCount ?? '-'}`,
    `3天内到期券 ${summary.coupons?.within3d ?? '-'}`,
    `价保可申请 ${summary.priceProtection?.canApplyCount ?? '-'}`,
  ];
  if (config.macosNotification !== false && process.platform === 'darwin') {
    await sendMacNotification('京东每日摘要', notificationBits.join('｜'), log);
  }

  // Close the visitor page before finishing the task space.
  if (visitor) { try { await visitor.close(); visitor = null; } catch (_) {} }
  await taskSpace.finish({ keep: [] });
  taskSpace = null;
  log('FINISHED: success');
  await flushLog();
} catch (err) {
  summary.status = 'failed';
  summary.endedAt = new Date().toISOString();
  summary.errors.push(String(err && (err.stack || err.message || err)));
  log(`ERROR: ${err && (err.stack || err.message || err)}`);
  try { if (visitor) await visitor.close(); } catch (_) {}
  try {
    if (taskSpace) {
      // Leave the space intact on failure so the next run/operator can inspect it.
      // But close our extra page and stop using the space.
    }
  } catch (_) {}
  await flushLog().catch(() => {});
  throw err;
}

}
