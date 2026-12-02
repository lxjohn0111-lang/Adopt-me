// Pawtopia — boot sequence, CrazyGames lifecycle, main loop and glue logic.
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './style.css';
import * as THREE from 'three';
import { G, emit, on } from './game/ctx.js';
import { sdk } from './sdk.js';
import { loadState, saveState, wipeState } from './save.js';
import { audio, sfx, ambientUpdate } from './audio.js';
import { createSky } from './gfx/sky.js';
import { buildWater } from './gfx/water.js';
import { buildTown } from './world/town.js';
import { initFx } from './game/fx.js';
import { initGuide, updateGuide, setGuide } from './game/guide.js';
import { initTasks, updateTasks, spawnTask, completeTask, feedTask } from './game/tasks.js';
import { Player, buildToy } from './game/player.js';
import { PetEntity } from './game/petEntity.js';
import { buildPet as buildPetModel } from './models/pet.js';
import { House } from './game/house.js';
import { NPCs } from './game/npcs.js';
import { Collectibles } from './game/collectibles.js';
import { ensureTraders } from './game/trade.js';
import { initQuests, onboardStart, checkVisits, loginClaimable } from './game/quests.js';
import { hatchEgg } from './game/hatch.js';
import { initInteract, updateInteract } from './game/interact.js';
import { initInput, pollInput, takeAction, input } from './game/input.js';
import { newPetRecord, discover, checkAchievements, addCoins, findRec, addXP } from './game/progress.js';
import { initHUD, updateHUD, refreshPets, refreshTasks, refreshActions } from './ui/hud.js';
import { initPanels } from './ui/panels.js';
import { closeTopModal, toast, bigToast, ICON } from './ui/core.js';
import { ITEMS } from './data/items.js';
import { SPECIES, SPECIES_LIST, GLOW_NAMES, petDisplayName } from './data/pets.js';
import { petSlots, ONBOARD } from './data/quests.js';
import { isMobile, nextFrame, fmt, clamp } from './util.js';
import { heightAt } from './world/terrain.js';

if (location.search.includes('debug')) { window.G = G; window.DBG = { spawnTask: (...a) => spawnTask(...a), completeTask: (...a) => completeTask(...a), feedTask: (...a) => feedTask(...a), addXP: (n) => addXP(n), newPetRecord: (...a) => newPetRecord(...a), buildPet: (...a) => buildPetModel(...a), species: () => SPECIES_LIST.map((s) => s.id) }; }
const loaderEl = document.getElementById('loader');
const fillEl = loaderEl.querySelector('.fill');
const tipEl = loaderEl.querySelector('.tip');
const TIPS = ['Hatching eggs...', 'Fluffing the clouds...', 'Teaching puppies to fetch...', 'Planting flowers...', 'Polishing Star Shards...', 'Waking up the town...'];
let tipI = 0;
async function progress(p) {
  fillEl.style.width = Math.round(p * 100) + '%';
  if (Math.random() < 0.5) tipEl.textContent = TIPS[tipI++ % TIPS.length];
  await nextFrame();
}

// ?capture: used to record store videos/covers at full output resolution
const CAPTURE = location.search.includes('capture');
function resolveQuality(q) {
  if (CAPTURE) return 'high';
  if (q && q !== 'auto') return q;
  if (isMobile()) return 'low';
  const cores = navigator.hardwareConcurrency || 4;
  return cores <= 4 ? 'medium' : 'high';
}

let renderer, scene, camera, sky, water;

