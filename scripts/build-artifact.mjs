// Builds a single self-contained HTML page (JS + CSS inlined) for sharing as an artifact.
// Usage: node scripts/build-artifact.mjs [outFile]
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const out = process.argv[2] || 'dist-artifact/pawtopia.html';
execSync('npx vite build --mode artifact', { stdio: 'inherit' });
const dir = 'dist-artifact';
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const assets = readdirSync(join(dir, 'assets'));
const js = readFileSync(join(dir, 'assets', assets.find((f) => f.endsWith('.js'))), 'utf8');
const css = readFileSync(join(dir, 'assets', assets.find((f) => f.endsWith('.css'))), 'utf8');
if (/<\/script|<!--/i.test(js)) throw new Error('bundle contains a sequence that cannot be inlined');

const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
  .replace(/<meta charset[^>]*>\s*/i, '')
  .replace(/<meta name="viewport"[^>]*>\s*/i, '')
  .replace(/<script type="module"[^>]*><\/script>\s*/, '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/assets[^"]*"[^>]*>\s*/, '');
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
const page = `${head.trim()}
<style>
${css}
</style>
${body.trim()}
<script type="module">
${js}
</script>
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`wrote ${out} (${(page.length / 1024).toFixed(0)} KB)`);
