// Fill the LaunchAgent template with the local checkout paths.
import fs from 'node:fs';

const [root, home, label, template, output] = process.argv.slice(2);
if (!root || !home || !label || !template || !output) {
  console.error('usage: node scripts/render-plist.mjs <root> <home> <label> <template> <output>');
  process.exit(2);
}

function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

let text = fs.readFileSync(template, 'utf8');
text = text.replaceAll('{{ROOT}}', xmlEscape(root));
text = text.replaceAll('{{HOME}}', xmlEscape(home));
text = text.replaceAll('{{LABEL}}', xmlEscape(label));
fs.writeFileSync(output, text, 'utf8');