async function boot(hotState) {
  await progress(0.02);
  await sdk.init();
  sdk.loadingStart();
  const { state, fresh } = await loadState(hotState);
  G.state = state;
  G.fresh = fresh;
  G.quality = resolveQuality(state.settings.quality);
  // CrazyGames username for the name tag (only on a fresh save)
  if (fresh) {
    const u = await sdk.fetchUser();
    if (u && u.username) state.name = String(u.username).slice(0, 16);
  }
  await progress(0.06);

  const canvas = document.getElementById('game');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: G.quality !== 'low', powerPreference: 'high-performance', stencil: false });
  G.basePR = CAPTURE ? (window.devicePixelRatio || 1) : Math.min(window.devicePixelRatio || 1, G.quality === 'high' ? 1.75 : G.quality === 'medium' ? 1.3 : 1);
  renderer.setPixelRatio(G.basePR);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = G.quality !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 1100);
  G.renderer = renderer; G.scene = scene; G.camera = camera;

  try { await Promise.race([document.fonts.load('700 64px Fredoka'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* ignore */ }
  sky = createSky(scene, G.quality);
  water = buildWater();
  scene.add(water.mesh);
  await progress(0.1);
  G.world = await buildTown(scene, (p) => progress(0.1 + p * 0.7), G.quality);
  initFx(scene);
  initGuide(scene);
  initTasks(scene);
  G.ui = {};
  G.player = new Player(scene);
  new House(scene);
  await progress(0.84);
  new NPCs(scene);
  new Collectibles(scene);
  ensureTraders();
  initHUD();
  initPanels();
  initInteract();
  initInput(canvas);
  G.rebuildPets();
  initQuests();
  applyAudio();
  await progress(0.94);

  // spawn in the plaza facing the Hatchery
  G.player.teleport(0, 13.5);
  G.player.camYaw = 0;
  G.dayT = 0.3;
  renderer.compile(scene, camera);
  await progress(1);

  loaderEl.classList.add('hide');
  setTimeout(() => loaderEl.remove(), 600);
  sdk.loadingStop();
  sdk.gameplayStart();
  last = performance.now();
  requestAnimationFrame(frame);

  // first interaction unlocks audio (browser autoplay policy)
  const unlock = () => { audio.unlock(); applyAudio(); };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);

  setTimeout(() => {
    if (G.state.onboard < ONBOARD.length) {
      onboardStart();
      if (G.state.onboard === 0) bigToast('Welcome to Pawtopia!', 'Hatch your egg and raise a pet 🐾', '#7dffd6');
    }
    welcomeBack();
  }, 900);
  setTimeout(() => { if (G.state.onboard >= ONBOARD.length && loginClaimable() && !G.modalCount && !G.cinematic) G.ui.open('daily'); }, 5000);
  setInterval(() => G.save(), 15000);
  // keep progress across live republishes when running as a Claude artifact
  try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => G.state); } catch (e) { /* not hosted */ }
}

function applyAudio() {
  const s = G.state.settings;
  audio.setVolumes(s.music, s.sfx);
  audio.setMuted(sdk.muted);
}
sdk.onMuteChange = (m) => audio.setMuted(m);
sdk.onAdStart = () => { G.adPlaying = true; audio.setAdMuted(true); };
sdk.onAdEnd = () => { G.adPlaying = false; audio.setAdMuted(false); last = performance.now(); };

// ---------------------------------------------------------------- offline earnings
function welcomeBack() {
  const s = G.state;
  if (G.fresh || !s.pets.length) return;
  const mins = Math.min(8 * 60, (Date.now() - (s.lastSeen || Date.now())) / 60000);
  if (mins < 15) return;
  const coins = Math.min(2000, Math.floor(mins * (1.5 + s.pets.length * 0.4)));
  if (coins < 20) return;
  const el = document.createElement('div');
  el.className = 'welcome';
  el.innerHTML = `<h3>Welcome back! 💕</h3><p style="margin:4px 0 10px;font-weight:600">Your pets missed you and found <b>${fmt(coins)} coins</b> while you were away!</p>
    <div class="row" style="justify-content:center"><button class="btn btn-green" data-w="1">Collect</button><button class="btn btn-purple" data-w="3">${ICON.ad.replace('<svg', '<svg class="ico"')} Collect x3</button></div>`;
  document.getElementById('ui').appendChild(el);
  let claimed = false;
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-w]');
    if (!b || claimed) return;
    claimed = true; // one payout only, even on double clicks
    el.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    let mult = 1;
    if (b.dataset.w === '3') { const ok = await sdk.rewarded(); mult = ok ? 3 : 1; }
    el.remove();
    addCoins(coins * mult, { pos: G.player.pos.clone().setY(G.player.pos.y + 2) });
    sfx('coins');
    G.save();
  });
}

// ---------------------------------------------------------------- pet management (G API)
G.save = () => { if (G.state) saveState(G.state); };
G.hatchEgg = (ent) => hatchEgg(ent);

