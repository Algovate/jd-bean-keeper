// This file is loaded by ego-browser's embedded Node runtime through an
// absolute file:// import from bin/jd-bean-keeper. Its import.meta.url is a
// real file URL, so relative imports below resolve normally.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runDaily } from './run.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  await runDaily({ rootDir });
} catch (e) {
  console.error(`jd-bean-keeper failed: ${e?.message || e}`);
  process.exitCode = 1;
}
