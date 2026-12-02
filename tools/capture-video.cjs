// Records a CrazyGames preview video frame by frame on a fake clock (real speed, 30 fps).
// 1) npm run build && npx vite preview --port 4173   2) node tools/capture-video.cjs landscape out/land
// 3) ffmpeg -framerate 30 -i out/land/f%04d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart -an video.mp4
const { chromium } = require('playwright');
const fs = require('fs');
const MODE = process.argv[2], OUT = process.argv[3], MAXF = +(process.argv[4] || 0);
const FPS = 30, SECONDS = 18, N = MAXF || FPS * SECONDS;
const ctxOpts = MODE === 'portrait'
  ? { viewport: { width: 540, height: 810 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }   // 1080 x 1620 (2:3)
  : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 };                               // 1920 x 1080 (16:9)
const P = MODE === 'portrait';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext(ctxOpts);
  await ctx.route('**/sdk.crazygames.com/**', (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
  const T0 = new Date('2026-12-02T12:00:00');
  await page.clock.install({ time: T0 });
  // paused from the start: time only moves through runFor(), so every frame is exactly 1/30 s
  await page.clock.pauseAt(new Date(T0.getTime() + 1000));
  await page.goto('http://localhost:4173/?debug&capture', { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 600; i++) {
    await page.clock.runFor(100);
    if (await page.evaluate(() => !!(window.G && G.time > 1))) break;
  }
  // a nice mid-game save
  await page.evaluate((P) => {
    const d = new Date(); G.state.daily.claimedDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    Object.assign(G.state, { onboard: 99, level: 14, xp: 120, coins: 26480, gems: 340, name: 'MochiStar' });
    G.onboardHold = false;
    G.state.daily.quests.forEach((q, i) => { q.prog = Math.min(q.n, Math.round(q.n * [0.66, 0.4, 0.8][i])); });
    G.state.stats.sinceLegend = 99; // the reveal in the trailer is a Legendary
    const uni = DBG.newPetRecord('unicorn', { age: 4, xp: 14, glow: 1, ride: true, fly: true, name: 'Sparkle' });
    const pup = DBG.newPetRecord('puppy', { age: 2, name: 'Biscuit', acc: 'party' });
    G.state.pets.push(uni, pup);
    G.state.eggs = [{ uid: 'trailer-egg', egg: 'mythic', prog: 4, need: 5 }];
    G.state.equipped = [uni.uid, pup.uid, 'trailer-egg'];
    G.rebuildPets();
    for (const p of G.pets) { p.tasks.length = 0; p.nextTask = 9999; }
    G.dayT = 0.42;
    G.player.teleport(-18, 18); G.player.yaw = Math.PI; G.player.camYaw = 0.25;
    G.player.camDist = P ? 14 : 11.5; G.player.camPitch = 0.3;
    G.ui.refreshHUD(); G.ui.refreshPets(); G.ui.refreshQuests(); G.ui.refreshTasks();
    // freeze CSS animations to the fake clock so UI motion is smooth in the video
    window.__animStart = new WeakMap();
    window.__syncAnims = () => {
      const now = performance.now();
      for (const a of document.getAnimations()) {
        if (!__animStart.has(a)) __animStart.set(a, now);
        a.pause();
        a.currentTime = now - __animStart.get(a);
      }
    };
  }, P);
  await page.clock.runFor(1500);

  const cdp = await ctx.newCDPSession(page);
  const at = {};
  const on = (sec, fn) => { (at[Math.round(sec * FPS)] = at[Math.round(sec * FPS)] || []).push(fn); };
  const ev = (f, a) => page.evaluate(f, a);
  // ---- shot 1: legendary hatch (hook)
  on(0, () => ev(() => G.hatchEgg(G.pets.find((p) => p.isEgg))));
  for (const t of [0.5, 0.9, 1.3]) on(t, () => page.mouse.click(P ? 270 : 640, P ? 420 : 380));
  on(3.2, async () => { await page.click('.hatch-input'); await page.keyboard.type('Blaze'); });
  on(4.2, () => page.click('.hatch-ok'));
  // ---- shot 2: walking through the plaza with three pets, earning coins
  on(4.25, () => ev((P) => { G.player.teleport(-18, 14); G.player.yaw = Math.PI; G.player.camYaw = 0.35; G.player.camDist = P ? 15 : 12; G.player.camPitch = 0.3; }, P));
  on(4.4, () => page.keyboard.down('KeyW'));
  on(5.6, () => ev(() => { const p = G.pets.find((x) => x.rec.sp === 'puppy'); DBG.completeTask(DBG.spawnTask(p, 'walk')); }));
  on(6.6, () => ev(() => { const p = G.pets.find((x) => x.rec.sp === 'phoenix') || G.pets[2]; DBG.completeTask(DBG.spawnTask(p, 'school')); }));
  on(7.2, () => ev(() => { G.pets.forEach((p) => p.pat()); }));
  on(8.6, () => page.keyboard.up('KeyW'));
  // ---- shot 3: flying the glowing unicorn over town
  on(8.8, () => ev((P) => {
    const uni = G.pets.find((p) => p.rec.sp === 'unicorn');
    G.toggleRide(uni.rec.uid);
    G.player.teleport(34, 92, 24); G.player.flying = true;
    G.player.camYaw = Math.atan2(34, 92); G.player.yaw = G.player.camYaw + Math.PI;
    G.player.camDist = P ? 15 : 12.5; G.player.camPitch = 0.22;
    document.querySelectorAll('.toast').forEach((t) => t.remove());
  }, P));
  on(9.0, () => page.keyboard.down('KeyW'));
  on(13.4, () => page.keyboard.up('KeyW'));
  // ---- shot 4: the town at night, pet grows up
  on(13.5, () => ev((P) => {
    G.toggleRide(G.player.mount.rec.uid);
    G.dayT = 0.86;
    G.player.teleport(-7, 15); G.player.yaw = Math.PI * 0.85; G.player.camYaw = 0.45;
    G.player.camDist = P ? 15 : 12; G.player.camPitch = 0.26;
    for (const p of G.pets) { p.teleportNear(G.player.pos); }
  }, P));
  on(14.8, () => ev(() => { const u = G.pets.find((p) => p.rec.sp === 'unicorn'); DBG.completeTask(DBG.spawnTask(u, 'sleepy')); }));

  const t0 = Date.now();
  for (let f = 0; f < N; f++) {
    for (const fn of at[f] || []) await fn();
    // gentle camera drift for a cinematic feel
    await ev((P) => { if (!G.cinematic) G.player.camYaw += (G.player.flying ? 0.0006 : -0.0016); }, P);
    await page.clock.runFor(1000 / FPS);
    await ev(() => window.__syncAnims());
    // CDP capture: Playwright's own screenshot waits for a rAF, which never fires on a paused clock
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, captureBeyondViewport: false, clip: { x: 0, y: 0, width: ctxOpts.viewport.width, height: ctxOpts.viewport.height, scale: ctxOpts.deviceScaleFactor } });
    fs.writeFileSync(`${OUT}/f${String(f).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64'));
    if (f % 30 === 0) console.log(`frame ${f}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  console.log('done');
  await browser.close();
})();
