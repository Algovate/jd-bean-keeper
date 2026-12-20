import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const HOME = process.env.HOME || os.homedir();
const CONFIG_BASE = process.env.XDG_CONFIG_HOME || path.join(HOME, '.config');
const STATE_BASE = process.env.XDG_STATE_HOME || path.join(HOME, '.local', 'state');

// Npm/global installs read config from here; a checkout-local config.local.json
// takes precedence when running from the repository.
export const CONFIG_DIR = path.join(CONFIG_BASE, 'jd-bean-keeper');
export const STATE_DIR = path.join(STATE_BASE, 'jd-bean-keeper');

export const DEFAULT_CONFIG = Object.freeze({
  // Name of the already-logged-in ego-browser profile. Must be set in
  // config.local.json for a new installation (see config/config.example.json).
  profileName: 'JD',
  macosNotification: true,
});

export async function loadConfig(rootDir, { configDir = CONFIG_DIR } = {}) {
  const candidates = [
    path.join(rootDir, 'config.local.json'),
    path.join(configDir, 'config.json'),
  ];
  let raw = {};
  for (const file of candidates) {
    try {
      raw = JSON.parse(await fs.readFile(file, 'utf8'));
      break;
    } catch (e) {
      if (e.code !== 'ENOENT') {
        throw new Error(`无法读取 ${file}: ${e.message}`);
      }
    }
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`${candidates.join(' 或 ')} 必须是一个 JSON 对象`);
  }
  return { ...DEFAULT_CONFIG, ...raw };
}
