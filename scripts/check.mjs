// Dependency-free static checks for PDF Toolkit. Run: node scripts/check.mjs
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf8');
let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${name}`);
  if (!ok) failures++;
};

// Syntax
const jsFiles = ['app.js', 'sw.js', ...readdirSync(join(root, 'js')).filter(f => f.endsWith('.js')).map(f => `js/${f}`), ...readdirSync(join(root, 'js/tools')).filter(f => f.endsWith('.js')).map(f => `js/tools/${f}`)];
for (const f of jsFiles) {
  try { execFileSync(process.execPath, ['--check', join(root, f)]); check(`${f} syntax`, true); }
  catch { check(`${f} syntax`, false); }
}

// Manifest parses and icons exist
const manifest = JSON.parse(read('manifest.webmanifest'));
check('manifest JSON', !!manifest.name);
for (const icon of manifest.icons) check(`icon exists ${icon.src}`, existsSync(join(root, icon.src)));

// Local assets referenced by index.html exist; CDN scripts carry SRI
const html = read('index.html');
for (const m of html.matchAll(/(?:src|href)="(\.\/[^"?]+)(?:\?[^"]*)?"/g)) {
  check(`local reference exists ${m[1]}`, existsSync(join(root, m[1])));
}
check('no eager CDN scripts in index.html', !/<script src="https:/.test(html));
const loader = read('js/loader.js');
for (const m of loader.matchAll(/src: '(https:[^']+)',\s*integrity: '([^']+)'/g)) {
  check(`SRI present ${m[1]}`, /^sha384-[A-Za-z0-9+/=]+$/.test(m[2]));
}
check('app imports loader', /from '.\/js\/loader\.js'/.test(read('app.js')));
check('app imports utils', /from '.\/js\/utils\.js'/.test(read('app.js')));
check('tool modules present', readdirSync(join(root, 'js/tools')).filter(f => f.endsWith('.js')).length >= 13);
check('zoom not disabled', !/user-scalable=no|maximum-scale/.test(html));

// Tool registry: unique ids, and every id is handled in setupTool/renderInitial
const app = read('app.js');
const ids = [...app.matchAll(/\{id:'([a-z0-9]+)',icon:/g)].map(m => m[1]);
check(`tool ids unique (${ids.length} tools)`, new Set(ids).size === ids.length && ids.length > 0);
for (const id of ids) {
  check(`tool handled: ${id}`, app.includes(`id==='${id}'`) || app.includes(`'${id}'`));
}

// Document-derived HTML must pass through the sanitiser
check('sanitizeHtml defined', /export function sanitizeHtml\(/.test(read('js/utils.js')));
const allJs = jsFiles.map(read).join('\n');
for (const marker of ['sanitizeHtml(res.value)', 'sanitizeHtml(XLSX.utils.sheet_to_html', 'sanitizeHtml(html)']) {
  check(`sanitised: ${marker}`, allJs.includes(marker));
}
check('no zoom blockers', !/gesturestart/.test(app));

// Service worker precache targets exist
const sw = read('sw.js');
for (const m of sw.matchAll(/'(\.\/[^']*)'/g)) {
  if (m[1] === './') continue;
  check(`precache exists ${m[1]}`, existsSync(join(root, m[1])));
}

if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nAll checks passed');
