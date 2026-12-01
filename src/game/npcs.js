// Townsfolk NPCs: wandering villagers with pets (some riding or flying them),
// shopkeepers at every store, and traders at the Trade Plaza.
import * as THREE from 'three';
import { G } from './ctx.js';
import { buildAvatar, animateAvatar, HAIR_STYLES, SKIN_TONES, HAIR_COLORS, CLOTH_COLORS } from '../models/avatar.js';
import { buildPet, animatePet } from '../models/pet.js';
import { SPECIES_LIST } from '../data/pets.js';
import { HAT_ORDER } from '../data/items.js';
import { pick, rand, angleDamp, damp } from '../util.js';

const NAMES = ['Mia', 'Leo', 'Ava', 'Noah', 'Zoe', 'Kai', 'Ruby', 'Max', 'Lily', 'Finn', 'Nora', 'Theo', 'Ivy', 'Milo', 'Luna', 'Ezra'];
const SHOPKEEPERS = [
  { zone: 'hatchery', name: 'Professor Pip', hat: 'wizard' },
  { zone: 'market', name: 'Marty', hat: 'cap' },
  { zone: 'furniture', name: 'Hazel', hat: 'chef' },
  { zone: 'hats', name: 'Felix', hat: 'tophat' },
  { zone: 'vet', name: 'Dr. Lin', hat: null },
  { zone: 'school', name: 'Ms. Maple', hat: null },
  { zone: 'pizza', name: 'Chef Tony', hat: 'chef' },
  { zone: 'salon', name: 'Fifi', hat: 'bow' },
  { zone: 'grotto', name: 'Glimmer', hat: 'halo' },
];
export const TRADER_NAMES = ['Trader Tilly', 'Swapper Sam', 'Dealer Dot'];

function randomLook(extra = {}) {
  return {
    skin: pick(SKIN_TONES), hair: pick(HAIR_STYLES.slice(0, 7)), hairColor: pick(HAIR_COLORS),
    shirt: pick(CLOTH_COLORS), pants: pick(['#3d4a6b', '#2b2b38', '#6b4a3a', '#3a6b8a', '#8a3a5a']),
    hat: Math.random() < 0.4 ? pick(HAT_ORDER) : null, ...extra,
  };
}
function randomPetRec() {
  const w = { C: 40, U: 30, R: 18, V: 9, L: 4 };
  const pool = SPECIES_LIST.filter((s) => Math.random() * 100 < w[s.r] * 1.4);
  const sp = pick(pool.length ? pool : SPECIES_LIST);
  return { sp: sp.id, age: 2 + Math.floor(Math.random() * 4), glow: Math.random() < 0.12 ? (Math.random() < 0.2 ? 2 : 1) : 0, acc: Math.random() < 0.25 ? pick(HAT_ORDER) : null };
}

const POIS = ['fountain', 'playground', 'school', 'vet', 'market', 'pizza', 'salon', 'furniture', 'hatchery', 'beach', 'camp', 'trade', 'farm', 'pond', 'hats'];

