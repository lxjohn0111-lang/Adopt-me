// Pet needs ("tasks"): spawning, progress at zones/furniture, item feeding and rewards.
import * as THREE from 'three';
import { G, emit, on } from './ctx.js';
import { addCoins, addXP, growPet } from './progress.js';
import { ITEMS } from '../data/items.js';
import { sfx } from '../audio.js';
import { uid, weightedPick } from '../util.js';
import { setGuide, guideTarget } from './guide.js';

export const TASKS = {
  hungry:  { name: 'Hungry', icon: '🥣', spots: ['pizza'], furn: 'hungry', item: 'hungry', coins: 30, dur: 4, w: 12, anim: 'eat', hint: 'Feed from your bag, or visit Pizza Pals / your Food Bowl' },
  thirsty: { name: 'Thirsty', icon: '💧', spots: ['fountain'], furn: 'thirsty', item: 'thirsty', coins: 26, dur: 4, w: 12, anim: 'eat', hint: 'Give a drink, or visit the Plaza Fountain' },
  sleepy:  { name: 'Sleepy', icon: '💤', spots: ['camp'], furn: 'sleepy', coins: 40, dur: 6, w: 9, anim: 'sleep', hint: 'Nap in a bed at home or a tent at the Campsite' },
  dirty:   { name: 'Dirty', icon: '🛁', spots: ['salon'], furn: 'dirty', coins: 38, dur: 5, w: 8, anim: 'bath', hint: 'Take a bath at home or visit the Salon' },
  bored:   { name: 'Bored', icon: '🎈', spots: ['playground'], furn: 'bored', fetch: 2, coins: 36, dur: 5, w: 9, hint: 'Visit the Playground, or throw a toy twice' },
  sick:    { name: 'Sick', icon: '🤒', spots: ['vet'], coins: 46, dur: 5, w: 5, hint: 'See the doctor at the Vet Clinic' },
  school:  { name: 'School', icon: '🎒', spots: ['school'], coins: 46, dur: 7, w: 7, hint: 'Attend class at the Academy' },
  pizza:   { name: 'Pizza Party', icon: '🍕', spots: ['pizza'], coins: 46, dur: 6, w: 6, hint: 'Party at Pizza Pals' },
  salon:   { name: 'Pampering', icon: '✂️', spots: ['salon'], coins: 46, dur: 6, w: 5, hint: 'Get pampered at Fluff & Puff' },
  camping: { name: 'Camping', icon: '⛺', spots: ['camp'], coins: 58, dur: 7, w: 7, hint: 'Go camping at the Campsite' },
  beach:   { name: 'Beach Day', icon: '🏖️', spots: ['beach'], coins: 58, dur: 7, w: 7, hint: 'Splash around at Sunny Beach' },
  farm:    { name: 'Farm Visit', icon: '🌾', spots: ['farm'], coins: 52, dur: 6, w: 4, hint: 'Visit Windy Farm' },
  pond:    { name: 'Pond Picnic', icon: '🪷', spots: ['pond'], coins: 50, dur: 6, w: 4, hint: 'Have a picnic at Lily Pond' },
  walk:    { name: 'Walkies', icon: '🐾', walk: 110, coins: 34, w: 7, hint: 'Walk around with your pet' },
  fetch:   { name: 'Play Fetch', icon: '🎾', fetch: 3, coins: 36, w: 6, hint: 'Hold a toy and throw it (Q / 🎾 button)' },
};

const LIFETIME = 240;
const MAX_TASKS = 3;

