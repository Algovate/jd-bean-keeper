import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_CONFIG = Object.freeze({
  // Name of the already-logged-in ego-browser profile. Must be set in
  // config.local.json for a new installation (see config/config.example.json).
  profileName: 'JD',
  macosNotification: true,
});

export async function loadConfig(rootDir) {
  const localPath = path.join(rootDir, 'config.local.json');
  let raw = {};
  try {
    raw = JSON.parse(await fs.readFile(localPath, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      throw new Error(`无法读取 ${localPath}: ${e.message}`);
    }
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`${localPath} 必须是一个 JSON 对象`);
  }
  return { ...DEFAULT_CONFIG, ...raw };
}
