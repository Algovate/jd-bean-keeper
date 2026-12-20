export async function sendMacNotification(title, body, log = () => {}) {
  try {
    const { execFile } = await import('node:child_process');
    const script = `display notification ${JSON.stringify(body)} with title ${JSON.stringify(title)}`;
    await new Promise((resolve) => {
      execFile('/usr/bin/osascript', ['-e', script], { timeout: 6000 }, () => resolve());
    });
    log(`macOS notification sent: ${title}`);
  } catch (e) {
    log(`macOS notification failed: ${e.message || e}`);
  }
}
