// Egg hatching: rarity roll + the big reveal cinematic.
import * as THREE from 'three';
import { G, emit } from './ctx.js';
import { EGGS, SPECIES, RARITY, RARITY_ORDER, speciesOfEgg, featuredEgg } from '../data/pets.js';
import { weightedPick, pick, easeOutElastic, esc } from '../util.js';
import { cineRenderer } from '../gfx/thumbs.js';
import { setGuide } from './guide.js';
import { buildEgg } from '../models/egg.js';
import { buildPet, animatePet } from '../models/pet.js';
import { newPetRecord, discover, addXP, checkAchievements } from './progress.js';
import { sfx } from '../audio.js';
import { sdk } from '../sdk.js';

export function rollSpecies(eggId, { lucky = false, starter = false } = {}) {
  const egg = EGGS[eggId];
  let odds = { ...egg.odds };
  if (starter) odds = { R: 72, V: 22, L: 6 };
  if (lucky) for (const k of ['R', 'V', 'L']) if (odds[k]) odds[k] *= 2;
  if (eggId === featuredEgg() && odds.L) odds.L *= 2;
  let r = weightedPick(odds);
  // pity timer: guarantees a Legendary eventually
  if ((G.state.stats.sinceLegend || 0) >= 40 && egg.odds.L) r = 'L';
  let pool = speciesOfEgg(eggId).filter((s) => s.r === r);
  let i = RARITY_ORDER.indexOf(r);
  while (!pool.length && i > 0) { i--; pool = speciesOfEgg(eggId).filter((s) => s.r === RARITY_ORDER[i]); }
  if (!pool.length) pool = speciesOfEgg(eggId);
  return pick(pool).id;
}

// Hatches are queued: if two eggs finish at once, their reveals play one after another.
const queue = [];
let playing = false;

// Returns false when this egg can't hatch (already hatching, gone, or not an egg).
export function canHatch(ent) {
  return !!(ent && ent.isEgg && !ent.hatched && G.state.eggs.some((e) => e.uid === ent.rec.uid));
}

export function hatchEgg(ent) {
  if (!canHatch(ent)) return false;
  // lock this egg immediately so nothing (remaining tasks, feeding, ads, gems) can hatch it twice
  ent.hatched = true;
  ent.tasks.length = 0;
  ent.busy = null;
  if (G.guideTask && G.guideTask.ent === ent) { setGuide(null); G.guideTask = null; }

  const eggRec = ent.rec;
  const s = G.state;
  const lucky = s.luckyNext;
  s.luckyNext = false;
  const sp = rollSpecies(eggRec.egg, { lucky, starter: eggRec.starter });
  const rarity = SPECIES[sp].r;
  s.stats.sinceLegend = rarity === 'L' ? 0 : (s.stats.sinceLegend || 0) + 1;
  const isNew = !s.discovered[sp];
  const pet = newPetRecord(sp);
  // swap egg -> pet in state (same equip slot)
  s.eggs = s.eggs.filter((e) => e.uid !== eggRec.uid);
  s.pets.push(pet);
  const slot = s.equipped.indexOf(eggRec.uid);
  if (slot >= 0) s.equipped[slot] = pet.uid;
  s.stats.hatched++;
  if (rarity === 'L') s.stats.legendary++;
  discover(sp);
  addXP(25);
  emit('hatch', pet);
  checkAchievements();
  G.save();
  if (G.ui && G.ui.refreshTasks) { G.ui.refreshTasks(); G.ui.refreshPets(); }
  // the egg stays visible in the world until its own reveal has played
  ent.revealUid = pet.uid;
  G.pendingReveal.add(pet.uid);
  queue.push({ eggId: eggRec.egg, pet, isNew });
  if (!playing) playNext();
  return true;
}

function playNext() {
  const job = queue.shift();
  if (!job) {
    playing = false;
    G.cinematic = false;
    if (!G.modalCount) sdk.gameplayStart();
    // natural break: a midgame ad after the celebration (never on the first hatches)
    if (G.state.stats.hatched >= 3) sdk.midgame();
    return;
  }
  playing = true;
  playCinematic(job.eggId, job.pet, job.isNew, () => {
    try {
      G.pendingReveal.delete(job.pet.uid);
      G.rebuildPets();
      const e = G.pets.find((p) => p.rec.uid === job.pet.uid);
      if (e) e.rebuild(true);
      if (!G.state.firstHatch) { G.state.firstHatch = true; emit('firsthatch', job.pet); }
      G.save();
    } catch (e) {
      console.error('after hatch', e);
    } finally {
      playNext();
    }
  });
}