G.rebuildPets = () => {
  const s = G.state;
  s.equipped = s.equipped.filter((u) => findRec(u));
  const slots = petSlots(s.level);
  if (s.equipped.length > slots) s.equipped.length = slots;
  // remove entities no longer equipped (or whose record changed type)
  for (const ent of G.pets.slice()) {
    if (ent.revealUid && G.pendingReveal.has(ent.revealUid) && s.equipped.includes(ent.revealUid)) continue;
    const rec = findRec(ent.rec.uid);
    if (!s.equipped.includes(ent.rec.uid) || !rec) {
      if (G.player && G.player.mount === ent) G.toggleRide(ent.rec.uid);
      ent.dispose();
      G.pets.splice(G.pets.indexOf(ent), 1);
    }
  }
  s.equipped.forEach((u, i) => {
    if (G.pendingReveal.has(u)) { const egg = G.pets.find((p) => p.revealUid === u); if (egg) { egg.slot = i; return; } }
    let ent = G.pets.find((p) => p.rec.uid === u);
    if (!ent) { ent = new PetEntity(findRec(u), i); G.pets.push(ent); }
    ent.slot = i;
  });
  G.pets.sort((a, b) => a.slot - b.slot);
  if (G.ui && G.ui.refreshPets) { refreshPets(); refreshTasks(); }
};
G.equip = (uid) => {
  const s = G.state;
  if (s.equipped.includes(uid)) return true;
  if (s.equipped.length >= petSlots(s.level)) {
    toast('All pet slots are full — unequip one first!', { color: '#ffcf3a', sub: 'More slots unlock at level 5 and 12' });
    sfx('error');
    return false;
  }
  s.equipped.push(uid);
  G.rebuildPets();
  sfx('pop');
  const ent = G.pets.find((p) => p.rec.uid === uid);
  if (ent) G.fx.burst(ent.pos, 'sparkle', 14, { color: '#ffe066' });
  G.save();
  return true;
};
G.unequip = (uid) => {
  G.state.equipped = G.state.equipped.filter((u) => u !== uid);
  G.rebuildPets();
  G.save();
};
G.rebuildPetVisual = (uid, celebrate) => {
  const ent = G.pets.find((p) => p.rec.uid === uid);
  if (ent) ent.rebuild(celebrate);
  refreshPets();
};
G.toggleRide = (uid) => {
  const pl = G.player;
  const ent = G.pets.find((p) => p.rec.uid === uid);
  if (pl.mount) {
    const was = pl.mount;
    was.setRiding(false);
    was.teleportNear(pl.pos);
    pl.mount = null; pl.flying = false;
    if (was === ent || !ent) { refreshPets(); return; }
  }
  if (!ent || ent.isEgg || !(ent.rec.ride || ent.rec.fly)) return;
  if (pl.board) pl.setGear(null);
  ent.clearActivities();
  ent.setRiding(true);
  pl.mount = ent;
  sfx('whoosh');
  G.fx.burst(pl.pos, 'sparkle', 16, { color: '#7dffd6' });
  if (ent.rec.fly) toast('🪽 Press Space (or ⬆️) to take off! Shift/C to go down', { color: '#7dffd6', time: 4500 });
  refreshPets();
};
G.toggleGear = (id) => {
  const s = G.state;
  const owned = ['hoverboard', 'scooter', 'skateboard'].filter((g) => s.gear[g]);
  if (!owned.length) { toast('Buy a skateboard or scooter at Pet Mart!', { color: '#ffcf3a' }); return; }
  if (G.player.mount) G.toggleRide(G.player.mount.rec.uid);
  if (s.activeGear && (!id || id === s.activeGear)) G.player.setGear(null);
  else G.player.setGear(id || owned[0]);
  sfx('pop');
  refreshActions();
};
G.holdToy = (id) => { G.player.setHeldToy(id); refreshActions(); refreshTasks(); };

