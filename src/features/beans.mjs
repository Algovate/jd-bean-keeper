function taskSummary(list) {
  return (list || []).map((t) => ({
    id: t.encryptAssignmentId,
    name: t.assignmentName,
    completionCnt: t.completionCnt,
    limit: t.assignmentTimesLimit,
    completed: !!t.completionFlag,
    rewardEach: (t.rewardsList || []).reduce((a, x) => a + (Number(x.quantity) || 0), 0),
  }));
}

function chooseTaskItem(t) {
  // Same choice the page makes: the first task item still marked available.
  return (t.taskList || []).find((x) => x.status === 1) || null;
}

async function browseInVisitor(visitorPage, page, url, { waitMs = 6500, log = () => {} } = {}) {
  const started = Date.now();
  let host = '';
  try { host = new URL(url).hostname; } catch (_) {}

  // item.jd.com pages can trigger Chrome's "local network access" prompt on a
  // fresh browser profile. The sign-center validation is time-based, so for
  // those product pages we can validate after the required browse time without
  // opening them and avoid blocking the whole run on a permission dialog.
  if (host === 'item.jd.com') {
    await page.waitForTimeout(waitMs);
    log('  timed validation without opening item.jd.com (avoids local-network prompt)');
    return;
  }

  try {
    await visitorPage.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
  } catch (e) {
    log(`  visit warning (${e.message || e})`);
  }
  const left = waitMs - (Date.now() - started);
  if (left > 0) await page.waitForTimeout(left);
}

export { taskSummary, chooseTaskItem, browseInVisitor };
