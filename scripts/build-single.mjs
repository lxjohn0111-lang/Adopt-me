// Builds the CrazyGames upload as ONE self-contained index.html:
// JS, CSS and the Fredoka font are all inlined, so the game never requests
// files from an assets/ folder. Only the CrazyGames SDK <script> stays external.
//
// Output:
//   dist-single/index.html
//   crazygames-upload/index.html
//   crazygames-upload/pawtopia-crazygames.zip   (contains only index.html)
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

execSync('npx vite build', { stdio: 'inherit' });

const dist = 'dist';
const assetsDir = join(dist, 'assets');
const files = readdirSync(assetsDir);
const jsFile = files.find((f) => f.endsWith('.js'));
const cssFile = files.find((f) => f.endsWith('.css'));
let html = readFileSync(join(dist, 'index.html'), 'utf8');
const js = readFileSync(join(assetsDir, jsFile), 'utf8');
let css = readFileSync(join(assetsDir, cssFile), 'utf8');

// ---- fonts: keep Latin + Latin-ext faces as embedded woff2, drop the Hebrew subset
css = css.replace(/@font-face\{[^}]*\}/g, (block) => {
  if (/U\+0590/.test(block)) return ''; // Hebrew subset: not needed for an English game
  const woff2 = block.match(/url\(([^)]+)\)\s*format\("woff2"\)/);
  if (!woff2) return '';
  let src = woff2[1].replace(/^["']|["']$/g, '');
  if (!src.startsWith('data:')) {
    const name = src.replace(/^\.\//, '');
    src = 'data:font/woff2;base64,' + readFileSync(join(assetsDir, name)).toString('base64');
  }
  return block.replace(/src:[^;]+;/, () => `src:url(${src}) format("woff2");`);
});
if (/url\(\.\//.test(css)) throw new Error('CSS still references external files');

// ---- guard against sequences that would break an inline <script>/<style>
if (/<\/script/i.test(js)) throw new Error('JS contains </script');
if (/<\/style/i.test(css)) throw new Error('CSS contains </style');
if (/["'`]\.?\/?assets\//.test(js)) throw new Error('JS references the assets/ folder');

// ---- assemble
html = html
  .replace(/\s*<link rel="stylesheet"[^>]*href="\.\/assets\/[^"]+"[^>]*>/, '')
  .replace(/\s*<script type="module"[^>]*src="\.\/assets\/[^"]+"[^>]*><\/script>/, '')
  // replacer functions: a plain replacement string would treat "$'", "$&" etc. inside the
  // minified code as special patterns and corrupt it
  .replace('</head>', () => `  <style>\n${css}\n  </style>\n</head>`)
  .replace('</body>', () => `<script type="module">\n${js}\n</script>\n</body>`);
// the inlined code must be byte-identical to the built bundle
if (!html.includes(js) || !html.includes(css)) throw new Error('inlined code was altered');
if (/\.\/assets\//.test(html)) throw new Error('index.html still references ./assets/');
if (!html.includes('sdk.crazygames.com/crazygames-sdk-v3.js')) throw new Error('CrazyGames SDK tag missing');

mkdirSync('dist-single', { recursive: true });
writeFileSync('dist-single/index.html', html);
mkdirSync('crazygames-upload', { recursive: true });
copyFileSync('dist-single/index.html', 'crazygames-upload/index.html');
const zip = 'crazygames-upload/pawtopia-crazygames.zip';
if (existsSync(zip)) rmSync(zip);
execSync(`cd dist-single && zip -q -9 ../${zip} index.html`);
console.log(`index.html: ${(html.length / 1024).toFixed(0)} KB  ->  ${zip} (only index.html inside)`);