let thrown = null;
G.throwToy = () => {
  const s = G.state;
  if (!s.heldToy) { toast('Hold a toy first (Backpack → Toys)', { color: '#ffcf3a' }); return; }
  const fetchers = G.pets.filter((p) => !p.isEgg && !p.riding && !p.busy && !p.fetch);
  if (!fetchers.length) { toast(G.pets.some((p) => !p.isEgg) ? 'Your pet is busy!' : 'You need a hatched pet to play fetch!', { color: '#ffcf3a' }); return; }
  if (thrown) return;
  const pl = G.player;
  const it = ITEMS[s.heldToy];
  const dirX = -Math.sin(pl.camYaw), dirZ = -Math.cos(pl.camYaw);
  const to = new THREE.Vector3(pl.pos.x + dirX * it.throwDist, 0, pl.pos.z + dirZ * it.throwDist);
  if (G.inHouse) G.house.resolve(to, 0.5); else { G.world.resolve(to, 0.5, 1); if (heightAt(to.x, to.z) < -1.4) { to.x = pl.pos.x + dirX * 4; to.z = pl.pos.z + dirZ * 4; } }
  to.y = G.inHouse ? 0.25 : G.world.groundAt(to.x, to.z, 5) + 0.25;
  const mesh = buildToy(s.heldToy);
  const from = pl.pos.clone().setY(pl.pos.y + 1.6);
  mesh.position.copy(from);
  scene.add(mesh);
  thrown = { mesh, from, to, t: 0, dur: 0.55 + it.throwDist / 60, toy: s.heldToy, fetchers };
  if (pl.toyModel) pl.toyModel.visible = false;
  pl.throwAnim = 0.3;
  sfx('throw');
};
function updateThrown(dt) {
  if (!thrown) {
    if (G.player.toyModel && !G.pets.some((p) => p.fetch)) G.player.toyModel.visible = true;
    return;
  }
  thrown.t += dt;
  const k = Math.min(1, thrown.t / thrown.dur);
  const p = thrown.mesh.position;
  p.lerpVectors(thrown.from, thrown.to, k);
  p.y += Math.sin(k * Math.PI) * 4;
  thrown.mesh.rotation.x += dt * 12;
  if (k >= 1) {
    scene.remove(thrown.mesh);
    sfx('squeak');
    G.fx.burst(thrown.to, 'dust', 5);
    // only pets that are still out with you (and free) chase the toy
    for (const f of thrown.fetchers) if (G.pets.includes(f) && !f.riding && !f.busy && !f.isEgg) f.startFetch(thrown.to, thrown.toy);
    thrown = null;
  }
}

G.fuse = (uids) => {
  const s = G.state;
  const pets = uids.map((u) => s.pets.find((p) => p.uid === u)).filter(Boolean);
  if (pets.length !== 4) return null;
  const sp = pets[0].sp, glow = (pets[0].glow || 0) + 1;
  const rec = newPetRecord(sp, { glow, ride: pets.some((p) => p.ride), fly: pets.some((p) => p.fly), name: pets.find((p) => p.name)?.name || '' });
  const wasEquipped = s.equipped.findIndex((u) => uids.includes(u));
  s.pets = s.pets.filter((p) => !uids.includes(p.uid));
  s.equipped = s.equipped.filter((u) => !uids.includes(u));
  s.pets.push(rec);
  if (wasEquipped >= 0) s.equipped.splice(Math.min(wasEquipped, s.equipped.length), 0, rec.uid);
  s.stats.fused++;
  if (glow === 2) s.stats.prism++;
  discover(sp, glow);
  checkAchievements();
  G.rebuildPets();
  sfx('levelup');
  sdk.happytime();
  bigToast(`${GLOW_NAMES[glow]} ${SPECIES[sp].name}!`, 'Fusion complete ✨', '#7dffd6');
  G.fx.confetti(G.player.pos, 100);
  G.fx.burst(G.player.pos, 'glow', 40, { color: '#7dffd6', spread: 4 });
  emit('fuse', rec);
  G.save();
  return rec;
};
G.resetAll = () => {
  G.resetting = true;
  G.save = () => {};
  wipeState();
  setTimeout(() => location.reload(), 100);
};
G.applyQuality = () => {};

// click/tap on a pet = head pat
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
input.clickHandlers.push((x, y) => {
  if (G.buildMode || G.modalCount || G.cinematic) return;
  mouse.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const targets = G.pets.filter((p) => !p.riding).map((p) => p.model);
  const hits = ray.intersectObjects(targets, true);
  let ent = null;
  if (hits.length) {
    let o = hits[0].object;
    while (o && !o.userData.entity) o = o.parent;
    if (o) ent = o.userData.entity;
  }
  if (!ent) {
    // forgiving fallback: closest pet on screen within ~60px
    let bd = 60;
    for (const p of G.pets) {
      if (p.riding) continue;
      const v = p.pos.clone(); v.y += 0.5; v.project(camera);
      const d = Math.hypot((v.x * 0.5 + 0.5) * window.innerWidth - x, (-v.y * 0.5 + 0.5) * window.innerHeight - y);
      if (v.z < 1 && d < bd) { bd = d; ent = p; }
    }
  }
  if (!ent) return;
  if (ent.isEgg) { sfx('wobble'); G.fx.burst(ent.pos, 'sparkle', 6); return; }
  ent.pat();
});

