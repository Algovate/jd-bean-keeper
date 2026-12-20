// ego-browser's `nodejs` command reads code from stdin. A stdin module has no
// useful import.meta.url (it is file:////[eval]), so relative imports fail.
// Write a tiny absolute-import bootstrap instead of bundling the source.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [entry, output] = process.argv.slice(2);
if (!entry || !output) {
  console.error('usage: node scripts/make-bootstrap.mjs <entry.mjs> <output.mjs>');
  process.exit(2);
}
const href = pathToFileURL(path.resolve(entry)).href;
fs.writeFileSync(output, `await import(${JSON.stringify(href)});\n`, 'utf8');