export class NPCs {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    const n = G.quality === 'low' ? 8 : 13;
    for (let i = 0; i < n; i++) this.addVillager(i);
    // flyers circling the island on their pets
    for (let i = 0; i < (G.quality === 'low' ? 1 : 2); i++) this.addFlyer(i);
    for (const s of SHOPKEEPERS) this.addKeeper(s);
    this.traders = [];
    for (let i = 0; i < 3; i++) this.addTrader(i);
    G.npcs = this;
  }

  addVillager(i) {
    const model = buildAvatar(randomLook());
    const petRec = randomPetRec();
    const pet = buildPet(petRec);
    const zids = POIS.filter((z) => G.world.zones[z]);
    const start = G.world.zones[pick(zids)];
    const a = Math.random() * Math.PI * 2;
    const npc = {
      kind: 'villager', name: NAMES[i % NAMES.length], model, pet, petRec,
      pos: new THREE.Vector3(start.x + Math.cos(a) * 4, 0, start.z + Math.sin(a) * 4),
      petPos: new THREE.Vector3(), yaw: 0, petYaw: 0, path: [], wait: rand(0, 4), speed: rand(4.5, 6.5),
      riding: Math.random() < 0.18, emoteT: rand(5, 15),
    };
    npc.petPos.copy(npc.pos);
    if (npc.riding) { pet.scale.setScalar(1.75 / pet.userData.baseScale); npc.speed *= 1.5; }
    this.scene.add(model, pet);
    this.list.push(npc);
  }

  addFlyer(i) {
    const model = buildAvatar(randomLook());
    const fly = pick(SPECIES_LIST.filter((s) => s.r === 'L' || s.r === 'V'));
    const petRec = { sp: fly.id, age: 5, glow: i === 0 ? 1 : 0, fly: true };
    const pet = buildPet(petRec);
    pet.scale.setScalar(1.75 / pet.userData.baseScale);
    this.scene.add(model, pet);
    this.list.push({ kind: 'flyer', name: pick(NAMES), model, pet, petRec, pos: new THREE.Vector3(), petPos: new THREE.Vector3(), yaw: 0, t: i * 40, r: 70 + i * 35, h: 28 + i * 10 });
  }

  addKeeper(s) {
    const z = G.world.zones[s.zone];
    if (!z) return;
    const model = buildAvatar(randomLook({ hat: s.hat }));
    // stand at the far side of the zone, facing the street
    const dx = -z.x, dz = -z.z, d = Math.hypot(dx, dz) || 1;
    const back = 0.8;
    const pos = new THREE.Vector3(z.x - (dx / d) * back + (-(dz / d)) * 2.6, 0, z.z - (dz / d) * back + (dx / d) * 2.6);
    pos.y = G.world.groundAt(pos.x, pos.z, 10);
    model.position.copy(pos);
    model.rotation.y = Math.atan2(dx, dz);
    this.scene.add(model);
    this.list.push({ kind: 'keeper', name: s.name, zone: s.zone, model, pos, yaw: model.rotation.y, waveCd: 0 });
  }

  addTrader(i) {
    const z = G.world.zones['trader' + i];
    if (!z) return;
    const model = buildAvatar(randomLook({ hat: ['cowboy', 'pirate', 'tophat'][i] }));
    const pos = new THREE.Vector3(z.behind.x, 0, z.behind.z);
    pos.y = G.world.groundAt(pos.x, pos.z, 10);
    model.position.copy(pos);
    model.rotation.y = z.ry;
    this.scene.add(model);
    const t = { kind: 'trader', idx: i, name: TRADER_NAMES[i], model, pos, yaw: z.ry, waveCd: 0, display: null };
    this.list.push(t);
    this.traders.push(t);
  }

  // show the trader's featured pet on their booth
  setTraderDisplay(i, rec) {
    const t = this.traders[i];
    if (!t) return;
    if (t.display) this.scene.remove(t.display);
    t.display = null;
    if (!rec) return;
    const z = G.world.zones['trader' + i];
    const m = buildPet({ ...rec, age: Math.max(rec.age, 3) });
    m.position.set(z.x + (z.behind.x - z.x) * 0.5, G.world.groundAt(z.x, z.z, 10) + 1.1, z.z + (z.behind.z - z.z) * 0.5);
    m.rotation.y = z.ry;
    this.scene.add(m);
    t.display = m;
  }

  update(dt) {
    const pl = G.player.pos;
    for (const n of this.list) {
      const far = Math.hypot(n.pos.x - pl.x, n.pos.z - pl.z) > 140;
      if (n.kind === 'villager') this.updateVillager(n, dt, far);
      else if (n.kind === 'flyer') this.updateFlyer(n, dt);
      else {
        // keepers & traders wave when the player gets close
        const d = Math.hypot(n.pos.x - pl.x, n.pos.z - pl.z);
        n.waveCd -= dt;
        if (d < 9 && n.waveCd <= 0) { n.model.userData.anim.wave = 1.4; n.waveCd = 12; }
        const look = d < 12 ? Math.atan2(pl.x - n.pos.x, pl.z - n.pos.z) : n.yaw;
        n.model.rotation.y = angleDamp(n.model.rotation.y, look, 4, dt);
        animateAvatar(n.model, dt, { speed: 0 });
        if (n.display) animatePet(n.display, dt, { speed: 0, state: 'idle' });
      }
    }
  }

  updateVillager(n, dt, far) {
    if (n.wait > 0) {
      n.wait -= dt;
      if (n.wait <= 0) {
        const zids = POIS.filter((z) => G.world.zones[z]);
        const z = G.world.zones[pick(zids)];
        const a = Math.random() * Math.PI * 2, r = Math.random() * (z.r || 4);
        n.path = G.world.findPath(n.pos.x, n.pos.z, z.x + Math.cos(a) * r, z.z + Math.sin(a) * r);
      }
    }
    let moving = false;
    if (n.wait <= 0 && n.path.length) {
      const t = n.path[0];
      const dx = t.x - n.pos.x, dz = t.z - n.pos.z, d = Math.hypot(dx, dz);
      if (d < 1) { n.path.shift(); if (!n.path.length) n.wait = rand(4, 12); }
      else {
        const st = Math.min(d, n.speed * dt);
        n.pos.x += (dx / d) * st; n.pos.z += (dz / d) * st;
        n.yaw = angleDamp(n.yaw, Math.atan2(dx, dz), 8, dt);
        moving = true;
      }
    } else if (n.wait <= 0) n.wait = rand(2, 6);
    if (far) { n.model.visible = n.pet.visible = false; return; }
    n.model.visible = n.pet.visible = true;
    n.pos.y = G.world.groundAt(n.pos.x, n.pos.z, n.pos.y + 1);
    n.emoteT -= dt;
    if (n.emoteT <= 0) { n.emoteT = rand(10, 25); if (!moving) { n.model.userData.anim.wave = 1.2; G.fx.burst(n.petPos, 'hearts', 3); } }
    if (n.riding) {
      n.petPos.copy(n.pos);
      n.pet.position.copy(n.pos);
      n.pet.rotation.y = n.yaw;
      n.model.position.set(n.pos.x, n.pos.y + 1.3, n.pos.z);
      n.model.rotation.y = n.yaw;
      animateAvatar(n.model, dt, { speed: 0, state: 'sit' });
      animatePet(n.pet, dt, { speed: moving ? 0.9 : 0, state: 'idle' });
      return;
    }
    n.model.position.copy(n.pos);
    n.model.rotation.y = n.yaw;
    animateAvatar(n.model, dt, { speed: moving ? n.speed / 9.5 : 0 });
    // pet follows
    const bx = n.pos.x - Math.sin(n.yaw) * 2.2 + Math.cos(n.yaw) * 1.2, bz = n.pos.z - Math.cos(n.yaw) * 2.2 - Math.sin(n.yaw) * 1.2;
    const dx = bx - n.petPos.x, dz = bz - n.petPos.z, d = Math.hypot(dx, dz);
    let ps = 0;
    if (d > 0.5) { const st = Math.min(d, Math.max(n.speed * 1.1, d * 2) * dt); n.petPos.x += (dx / d) * st; n.petPos.z += (dz / d) * st; ps = st / dt / 9; n.petYaw = angleDamp(n.petYaw, Math.atan2(dx, dz), 8, dt); }
    n.petPos.y = G.world.groundAt(n.petPos.x, n.petPos.z, n.petPos.y + 1);
    n.pet.position.copy(n.petPos);
    n.pet.rotation.y = n.petYaw;
    animatePet(n.pet, dt, { speed: ps, state: 'idle' });
  }

  updateFlyer(n, dt) {
    n.t += dt * 0.12;
    const x = Math.cos(n.t) * n.r, z = Math.sin(n.t * 1.0) * n.r * 0.8;
    const y = n.h + Math.sin(n.t * 3) * 4;
    const nx = Math.cos(n.t + 0.01) * n.r, nz = Math.sin((n.t + 0.01)) * n.r * 0.8;
    n.pos.set(x, y, z);
    n.yaw = Math.atan2(nx - x, nz - z);
    n.pet.position.copy(n.pos);
    n.pet.rotation.y = n.yaw;
    n.pet.rotation.z = -0.25;
    n.model.position.set(x, y + 1.35, z);
    n.model.rotation.y = n.yaw;
    animateAvatar(n.model, dt, { speed: 0, state: 'sit' });
    animatePet(n.pet, dt, { speed: 0.8, state: 'idle', fly: true });
    n.petPos.copy(n.pos);
  }
}
