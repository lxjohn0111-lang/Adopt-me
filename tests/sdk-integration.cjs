// CrazyGames SDK integration test against tests/mock-crazygames-sdk.js (Data module saves, lifecycle, ads).
// usage (with `npx vite preview --port 4173` running): node tests/sdk-integration.cjs tests/mock-crazygames-sdk.js
const { chromium } = require('playwright');
const fs = require('fs');
const MOCK = fs.readFileSync(process.argv[2], 'utf8');
let fails = 0;
const check = (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${info ? '  ' + info : ''}`); if (!ok) fails++; };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 } });
  await ctx.route('**/sdk.crazygames.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: MOCK }));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const boot = async () => page.waitForFunction(() => window.G && G.time > 0.5, null, { timeout: 120000 });
  // seed an "old" localStorage save to test migration
  await page.goto('http://localhost:4173/?debug', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); localStorage.setItem('pawtopia_save_v1', JSON.stringify({ v: 1, name: 'OldSave', coins: 777, gems: 3, pets: [], eggs: [], equipped: [] })); });
  await page.reload({ waitUntil: 'load' });
  await boot();
  let r = await page.evaluate(() => ({ coins: G.state.coins, name: G.state.name, ls: localStorage.getItem('pawtopia_save_v1'), inData: !!window.CrazyGames.SDK.data.getItem('pawtopia_save_v1'), log: window.__cglog.slice(0, 8) }));
  check('old localStorage save migrated into the Data module', r.coins === 777 && r.name === 'OldSave' && r.ls === null && r.inData, JSON.stringify({ coins: r.coins, ls: r.ls, inData: r.inData }));
  check('SDK lifecycle order: init -> loadingStart -> loadingStop -> gameplayStart', /init,loadingStart.*loadingStop,gameplayStart/.test(r.log.join(',')), r.log.join(','));
  // progress is saved through the data module only
  await page.evaluate(() => { G.state.coins = 4321; G.save(); });
  r = await page.evaluate(() => ({ data: JSON.parse(window.CrazyGames.SDK.data.getItem('pawtopia_save_v1')).coins, ls: localStorage.getItem('pawtopia_save_v1') }));
  check('saves go to the Data module (not raw localStorage)', r.data === 4321 && r.ls === null, JSON.stringify(r));
  // menus pause gameplay events
  await page.evaluate(() => { window.__cglog.length = 0; G.ui.open('bag'); });
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('.modal [data-act=close]').click());
  await page.waitForTimeout(300);
  r = await page.evaluate(() => window.__cglog.join(','));
  check('opening a menu calls gameplayStop, closing calls gameplayStart', /gameplayStop.*gameplayStart/.test(r), r);
  // rewarded ad grants the reward
  r = await page.evaluate(async () => { const g = G.state.gems; G.state.ads = { day: '', gems: 0 }; G.ui.open('freegems'); await new Promise((r) => setTimeout(r, 200)); document.querySelector('[data-act=watch]').click(); await new Promise((r) => setTimeout(r, 1200)); return { gained: G.state.gems - g, log: window.__cglog.filter((x) => x.startsWith('ad:')).join(',') }; });
  check('rewarded ad goes through SDK and grants reward', r.gained === 5 && r.log === 'ad:rewarded', JSON.stringify(r));
  // mute setting from CrazyGames
  r = await page.evaluate(() => { window.__cgSettings && window.__cgSettings({ muteAudio: true }); return typeof window.__cgSettings; });
  check('listens to CrazyGames mute setting', r === 'function');
  // reload: progress comes back from the Data module
  await page.reload({ waitUntil: 'load' });
  await boot();
  r = await page.evaluate(() => ({ coins: G.state.coins }));
  check('progress restored from the Data module after reload', r.coins >= 4321, JSON.stringify(r));
  check('no page errors', errs.length === 0, errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await browser.close();
})();
