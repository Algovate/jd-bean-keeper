import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { DEFAULT_CONFIG, loadConfig } from '../src/config.mjs';

test('loadConfig falls back to defaults when config.local.json is absent', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jbk-config-'));
  try {
    assert.deepEqual(await loadConfig(dir, { configDir: path.join(dir, 'no-config') }), DEFAULT_CONFIG);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('loadConfig reads local overrides', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jbk-config-'));
  try {
    await fs.writeFile(path.join(dir, 'config.local.json'), JSON.stringify({ profileName: 'Test Profile' }));
    const config = await loadConfig(dir, { configDir: path.join(dir, 'no-config') });
    assert.equal(config.profileName, 'Test Profile');
    assert.equal(config.macosNotification, true);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('loadConfig rejects malformed JSON', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jbk-config-'));
  try {
    await fs.writeFile(path.join(dir, 'config.local.json'), '{ nope');
    await assert.rejects(() => loadConfig(dir, { configDir: path.join(dir, 'no-config') }), /无法读取/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('loadConfig falls back to user-level config.json', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jbk-config-'));
  const homeConfig = path.join(dir, 'user-config');
  try {
    await fs.mkdir(homeConfig, { recursive: true });
    await fs.writeFile(path.join(homeConfig, 'config.json'), JSON.stringify({ profileName: 'User Profile' }));
    const config = await loadConfig(dir, { configDir: homeConfig });
    assert.equal(config.profileName, 'User Profile');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