// ---------------------------------------------------------------- main loop
let last = 0, fpsAcc = 0, fpsN = 0, slowT = 0;
const focus = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  if (dt <= 0) return;
  if (G.timeScale) dt *= G.timeScale;
  if (G.adPlaying || G.resetting) return;
  try { step(dt); } catch (e) {
    // never let one bad frame freeze the game; report each distinct error once
    if (!frameErrors.has(e.message)) { frameErrors.add(e.message); console.error('frame error', e); }
  }
}
const frameErrors = new Set();
function step(dt) {
  G.time += dt;
  G.dt = dt;
  G.state.playTime += dt;

  pollInput();
  if (takeAction('escape')) { if (G.buildMode && !G.modalCount) G.ui.closeBuild(); else closeTopModal(); }
  if (G.modalCount && !G.cinematic) {
    // B / M toggle their panels closed again
    if (takeAction('bag') || takeAction('map')) closeTopModal();
  }
  if (!G.modalCount && !G.cinematic) {
    if (takeAction('bag')) G.ui.open('bag');
    if (takeAction('map')) G.ui.open('map');
    if (takeAction('gear')) G.toggleGear();
    if (takeAction('throw')) G.throwToy();
    if (takeAction('rotate') && G.buildMode) G.house.rotateGhost();
    if (takeAction('ride')) {
      const r = G.player.mount || G.pets.find((p) => !p.isEgg && (p.rec.ride || p.rec.fly));
      if (r) G.toggleRide(r.rec.uid); else toast('Use a Saddle or Wing Potion on a pet to ride it!', { color: '#ffcf3a' });
    }
  } else {
    // keys pressed while a menu/cinematic is open must not fire after it closes
    input.actions.clear();
  }

  // day / night (days are long, nights short and cozy)
  const sunUp = G.dayT > 0.23 && G.dayT < 0.77;
  G.dayT = (G.dayT + dt * (sunUp ? 0.54 / 660 : 0.46 / 200)) % 1;
  focus.copy(G.player.pos);
  G.night = sky.update(G.dayT, G.time, focus, dt);
  if (G.inHouse) { sky.hemi.intensity = Math.max(sky.hemi.intensity, 1.0); sky.sun.intensity = Math.max(sky.sun.intensity, 1.3); }
  audio.setNight(G.night);

  G.player.update(dt);
  for (const p of G.pets) p.update(dt);
  updateThrown(dt);
  updateTasks(dt);
  G.npcs.update(dt);
  G.collect.update(dt, G.time);
  G.house.update(dt);
  G.world.update(G.time, dt, G.night);
  water.update(G.time, G.night);
  G.fx.update(dt);
  updateGuide(dt, G.time);
  updateInteract();
  checkVisits();
  ambientUpdate(dt, !G.inHouse && Math.hypot(G.player.pos.x, G.player.pos.z) > 50);

  G.player.updateCamera(dt);
  renderer.render(scene, camera);
  updateHUD(dt);

  // adaptive resolution: keep it smooth on weaker machines
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 2) {
    const fps = fpsN / fpsAcc;
    fpsAcc = 0; fpsN = 0;
    if (fps < 38) slowT++; else slowT = 0;
    if (slowT >= 2 && renderer.getPixelRatio() > 0.7 && !CAPTURE) { renderer.setPixelRatio(Math.max(0.7, renderer.getPixelRatio() - 0.2)); slowT = 0; }
  }
}

window.addEventListener('resize', () => {
  if (!renderer) return;
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { G.save(); audio.suspend(); }
  else { audio.resume(); last = performance.now(); }
});
window.addEventListener('pagehide', () => G.save());
window.addEventListener('beforeunload', () => G.save());

function start(data) {
  boot(data && data.v ? data : null).catch((e) => {
    console.error(e);
    tipEl.textContent = 'Oops! Something went wrong loading the game. Please refresh.';
  });
}
const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