function playCinematic(eggId, pet, isNew, onDone) {
  const sp = SPECIES[pet.sp];
  const rar = RARITY[sp.r];
  G.cinematic = true;
  sdk.gameplayStop();
  // everything below is local to this cinematic, so overlapping calls can never clash
  const overlay = document.createElement('div');
  overlay.className = 'hatch-overlay';
  overlay.style.setProperty('--rc', rar.color);
  overlay.innerHTML = `
    <div class="hatch-rays"></div>
    <div class="hatch-glow"></div>
    <div class="hatch-title">Hatching ${esc(EGGS[eggId].name)}...</div>
    <div class="hatch-tap">Tap to crack it open!</div>
    <div class="hatch-canvas"></div>
    <div class="hatch-result">
      ${isNew ? '<div class="hatch-new">NEW!</div>' : ''}
      <div class="hatch-top"><div class="hatch-rarity">${rar.name}</div><div class="hatch-name">${esc(sp.name)}</div></div>
      <div class="hatch-form">
        <input class="hatch-input" maxlength="16" placeholder="Name your ${esc(sp.name)}..." />
        <button class="btn btn-green hatch-ok">Awesome!</button>
      </div>
    </div>
    <div class="hatch-flash"></div>`;
  document.getElementById('ui').appendChild(overlay);
  const input = overlay.querySelector('.hatch-input');

  let done = false, raf = 0, stage = null, scene = null, safety = 0;
  const showForm = () => {
    if (done || overlay.classList.contains('show-form')) return;
    overlay.classList.add('revealed', 'show-form');
    if (!('ontouchstart' in window)) { try { input.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  };
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(safety);
    cancelAnimationFrame(raf);
    const name = input.value.trim().slice(0, 16);
    if (name) pet.name = name;
    try { if (scene && stage) scene.remove(stage); } catch (e) { /* ignore */ }
    overlay.remove();
    sfx('click');
    onDone();
  };
  overlay.querySelector('.hatch-ok').addEventListener('click', finish);
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(); });
  // whatever happens to the 3D view, the player can always continue
  safety = setTimeout(showForm, 9000);

  try {
    const ctx = cineRenderer();
    const { renderer, camera } = ctx;
    scene = ctx.scene;
    const dom = renderer.domElement;
    const holder = overlay.querySelector('.hatch-canvas');
    const sz = Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.66);
    renderer.setSize(sz, sz, false);
    dom.style.width = dom.style.height = sz + 'px';
    holder.appendChild(dom);

    stage = new THREE.Group();
    scene.add(stage);
    const egg = buildEgg(eggId);
    egg.scale.setScalar(2.0);
    stage.add(egg);
    const petModel = buildPet({ ...pet, age: 0 }, {});
    petModel.scale.setScalar(0.001);
    stage.add(petModel);
    camera.position.set(0, 1.5, 5.6);
    camera.lookAt(0, 0.95, 0);
    const eggMat = egg.userData.mesh.material;
    eggMat.emissive = new THREE.Color(rar.color);
    eggMat.emissiveIntensity = 0;
    const shells = [];

    let t = 0, phase = 0, crackAt = 2.6, wobT = 0, last = performance.now();
    const ord = rar.order;
    overlay.addEventListener('pointerdown', () => { if (phase === 0) { crackAt -= 0.3; wobT = 0; sfx('wobble'); } });
    const loop = () => {
      if (done) return;
      try {
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        t += dt;
        if (phase === 0) {
          const k = Math.min(1, t / crackAt);
          wobT -= dt;
          if (wobT <= 0) { wobT = 0.45 - k * 0.3; sfx('wobble'); }
          egg.rotation.z = Math.sin(t * (8 + k * 30)) * (0.08 + k * 0.32);
          egg.position.y = Math.abs(Math.sin(t * 10)) * k * 0.15;
          if (ord >= 2) eggMat.emissiveIntensity = Math.max(0, (k - 0.5) * 2) * (0.6 + 0.4 * Math.sin(t * 20));
          if (t >= crackAt) {
            phase = 1; t = 0;
            sfx('crack');
            overlay.classList.add('flash');
            egg.visible = false;
            for (let i = 0; i < 8; i++) {
              const sh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6, 0, Math.PI), eggMat);
              sh.position.set(0, 1.0, 0);
              sh.userData.v = new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 3);
              sh.userData.r = new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0);
              stage.add(sh); shells.push(sh);
            }
            setTimeout(() => sfx('reveal', ord), 120);
            overlay.classList.add('revealed');
            if (ord >= 3) sdk.happytime();
            if (ord >= 4) overlay.classList.add('legendary');
          }
        } else {
          const k = Math.min(1, t / 0.9);
          petModel.scale.setScalar(Math.max(0.001, 1.9 * easeOutElastic(k)));
          petModel.rotation.y = t < 1.2 ? (1 - k) * Math.PI * 2 : Math.sin(t * 0.8) * 0.5;
          animatePet(petModel, dt, { speed: 0, state: t < 2.4 ? 'happy' : 'idle' });
          for (const sh of shells) {
            sh.userData.v.y -= 12 * dt;
            sh.position.addScaledVector(sh.userData.v, dt);
            sh.rotation.x += sh.userData.r.x * dt; sh.rotation.y += sh.userData.r.y * dt;
          }
          if (t > 1.0 && phase === 1) { phase = 2; showForm(); }
        }
        renderer.render(scene, camera);
      } catch (e) {
        console.error('hatch cinematic', e);
        showForm();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
  } catch (e) {
    // 3D setup failed: still reveal the result so the game never gets stuck
    console.error('hatch cinematic setup', e);
    showForm();
  }
}
