// Responsive HUD audit: measures every HUD element on 14 screen sizes and reports overlaps.
// usage (with `npx vite preview --port 4173` running): node tests/responsive.cjs <screenshotDir>
const { chromium, devices } = require('playwright');
const OUT = process.argv[2];
const ONLY = process.argv[3];
const VIEWS = [
  ['desk-1920x1080', { viewport: { width: 1920, height: 1080 } }],
  ['desk-1280x720', { viewport: { width: 1280, height: 720 } }],
  ['desk-1024x640', { viewport: { width: 1024, height: 640 } }],
  ['desk-853x480', { viewport: { width: 853, height: 480 } }],
  ['desk-800x600', { viewport: { width: 800, height: 600 } }],
  ['phone-land-667x375', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['phone-land-844x390', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['phone-land-915x412', { viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['tablet-land-1024x768', { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['phone-port-360x740', { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['phone-port-375x667', { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['phone-port-390x844', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['phone-port-412x915', { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['tablet-port-768x1024', { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
];
const audit = () => {
  document.getAnimations().forEach((a) => { try { if (a.effect && a.effect.getTiming().iterations !== Infinity) a.finish(); } catch (e) {} });
  const sel = ['#h-coins', '#h-gems', '#h-lvl', '#h-boost', '#h-tracker', '.sbtn', '#h-mini', '.tr-btns', '#h-tasks h4', '#h-tasks .tcard', '.house-btns .btn', '#h-petbar .pcard', '#h-actions .abtn', '#h-joy', '#h-prompt.on', '#h-house'];
  const items = [];
  for (const s of sel) document.querySelectorAll(s).forEach((el, i) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    let r = el.getBoundingClientRect();
    const clip = el.closest('.tasks');
    if (clip && clip !== el) {
      const c = clip.getBoundingClientRect();
      const L = Math.max(r.left, c.left), T = Math.max(r.top, c.top), R = Math.min(r.right, c.right), B = Math.min(r.bottom, c.bottom);
      if (R - L < 2 || B - T < 2) return; // scrolled out of view
      r = { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T };
    }
    if (r.width < 2 || r.height < 2) return;
    items.push({ name: s + (i ? '#' + i : ''), el, r });
  });
  const W = innerWidth, H = innerHeight, out = [];
  for (const a of items) {
    if (a.r.left < -1 || a.r.top < -1 || a.r.right > W + 1 || a.r.bottom > H + 1) out.push(`OFFSCREEN ${a.name}`);
  }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (ox > 2 && oy > 2) out.push(`OVERLAP ${a.name} x ${b.name} (${Math.round(ox)}x${Math.round(oy)})`);
  }
  return out;
};
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let total = 0;
  for (const [name, opts] of VIEWS) {
    if (ONLY && !name.includes(ONLY)) continue;
    const ctx = await browser.newContext(opts);
    await ctx.route('**/sdk.crazygames.com/**', (r) => r.abort());
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://localhost:4173/?debug', { waitUntil: 'load' });
    await page.waitForFunction(() => window.G && G.time > 0.5, null, { timeout: 120000 });
    await page.evaluate(() => {
      const d = new Date(); G.state.daily.claimedDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      G.state.onboard = 99; G.onboardHold = false; G.state.level = 12; G.state.coins = 184520; G.state.gems = 1250;
      const a = DBG.newPetRecord('unicorn', { age: 4, glow: 1, ride: true, fly: true, name: 'Sparkle' });
      const b = DBG.newPetRecord('fox', { age: 2, name: 'Rusty' });
      G.state.pets.push(a, b); G.state.equipped = [a.uid, b.uid, G.state.eggs[0].uid];
      G.state.items.ball = 1; G.state.gear.scooter = true;
      G.rebuildPets(); G.holdToy('ball');
      for (const p of G.pets) { p.tasks.length = 0; p.nextTask = 999; }
      DBG.spawnTask(G.pets[0], 'hungry'); DBG.spawnTask(G.pets[1], 'camping'); DBG.spawnTask(G.pets[2], 'thirsty');
      const z = G.world.zones.hatchery; G.player.teleport(z.x, z.z + 1);
      G.ui.refreshPets(); G.ui.refreshQuests();
    });
    await page.waitForTimeout(1500);
    const hud = await page.evaluate(audit);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    // onboarding (fresh player) state
    await page.evaluate(() => { G.state.onboard = 1; G.ui.refreshQuests(); });
    await page.waitForTimeout(300);
    const onb = (await page.evaluate(audit)).map((x) => 'onboarding: ' + x);
    await page.screenshot({ path: `${OUT}/${name}-onboard.png` });
    // panels must fit on screen with the close button reachable
    const panels = [];
    for (const p of ['bag', 'eggs', 'daily', 'wheel', 'trade', 'settings', 'map']) {
      await page.evaluate((p) => (p === 'trade' ? G.ui.open('trade', 0) : G.ui.open(p)), p);
      await page.waitForTimeout(250);
      const f = await page.evaluate(() => { const r = document.querySelector('.panel').getBoundingClientRect(); const x = document.querySelector('.phead .x').getBoundingClientRect(); return { ok: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1 && x.right <= innerWidth && x.top >= 0, sw: document.querySelector('.pbody').scrollWidth > document.querySelector('.pbody').clientWidth + 2 }; });
      if (!f.ok) panels.push('PANEL OFFSCREEN ' + p);
      if (f.sw) panels.push('PANEL HSCROLL ' + p);
      if (p === 'eggs') await page.screenshot({ path: `${OUT}/${name}-panel.png` });
      await page.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.remove()));
      await page.evaluate(() => { G.modalCount = 0; });
    }
    // house build UI
    await page.evaluate(() => { G.house.enter(true); G.state.furniture.sofa = 2; G.state.furniture.tv = 1; });
    await page.waitForTimeout(400);
    const house = (await page.evaluate(audit)).map((x) => 'house: ' + x);
    const issues = [...hud, ...onb, ...panels, ...house];
    total += issues.length;
    console.log(`\n== ${name}: ${issues.length ? issues.length + ' issue(s)' : 'OK'}${errs.length ? '  ERRORS: ' + errs.join(' | ') : ''}`);
    for (const i of issues) console.log('   ' + i);
    await ctx.close();
  }
  console.log(`\nTOTAL ISSUES: ${total}`);
  await browser.close();
})();
