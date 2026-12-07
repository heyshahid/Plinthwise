// Copies the web app (the same files GitHub Pages serves) into a folder for packaging.
// Usage: node scripts/copy-web.js <targetDir>
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.resolve(process.argv[2] || 'www');
const items = ['index.html', 'manifest.json', 'sw.js', 'favicon.ico', 'robots.txt', 'assets', 'icons'];
fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
for (const item of items) {
  const src = path.join(root, item);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(target, item), { recursive: true });
}
console.log('Web app copied to', target);
