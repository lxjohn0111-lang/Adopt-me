// Egg hatching: rarity roll + the big reveal cinematic.
import * as THREE from 'three';
import { G, emit } from './ctx.js';
import { EGGS, SPECIES, RARITY, RARITY_ORDER, speciesOfEgg, featuredEgg } from '../data/pets.js';
import { weightedPick, pick, easeOutElastic, esc } from '../util.js';
import { fxRenderer } from '../gfx/thumbs.js';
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

let overlay = null;
export function hatchEgg(ent) {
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
  playCinematic(eggRec.egg, pet, isNew, () => {
    G.rebuildPets();
    const e = G.pets.find((p) => p.rec.uid === pet.uid);
    if (e) e.rebuild(true);
    if (!s.firstHatch) { s.firstHatch = true; emit('firsthatch', pet); }
    G.save();
    // natural break: show a midgame ad after the celebration (not on the very first hatches)
    if (s.stats.hatched >= 3) sdk.midgame();
  });
}

function playCinematic(eggId, pet, isNew, onDone) {
  const sp = SPECIES[pet.sp];
  const rar = RARITY[sp.r];
  G.cinematic = true;
  sdk.gameplayStop();
  const { renderer, scene, camera } = fxRenderer();
  const dom = renderer.domElement;
  overlay = document.createElement('div');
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
  const holder = overlay.querySelector('.hatch-canvas');
  const sz = Math.min(window.innerWidth, window.innerHeight) * 0.66;
  renderer.setSize(sz, sz, false);
  dom.style.width = dom.style.height = sz + 'px';
  holder.appendChild(dom);

  const stage = new THREE.Group();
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

  let t = 0, phase = 0, crackAt = 2.6, wobT = 0, last = performance.now(), raf;
  const ord = rar.order;
  overlay.addEventListener('pointerdown', () => { if (phase === 0) { crackAt -= 0.3; wobT = 0; sfx('wobble'); } });
  function loop() {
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
        // shell pieces fly away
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
      const s = 1.9 * easeOutElastic(k);
      petModel.scale.setScalar(Math.max(0.001, s));
      petModel.rotation.y = t < 1.2 ? (1 - k) * Math.PI * 2 : Math.sin(t * 0.8) * 0.5;
      animatePet(petModel, dt, { speed: 0, state: t < 2.4 ? 'happy' : 'idle' });
      for (const sh of shells) {
        sh.userData.v.y -= 12 * dt;
        sh.position.addScaledVector(sh.userData.v, dt);
        sh.rotation.x += sh.userData.r.x * dt; sh.rotation.y += sh.userData.r.y * dt;
      }
      if (t > 1.0 && phase === 1) { phase = 2; overlay.classList.add('show-form'); const inp = overlay.querySelector('.hatch-input'); if (inp && !('ontouchstart' in window)) inp.focus({ preventScroll: true }); }
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  loop();
  const finish = () => {
    const name = overlay.querySelector('.hatch-input').value.trim().slice(0, 16);
    if (name) pet.name = name;
    cancelAnimationFrame(raf);
    scene.remove(stage);
    overlay.remove();
    overlay = null;
    G.cinematic = false;
    sdk.gameplayStart();
    sfx('click');
    onDone();
  };
  overlay.querySelector('.hatch-ok').addEventListener('click', finish);
  overlay.querySelector('.hatch-input').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(); });
}