let ring = null, ringMat = null;
export function initTasks(scene) {
  ringMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uP: { value: 0 }, uCol: { value: new THREE.Color('#7dffd6') }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uP; uniform vec3 uCol; uniform float uT; varying vec2 vUv;
      void main(){ vec2 d = vUv - 0.5; float r = length(d)*2.0; float a = atan(d.x, -d.y)/6.28318 + 0.5;
        float band = smoothstep(0.78,0.8,r) * (1.0 - smoothstep(0.98,1.0,r));
        float fill = step(a, uP);
        vec3 c = mix(vec3(1.0), uCol, fill);
        float alpha = band * mix(0.35, 0.95, fill);
        float inner = (1.0 - smoothstep(0.0, 0.78, r)) * 0.18 * (0.6 + 0.4*sin(uT*4.0));
        gl_FragColor = vec4(c, max(alpha, inner*fill + inner*0.3)); }`,
  });
  ring = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6).rotateX(-Math.PI / 2), ringMat);
  ring.visible = false;
  ring.renderOrder = 6;
  scene.add(ring);

  on('walk', (m) => { for (const p of G.pets) for (const t of p.tasks) if (TASKS[t.type].walk) { t.walked = (t.walked || 0) + m; t.prog = Math.min(1, t.walked / TASKS[t.type].walk); if (t.prog >= 1) completeTask(t); } });
  on('fetch', (ent) => {
    for (const t of ent.tasks.slice()) {
      const def = TASKS[t.type];
      if (def.fetch) { t.fetches = (t.fetches || 0) + 1; t.prog = Math.min(1, t.fetches / def.fetch); if (t.prog >= 1) { completeTask(t); break; } }
    }
  });
}

export function spawnTask(ent, type) {
  if (!type) {
    const taken = new Set(ent.tasks.map((t) => t.type));
    const weights = {};
    for (const k in TASKS) if (!taken.has(k)) {
      if (ent.isEgg && (k === 'walk' || k === 'fetch')) continue;
      weights[k] = TASKS[k].w;
    }
    type = weightedPick(weights);
  }
  const t = { id: uid(), type, ent, born: G.time, expires: G.time + LIFETIME, prog: 0 };
  ent.tasks.push(t);
  sfx('pop');
  G.ui && G.ui.refreshTasks();
  return t;
}

export function hasTask(type) {
  return G.pets.some((p) => p.tasks.some((t) => t.type === type));
}

export function feedTask(task, itemId) {
  const item = ITEMS[itemId];
  const ent = task.ent;
  if (!item || !(G.state.items[itemId] > 0)) return false;
  if (ent.hatched || task.feeding || !ent.tasks.includes(task) || !G.pets.includes(ent)) return false;
  if (ent.busy && ent.busy.prop) { G.ui && G.ui.toast('Your pet is still eating!', { color: '#ffcf3a' }); return false; }
  // a furniture/zone animation can be interrupted by feeding
  ent.busy = null;
  if (ent.fetch) ent.cancelFetch();
  G.state.items[itemId]--;
  if (G.state.items[itemId] <= 0) delete G.state.items[itemId];
  task.feeding = true;
  task.ent.feed(item);
  const done = task.ent.busy.onDone;
  task.ent.busy.onDone = () => { done && done(); completeTask(task, item.bonus || 1); };
  emit('feed');
  G.state.stats.feeds++;
  return true;
}

export function completeTask(task, bonus = 1) {
  const ent = task.ent;
  if (ent.hatched) return;
  const i = ent.tasks.indexOf(task);
  if (i < 0) return;
  ent.tasks.splice(i, 1);
  const def = TASKS[task.type];
  const rec = ent.rec;
  const ageBonus = ent.isEgg ? 1 : 1 + (rec.age || 0) * 0.12 + (rec.glow || 0) * 0.4;
  const coins = Math.round(def.coins * ageBonus);
  addCoins(coins, { pos: ent.pos.clone().setY(ent.pos.y + 1.5), boostable: true });
  addXP(ent.isEgg ? 12 : 10);
  G.state.stats.tasks++;
  ent.happyT = 1.4;
  G.fx.burst(ent.pos, 'hearts', 8);
  G.fx.burst(ent.pos, 'sparkle', 10, { color: '#ffe066' });
  G.fx.ring(ent.pos, '#7dffd6', 5);
  sfx('task');
  emit('task', task.type);
  emit('task_' + task.type, ent);
  if (ent.isEgg) {
    rec.prog = Math.min(rec.need, rec.prog + 1);
    if (rec.prog >= rec.need) {
      G.hatchEgg(ent);
    } else G.ui && G.ui.toast(`🥚 Egg ${rec.prog}/${rec.need} — it's wiggling!`, { color: '#9cff8a' });
  } else {
    growPet(rec, bonus, ent);
  }
  if (guideTarget() && G.guideTask === task) { setGuide(null); G.guideTask = null; }
  G.ui && G.ui.refreshTasks();
  G.ui && G.ui.refreshPets();
}

