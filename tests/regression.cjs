// Browser regression suite for gameplay bugs (hatching, tasks, ads, menus, tutorial).
// Run: npm run build && npx vite preview --port 4173  (in another terminal), then
//      node tests/regression.cjs   (needs Playwright with Chromium installed)
const { chromium } = require('playwright');
const OUT = process.env.OUT || require('os').tmpdir();
let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); if (!ok) failures++; };
async function fresh(browser, setup) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) page.errs.push(m.text()); });
  await page.route('**/sdk.crazygames.com/**', (r) => r.abort());
  await page.goto('http://localhost:4173/?debug', { waitUntil: 'load' });
  await page.waitForFunction(() => window.G && G.time > 0.5, null, { timeout: 120000 });
  await page.evaluate(() => { G.timeScale = 4; });
  await page.evaluate(() => { const d = new Date(); G.state.daily.claimedDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  if (setup) await page.evaluate(setup);
  return page;
}
const finishReveals = async (page, max = 4) => {
  for (let i = 0; i < max; i++) {
    const has = await page.evaluate(() => !!document.querySelector('.hatch-overlay'));
    if (!has) return;
    await page.waitForSelector('.hatch-overlay.show-form', { timeout: 60000 });
    const n = await page.evaluate(() => document.querySelectorAll('.hatch-overlay').length);
    if (n > 1) return n;
    await page.click('.hatch-ok');
    await page.waitForTimeout(400);
  }
};
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  // 1. last two egg tasks finish at the same place
  let page = await fresh(browser, () => {
    G.state.onboard = 99; G.onboardHold = false;
    const egg = G.pets[0]; egg.tasks.length = 0; egg.rec.prog = egg.rec.need - 1; egg.nextTask = 999;
    DBG.spawnTask(egg, 'hungry'); DBG.spawnTask(egg, 'pizza');
    const z = G.world.zones.pizza; G.player.teleport(z.x, z.z);
  });
  await page.waitForFunction(() => G.cinematic, null, { timeout: 60000 });
  await page.waitForTimeout(6000);
  let r = await page.evaluate(() => ({ overlays: document.querySelectorAll('.hatch-overlay').length, pets: G.state.pets.length, hatched: G.state.stats.hatched }));
  check('same-zone tasks hatch once', r.overlays === 1 && r.pets === 1 && r.hatched === 1, JSON.stringify(r));
  const extra = await finishReveals(page);
  r = await page.evaluate(() => ({ cine: G.cinematic, overlays: document.querySelectorAll('.hatch-overlay').length, pets: G.pets.map((p) => p.isEgg ? 'egg' : p.rec.sp), modal: G.modalCount }));
  check('can leave the reveal screen', !extra && !r.cine && r.overlays === 0 && r.pets.length === 1 && r.pets[0] !== 'egg', JSON.stringify(r));
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1200); await page.keyboard.up('KeyW');
  const moved = await page.evaluate(() => G.player.speedNow > 0 || Math.hypot(G.player.pos.x - G.world.zones.pizza.x, G.player.pos.z - G.world.zones.pizza.z) > 1);
  check('player can move after hatch', moved);
  check('no errors (1)', page.errs.length === 0, page.errs.join(' | '));
  await page.close();

  // 2. double "Hatch now" + gem hatch at the same time, during tutorial step 1
  page = await fresh(browser);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { G.state.gems = 100; const u = G.pets[0].rec.uid; G.ui.hatchNow(u); G.ui.hatchNow(u); });
  await page.waitForFunction(() => G.cinematic, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  r = await page.evaluate(() => ({ overlays: document.querySelectorAll('.hatch-overlay').length, pets: G.state.pets.length }));
  check('double Hatch-now hatches once', r.overlays === 1 && r.pets === 1, JSON.stringify(r));
  await finishReveals(page);
  await page.waitForTimeout(2500);
  r = await page.evaluate(() => ({ step: G.state.onboard, hold: G.onboardHold, tasks: G.pets.map((p) => p.tasks.map((t) => t.type)) }));
  check('tutorial continues after early hatch', r.step === 2 && !r.hold && r.tasks[0].includes('hungry'), JSON.stringify(r));
  check('no errors (2)', page.errs.length === 0, page.errs.join(' | '));
  await page.close();

  // 3. two eggs finish at the same moment -> reveals queue, both pets arrive
  page = await fresh(browser, () => {
    G.state.onboard = 99; G.state.level = 5;
    const e2 = { uid: 'egg2x', egg: 'meadow', prog: 0, need: 3 };
    G.state.eggs.push(e2); G.state.equipped.push('egg2x'); G.rebuildPets();
    for (const p of G.pets) { p.tasks.length = 0; p.rec.prog = p.rec.need - 1; p.nextTask = 999; DBG.spawnTask(p, 'thirsty'); }
    G.player.teleport(3, 3);
  });
  await page.waitForFunction(() => G.cinematic, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
  r = await page.evaluate(() => ({ overlays: document.querySelectorAll('.hatch-overlay').length, hatched: G.state.stats.hatched, eggsLeft: G.state.eggs.length }));
  check('two eggs: one reveal at a time', r.overlays === 1 && r.hatched === 2 && r.eggsLeft === 0, JSON.stringify(r));
  await page.waitForSelector('.hatch-overlay.show-form', { timeout: 60000 });
  await page.click('.hatch-ok');
  await page.waitForSelector('.hatch-overlay.show-form', { timeout: 60000 });
  await page.screenshot({ path: OUT + '/r-second-reveal.png' });
  await page.click('.hatch-ok');
  await page.waitForTimeout(800);
  r = await page.evaluate(() => ({ cine: G.cinematic, ents: G.pets.map((p) => p.isEgg ? 'egg' : 'pet'), pets: G.state.pets.length, eq: G.state.equipped.length }));
  check('two eggs: both pets equipped after reveals', !r.cine && r.ents.join() === 'pet,pet' && r.pets === 2 && r.eq === 2, JSON.stringify(r));
  check('no errors (3)', page.errs.length === 0, page.errs.join(' | '));
  await page.close();

  // 4. meal not cancelled by a finishing furniture task; ride cleans up fetch toys
  page = await fresh(browser, () => {
    G.state.onboard = 99; G.onboardHold = false;
    const p = DBG.newPetRecord('puppy', { age: 2, ride: true }); G.state.pets.push(p);
    G.state.eggs = []; G.state.equipped = [p.uid]; G.rebuildPets();
    G.house.enter(true);
  });
  await page.waitForTimeout(1500);
  r = await page.evaluate(() => {
    const ent = G.pets[0]; ent.tasks.length = 0; ent.nextTask = 999;
    const hungry = DBG.spawnTask(ent, 'hungry');
    const sleepy = DBG.spawnTask(ent, 'sleepy');
    const bed = G.state.house.placed.find((f) => f.id === 'bed');
    G.player.teleport(bed.x, 3000 + bed.z + 2.4, 0);
    sleepy.prog = 0.97;
    const fed = DBG.feedTask(hungry, 'kibble');
    return { fed };
  });
  await page.waitForFunction(() => G.pets[0].tasks.length === 0 || G.time > 40, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  r = await page.evaluate(() => ({ tasks: G.pets[0].tasks.map((t) => t.type + (t.feeding ? '*' : '')), done: G.state.stats.tasks, busy: !!G.pets[0].busy }));
  check('feeding survives furniture task finishing', r.tasks.length === 0 && r.done === 2, JSON.stringify(r));
  await page.evaluate(() => { G.house.exit(); G.state.items.ball = 1; G.holdToy('ball'); G.pets[0].startFetch(G.player.pos.clone().add({ x: 8, y: 0, z: 0 }), 'ball'); });
  await page.waitForTimeout(300);
  r = await page.evaluate(() => { const toy = G.pets[0].fetch.toy; G.toggleRide(G.pets[0].rec.uid); return { toyInScene: !!toy.parent, fetch: !!G.pets[0].fetch, riding: !!G.player.mount }; });
  check('riding removes the fetch toy', !r.toyInScene && !r.fetch && r.riding, JSON.stringify(r));
  check('no errors (4)', page.errs.length === 0, page.errs.join(' | '));
  await page.close();

  // 5. UI: B toggles backpack closed, Escape closes after clicking inside, wheel ad double-click, welcome x3 double-click
  page = await fresh(browser, () => { G.state.onboard = 99; });
  await page.waitForTimeout(800);
  await page.click('#game');
  await page.keyboard.press('KeyB'); await page.waitForTimeout(500);
  const opened = await page.evaluate(() => G.modalCount);
  await page.keyboard.press('KeyB'); await page.waitForTimeout(700);
  const after = await page.evaluate(() => G.modalCount);
  check('B opens and closes the backpack', opened === 1 && after === 0, `${opened} -> ${after}`);
  await page.evaluate(() => G.ui.open('market'));
  await page.waitForTimeout(400);
  await page.click('.tab >> nth=1');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  check('Escape closes a panel after clicking inside', (await page.evaluate(() => G.modalCount)) === 0);
  const spins0 = await page.evaluate(() => G.state.stats.spins);
  await page.evaluate(() => G.ui.open('wheel'));
  await page.waitForTimeout(400);
  await page.evaluate(() => { const b = document.querySelector('[data-act=adspin]'); b.click(); b.click(); b.click(); });
  await page.waitForTimeout(2500);
  check('wheel ad double-click spins once', (await page.evaluate(() => G.state.stats.spins)) - spins0 === 1);
  await page.evaluate(() => document.querySelectorAll('.modal [data-act=close]').forEach((b) => b.click()));
  r = await page.evaluate(async () => { G.state.ads.gems = 0; G.state.ads.day = ''; G.ui.open('freegems'); await new Promise((r) => setTimeout(r, 300)); const g0 = G.state.gems; const b = document.querySelector('[data-act=watch]'); b.click(); b.click(); await new Promise((r) => setTimeout(r, 1500)); return G.state.gems - g0; });
  check('free gems double-click pays once', r === 5, 'gained ' + r);
  check('no errors (5)', page.errs.length === 0, page.errs.join(' | '));
  await page.close();

  // 6. every pet variant builds without errors
  page = await fresh(browser);
  r = await page.evaluate(() => {
    const ids = Object.keys(G.state.discovered).length >= 0 ? null : null;
    const errs = [];
    const all = DBG.listSpecies ? DBG.listSpecies() : null;
    return { errs, all };
  });
  const species = await page.evaluate(() => [...document.querySelectorAll('x')].length);
  r = await page.evaluate(() => {
    const errs = [];
    const hats = ['cap', 'crown', 'halo', 'wizard', 'bunnyears'];
    const list = DBG.species();
    for (const sp of list) for (const glow of [0, 1, 2]) for (const age of [0, 5]) for (const fly of [false, true]) {
      try { DBG.buildPet({ sp, glow, age, fly, ride: true, acc: hats[(glow + age) % hats.length] }); } catch (e) { errs.push(sp + ':' + e.message); }
    }
    return { n: list.length, errs: errs.slice(0, 5) };
  });
  check('all ' + r.n + ' species x variants build', r.errs.length === 0, r.errs.join(' | '));
  // 7. reset progress does not throw in the frame loop
  await page.evaluate(() => { window.onbeforeunload = null; G.resetAll(); });
  await page.waitForTimeout(3000);
  await page.waitForFunction(() => window.G && G.time > 0.5, null, { timeout: 120000 });
  r = await page.evaluate(() => ({ pets: G.state.pets.length, eggs: G.state.eggs.length, coins: G.state.coins }));
  check('reset progress gives a fresh save', r.pets === 0 && r.eggs === 1 && r.coins === 200, JSON.stringify(r));
  check('no errors (6-7)', page.errs.filter((e) => !/frame error/.test(e)).length === 0 && !page.errs.some((e) => /frame error/.test(e)), page.errs.join(' | '));
  await page.close();

  console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
  await browser.close();
})();
