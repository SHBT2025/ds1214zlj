import fs from 'node:fs';
import path from 'node:path';
const html = fs.readFileSync('index.html', 'utf8');
const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!m) { console.error('module script not found'); process.exit(1); }
fs.mkdirSync(path.resolve('dist'), { recursive: true });
fs.writeFileSync('dist/check.mjs', m[1], 'utf8');
console.log('extracted', m[1].length, 'chars');