// world position for a spot id (zones) - picks the nearest valid one
export function taskTargets(type) {
  const def = TASKS[type];
  const out = [];
  if (def.spots) for (const z of def.spots) if (G.world.zones[z]) out.push({ ...G.world.zones[z], kind: 'zone' });
  if (def.furn) out.push({ ...G.world.zones.home, kind: 'home', name: 'Your House' });
  return out;
}
export function nearestTarget(type) {
  const p = G.player.pos;
  let best = null, bd = 1e9;
  for (const t of taskTargets(type)) {
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

export function guideToTask(task) {
  const def = TASKS[task.type];
  if (def.walk || def.fetch && !def.spots) { setGuide(null); return null; }
  if (G.inHouse && def.furn) { setGuide(null); return null; }
  const t = nearestTarget(task.type);
  if (t) { setGuide(t, t.name); G.guideTask = task; }
  return t;
}

export function updateTasks(dt) {
  const pl = G.player;
  let ringOn = false;
  for (const ent of G.pets) {
    if (ent.hatched) continue; // hatching eggs are frozen until their reveal finishes
    // expire
    for (const t of ent.tasks.slice()) if (G.time > t.expires && !t.feeding) {
      ent.tasks.splice(ent.tasks.indexOf(t), 1);
      if (G.guideTask === t) { setGuide(null); G.guideTask = null; }
      G.ui && G.ui.refreshTasks();
    }
    // spawn
    ent.nextTask -= dt;
    const max = ent.isEgg ? 2 : MAX_TASKS;
    // the tutorial scripts the starter egg's first needs; every other pet behaves normally
    const held = G.onboardHold && ent.isEgg && ent.rec.starter;
    if (ent.nextTask <= 0 && !held) {
      ent.nextTask = ent.isEgg ? 14 + Math.random() * 10 : 20 + Math.random() * 16;
      if (ent.tasks.length < max) spawnTask(ent);
    }
    if (ent.riding && ent.tasks.length === 0) continue;
    // progress at zones
    for (const t of ent.tasks) {
      const def = TASKS[t.type];
      if (t.feeding || def.walk || (def.fetch && !def.spots)) continue;
      let active = null;
      if (!G.inHouse && def.spots) {
        for (const zid of def.spots) {
          const z = G.world.zones[zid];
          if (!z) continue;
          if (Math.hypot(pl.pos.x - z.x, pl.pos.z - z.z) < z.r + 0.5 && Math.hypot(ent.pos.x - z.x, ent.pos.z - z.z) < z.r + 8) { active = z; break; }
        }
      }
      if (G.inHouse && def.furn && G.house) {
        const f = G.house.findUse(def.furn, pl.pos, 3.2);
        if (f) active = { x: f.x, z: f.z, furn: f };
      }
      if (active) {
        t.prog = Math.min(1, t.prog + dt / def.dur);
        if (active.furn && !ent.busy && !ent.riding && !ent.fetch) {
          ent.doBusy(def.anim || 'happy', def.dur * (1 - t.prog) + 0.1, active.furn.x, active.furn.z);
          ent.busy.task = t;
          if (def.furn === 'dirty') G.fx.burst(active.furn, 'bubbles', 6);
        }
        if (!active.furn && Math.random() < dt * 2) G.fx.burst(ent.pos, def.anim === 'sleep' ? 'zzz' : 'sparkle', 1, { color: '#7dffd6' });
        if (!ringOn) {
          ring.visible = true; ringOn = true;
          ring.position.set(pl.pos.x, pl.pos.y + 0.12, pl.pos.z);
          ringMat.uniforms.uP.value = t.prog;
          ringMat.uniforms.uT.value = G.time;
        }
        if (t.prog >= 1) {
          // only stop the animation that belongs to this task (never an ongoing meal)
          if (ent.busy && ent.busy.task === t) ent.busy = null;
          completeTask(t);
          break;
        }
      } else if (ent.busy && ent.busy.task === t) {
        // walked away from the furniture: the pet stops and follows again
        ent.busy = null;
      }
    }
  }
  if (!ringOn && ring) ring.visible = false;
}
