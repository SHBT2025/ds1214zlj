import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const tpl = fs.readFileSync(path.join(root, 'src', 'index.template.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src', 'style.css'), 'utf8');
const jsDir = path.join(root, 'src', 'js');
const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
const js = jsFiles.map(f => `\n/* ---------- ${f} ---------- */\n` + fs.readFileSync(path.join(jsDir, f), 'utf8')).join('\n');

const fallback = `
<script>
setTimeout(function(){
  if (!window.__JP_READY) {
    var l = document.getElementById('loading');
    if (l) {
      l.classList.remove('hidden');
      l.classList.add('error');
      l.textContent = '正在等待 Three.js（CDN）或初始化超时。请检查网络连接后刷新页面。';
    }
  }
}, 12000);
</script>`;

function render(stage) {
  let html = tpl.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
  html = html.replace(/__STAGE__/g, String(stage));
  html = html.replace('</body>', fallback + '\n</body>');
  return html;
}

for (let stage = 1; stage <= 4; stage++) {
  const html = render(stage);
  fs.writeFileSync(path.join(root, `stage${stage}.html`), html, 'utf8');
  if (stage === 4) {
    fs.writeFileSync(path.join(root, 'index.html'), html, 'utf8');
    fs.writeFileSync(path.join(root, 'jurassic_park.html'), html, 'utf8');
  }
  console.log(`built stage${stage}.html`, Buffer.byteLength(html, 'utf8'), 'bytes');
}
console.log('final: jurassic_park.html / index.html');
console.log('js files:', jsFiles.join(', '));
