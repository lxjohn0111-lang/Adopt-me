// Renders the three CrazyGames covers (needs `npx vite preview --port 4173` running).
// usage: node tools/covers.cjs crazygames-upload/covers
const { chromium } = require('playwright');
const OUT = process.argv[2];
const SHOTS = [
  ['cover-landscape-1920x1080.png', { width: 1280, height: 720 }, 1.5, 'landscape'],
  ['cover-portrait-800x1200.png', { width: 400, height: 600 }, 2, 'portrait'],
  ['cover-square-800x800.png', { width: 400, height: 400 }, 2, 'square'],
];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [file, viewport, dpr, kind] of SHOTS) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr });
    await ctx.route('**/sdk.crazygames.com/**', (r) => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    await page.goto('http://localhost:4173/?debug&capture', { waitUntil: 'load' });
    await page.waitForFunction(() => window.G && G.time > 0.5, null, { timeout: 120000 });
    await page.evaluate((kind) => {
      G.state.onboard = 99; G.onboardHold = false; G.state.eggs = []; G.state.equipped = []; G.rebuildPets();
      document.getElementById('ui').style.display = 'none';
      G.dayT = 0.36;
      G.timeScale = 0.0001; // freeze the world for a clean pose
      for (const n of G.npcs.list) if (n.kind === 'villager') { n.pos.set(900, 0, 900); n.path = []; n.wait = 1e9; }
      // player stands in the plaza facing the camera, the Hatchery behind
      G.player.teleport(0, 20); G.player.yaw = 0; G.player.camYaw = 0;
      G.player.camDist = kind === 'landscape' ? 7.2 : kind === 'portrait' ? 9.5 : 8.2;
      G.player.camPitch = kind === 'portrait' ? 0.2 : 0.16;
      G.player.setHat('crown');
      const cast = [
        ['phoenix', { age: 5 }, -2.4, 1.1, 0.35], ['unicorn', { age: 5, glow: 1 }, 2.5, 0.6, -0.45],
        ['puppy', { age: 3, acc: 'party' }, -1.0, 2.4, 0.2], ['kitten', { age: 3, acc: 'bow' }, 1.2, 2.6, -0.2],
        ['redpanda', { age: 4 }, -3.6, 2.7, 0.5], ['galaxydragon', { age: 5 }, 3.9, -0.6, -0.6],
        ['bunny', { age: 2, acc: 'flower' }, 0.1, 3.3, 0],
      ];
      for (const [sp, o, dx, dz, ry] of cast) {
        const m = DBG.buildPet({ sp, ...o });
        m.position.set(dx, G.world.groundAt(dx, 20 + dz, 5), 20 + dz);
        m.rotation.y = ry;
        G.scene.add(m);
      }
      const logo = document.createElement('div');
      logo.innerHTML = '<div class="cv-logo">Paw<span>topia</span></div><div class="cv-sub">Adopt &bull; Hatch &bull; Raise</div>';
      logo.className = 'cv cv-' + kind;
      document.body.appendChild(logo);
      const st = document.createElement('style');
      st.textContent = `
        .cv { position: fixed; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; pointer-events: none; z-index: 200; }
        .cv-landscape { top: 4%; } .cv-portrait { top: 5%; } .cv-square { top: 4%; }
        .cv-logo { font-family: Fredoka, sans-serif; font-weight: 700; color: #fff; line-height: 1; -webkit-text-stroke: 3px #2b6fd6; text-shadow: 0 6px 0 #2b6fd6, 0 12px 30px rgba(0,0,40,.35); letter-spacing: 1px; }
        .cv-logo span { color: #ffe066; -webkit-text-stroke: 3px #e09a00; text-shadow: 0 6px 0 #e09a00, 0 12px 30px rgba(0,0,40,.35); }
        .cv-landscape .cv-logo { font-size: 128px; } .cv-portrait .cv-logo { font-size: 72px; } .cv-square .cv-logo { font-size: 70px; }
        .cv-sub { margin-top: 10px; font-family: Fredoka, sans-serif; font-weight: 700; color: #fff; background: #ff6fae; border: 4px solid #fff; border-radius: 99px; padding: 4px 20px; box-shadow: 0 5px 0 #d9437f; }
        .cv-landscape .cv-sub { font-size: 30px; } .cv-portrait .cv-sub, .cv-square .cv-sub { font-size: 17px; padding: 3px 14px; border-width: 3px; }`;
      document.head.appendChild(st);
    }, kind);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/${file}` });
    console.log('wrote', file);
    await ctx.close();
  }
  await browser.close();
})();
