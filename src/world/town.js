// Builds the whole island town and exposes collision / navigation / zone queries.
import * as THREE from 'three';
import { Batch, staticMaterial, GEO, glowTexture, signMesh } from '../gfx/builder.js';
import { heightAt, buildTerrain, WATER_Y, coastR, sandAt } from './terrain.js';
import * as P from './props.js';
import * as B from './buildings.js';
import { mulberry32, nextFrame, clamp } from '../util.js';

export const ZONE_INFO = {
  fountain: { name: 'Plaza Fountain', icon: '⛲' },
  playground: { name: 'Playground', icon: '🎈' },
  school: { name: 'Academy', icon: '🎒' },
  vet: { name: 'Vet Clinic', icon: '🏥' },
  market: { name: 'Pet Mart', icon: '🛒' },
  pizza: { name: 'Pizza Pals', icon: '🍕' },
  salon: { name: 'Fluff & Puff Salon', icon: '✂️' },
  furniture: { name: 'Cozy Home Co.', icon: '🛋️' },
  hats: { name: 'Hat Hut', icon: '🎩' },
  hatchery: { name: 'Hatchery', icon: '🥚' },
  beach: { name: 'Sunny Beach', icon: '🏖️' },
  camp: { name: 'Campsite', icon: '⛺' },
  grotto: { name: 'Glow Grotto', icon: '✨' },
  trade: { name: 'Trade Plaza', icon: '🤝' },
  home: { name: 'Your House', icon: '🏠' },
  wheel: { name: 'Lucky Wheel', icon: '🎡' },
  farm: { name: 'Windy Farm', icon: '🌾' },
  lighthouse: { name: 'Lighthouse', icon: '🗼' },
  pond: { name: 'Lily Pond', icon: '🪷' },
};

const SLOT_R = 54;
const slot = (deg, r = SLOT_R) => {
  const a = (deg * Math.PI) / 180;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) };
};

export async function buildTown(scene, progress, quality) {
  const rng = mulberry32(7);
  const savedRandom = Math.random;
  Math.random = rng; // deterministic world layout

  const dynamic = new THREE.Group();
  dynamic.name = 'dynamic';
  scene.add(dynamic);

  const obbs = [], circles = [], reserved = [], roads = [], canopies = [];
  const W = {
    main: new Batch(), flat: new Batch(), glass: new Batch(), glow: new Batch(),
    dynamic, lights: [],
    h: heightAt,
    obb(x, z, hw, hd, ry, top, bottom = -5) { obbs.push({ x, z, hw, hd, ry, c: Math.cos(ry), s: Math.sin(ry), top, bottom }); reserved.push({ x, z, r: Math.max(hw, hd) + 2 }); },
    box(minX, maxX, minZ, maxZ, top) { W.obb((minX + maxX) / 2, (minZ + maxZ) / 2, (maxX - minX) / 2, (maxZ - minZ) / 2, 0, top); },
    circle(x, z, r, top) { circles.push({ x, z, r, top }); },
    canopy(x, y, z, r) { canopies.push({ x, y, z, r }); },
    reserve(x, z, r) { reserved.push({ x, z, r }); },
  };

  const zones = {};
  const Z = (id, x, z, r, extra = {}) => { zones[id] = { id, x, z, r, ...ZONE_INFO[id], ...extra }; };
  const anims = [];
  let world_wheel = null;

  // ------------------------------------------------ roads
  const ASPHALT = '#7c869c', SIDEWALK = '#ebe4d6', LINE = '#ffd84a', PATH = '#e2c99a';
  function road(x1, z1, x2, z2, w = 8, color = ASPHALT, y = 0.08, dashed = true, walk = true) {
    const len = Math.hypot(x2 - x1, z2 - z1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const ry = Math.atan2(x2 - x1, z2 - z1);
    const hy = Math.max(heightAt(mx, mz), heightAt(x1, z1), heightAt(x2, z2));
    W.main.add(GEO.box, mx, hy + y - 0.05, mz, w, 0.1, len, color, 0, ry, 0, { ao: 0 });
    if (walk) {
      for (const side of [-1, 1]) {
        const ox = Math.cos(ry) * (w / 2 + 1.1) * side, oz = -Math.sin(ry) * (w / 2 + 1.1) * side;
        W.main.add(GEO.box, mx + ox, hy + y - 0.04, mz + oz, 2.2, 0.14, len, SIDEWALK, 0, ry, 0, { ao: 0 });
      }
    }
    if (dashed) {
      const n = Math.floor(len / 4);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        W.main.add(GEO.box, x1 + (x2 - x1) * t, hy + y + 0.005, z1 + (z2 - z1) * t, 0.3, 0.02, 1.8, LINE, 0, ry, 0, { ao: 0 });
      }
    }
    roads.push({ x1, z1, x2, z2, w: w + (walk ? 4.4 : 0) });
  }
  function path(x1, z1, x2, z2, w = 4) {
    // footpath following the terrain in short segments
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(len / 3);
    const ry = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const y = heightAt(x, z);
      W.main.add(GEO.box, x, y + 0.02, z, w, 0.1, len / n + 0.3, i % 2 ? PATH : '#e8d2a8', 0, ry, 0, { ao: 0 });
    }
    roads.push({ x1, z1, x2, z2, w });
  }

  // plaza pavement
  W.main.add(new THREE.CylinderGeometry(26, 26, 0.12, 64), 0, 0.03, 0, 1, 1, 1, '#efe3c8', 0, 0, 0, { ao: 0 });
  for (let i = 0; i < 4; i++) {
    const r1 = 7 + i * 5;
    W.main.add(new THREE.CylinderGeometry(r1 + 0.6, r1 + 0.6, 0.13, 64, 1, true), 0, 0.03, 0, 1, 1, 1, '#d9c7a2', 0, 0, 0, { ao: 0 });
    W.main.add(new THREE.RingGeometry(r1, r1 + 0.6, 64).rotateX(-Math.PI / 2), 0, 0.1, 0, 1, 1, 1, '#d9c7a2', 0, 0, 0, { ao: 0 });
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    W.main.add(GEO.box, Math.cos(a) * 16.5, 0.1, Math.sin(a) * 16.5, 0.4, 0.02, 19, '#e3d2ae', 0, -a + Math.PI / 2, 0, { ao: 0 });
  }
  reserved.push({ x: 0, z: 0, r: 46 });

  // ring road
  W.main.add(new THREE.RingGeometry(32, 40, 72).rotateX(-Math.PI / 2), 0, 0.06, 0, 1, 1, 1, ASPHALT, 0, 0, 0, { ao: 0 });
  W.main.add(new THREE.RingGeometry(40, 42.4, 72).rotateX(-Math.PI / 2), 0, 0.1, 0, 1, 1, 1, SIDEWALK, 0, 0, 0, { ao: 0 });
  W.main.add(new THREE.RingGeometry(29.8, 32, 72).rotateX(-Math.PI / 2), 0, 0.1, 0, 1, 1, 1, SIDEWALK, 0, 0, 0, { ao: 0 });
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    W.main.add(GEO.box, Math.cos(a) * 36, 0.085, Math.sin(a) * 36, 0.3, 0.02, 2.0, LINE, 0, -a, 0, { ao: 0 });
  }
  // spokes and long roads
  road(0, -26, 0, -56, 8, ASPHALT, 0.1, false);
  road(0, 26, 0, 116, 8, ASPHALT, 0.1, true);
  road(26, 0, 100, 0, 8, ASPHALT, 0.1, true);
  road(-26, 0, -142, 0, 8, ASPHALT, 0.1, true);
  path(27, -27, 68, -86, 4);
  path(-27, -27, -64, -64, 4);
  path(-27, 27, -64, 70, 4);
  path(27, 27, 54, 70, 4);
  path(0, 116, 0, 130, 5);
  await progress(0.2);

  // ------------------------------------------------ plaza
  // fountain
  W.main.add(new THREE.CylinderGeometry(6.5, 7, 1.0, 32), 0, 0.5, 0, 1, 1, 1, '#d8dde8');
  W.main.add(new THREE.CylinderGeometry(5.8, 5.8, 0.2, 32), 0, 0.95, 0, 1, 1, 1, '#5fd0f0', 0, 0, 0, { ao: 0 });
  W.main.cyl(0, 0.9, 0, 1.0, 2.6, '#d8dde8');
  W.main.add(new THREE.CylinderGeometry(2.8, 2.2, 0.5, 24), 0, 3.6, 0, 1, 1, 1, '#d8dde8');
  W.main.add(new THREE.CylinderGeometry(2.5, 2.5, 0.1, 24), 0, 3.85, 0, 1, 1, 1, '#5fd0f0', 0, 0, 0, { ao: 0 });
  W.main.cyl(0, 3.8, 0, 0.45, 1.6, '#d8dde8');
  W.main.sphere(0, 5.6, 0, 0.7, '#ffcf3a');
  W.circle(0, 0, 7, 1.05);
  // animated water jets
  const jetMat = new THREE.MeshLambertMaterial({ color: '#bff0ff', emissive: '#5fd0f0', emissiveIntensity: 0.4, transparent: true, opacity: 0.75 });
  const jets = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const j = new THREE.Mesh(GEO.sphereLo, jetMat);
    j.position.set(Math.cos(a) * 2.6, 3.4, Math.sin(a) * 2.6);
    j.userData.a = a;
    jets.add(j);
  }
  const topJet = new THREE.Mesh(GEO.sphereLo, jetMat);
  topJet.position.set(0, 6.4, 0); jets.add(topJet);
  dynamic.add(jets);
  anims.push((t) => {
    jets.children.forEach((j, i) => {
      const k = (t * 1.4 + i * 0.17) % 1;
      if (j === topJet) { j.scale.set(0.35, 0.8 + Math.sin(t * 3) * 0.15, 0.35); return; }
      const a = j.userData.a;
      j.position.set(Math.cos(a) * (2.6 + k * 2.4), 3.6 + Math.sin(k * Math.PI) * 1.6 - k * 2.4, Math.sin(a) * (2.6 + k * 2.4));
      j.scale.setScalar(0.25 * (1 - k * 0.5));
    });
  });
  Z('fountain', 0, 0, 9.5);

  // plaza ring decor: benches, lamps, flower beds
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(a) * 21, bz = Math.sin(a) * 21;
    if (i % 2 === 0) P.bench(W, bx, bz, Math.atan2(-bx, -bz));
    else P.flowerBed(W, bx, bz, 4, 1.6, -a + Math.PI / 2);
    P.lamp(W, Math.cos(a + 0.2) * 24.5, Math.sin(a + 0.2) * 24.5);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    if (Math.abs(Math.sin(a * 2)) < 0.25) continue; // keep road mouths open
    const r = 28;
    P.bush(W, Math.cos(a) * r, Math.sin(a) * r, 0.7);
    if (i % 3 === 0) P.flowers(W, Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r, 4, 1);
  }
  // festive tree in plaza (season decor)
  {
    const tx = -12, tz = -12;
    W.main.cyl(tx, 0, tz, 0.5, 1.5, '#7a4e32');
    for (let i = 0; i < 4; i++) W.flat.add(GEO.coneLo, tx, 1.5 + i * 1.6 + 1.3, tz, 3.6 - i * 0.75, 2.8, 3.6 - i * 0.75, '#2f9e5a', 0, i, 0, { ao: 0.3 });
    W.glow.add(GEO.ico, tx, 9.2, tz, 0.7, 0.7, 0.25, '#ffe066', 0, 0, 0);
    const bc = ['#ff5a5a', '#ffd23f', '#5fd0ff', '#ff8fd0', '#ffffff'];
    for (let i = 0; i < 26; i++) {
      const lvl = Math.random() * 5.6, a = Math.random() * Math.PI * 2;
      const rr = 3.3 - lvl * 0.5;
      W.glow.sphere(tx + Math.cos(a) * rr, 1.8 + lvl, tz + Math.sin(a) * rr, 0.2, bc[i % bc.length], 1, { ao: 0 }, true);
    }
    for (let i = 0; i < 5; i++) {
      const gx = tx + Math.cos(i * 1.3) * 3.2, gz = tz + Math.sin(i * 1.3) * 3.2;
      W.main.boxB(gx, 0.08, gz, 0.9, 0.8, 0.9, bc[i], i);
      W.main.boxB(gx, 0.08, gz, 0.95, 0.82, 0.2, '#ffffff', i);
    }
    W.circle(tx, tz, 2.6, 9);
    W.lights.push({ x: tx, y: 5, z: tz, color: '#ffe8a0', size: 12 });
  }
  // lucky wheel stand
  const wheelPos = new THREE.Vector3(12, 0, -12);
  {
    W.main.boxB(wheelPos.x, 0.05, wheelPos.z, 5, 0.6, 2.4, '#ff6fae', Math.atan2(-wheelPos.x, -wheelPos.z));
    const L = B.local(W, wheelPos.x, wheelPos.z, Math.atan2(-wheelPos.x, -wheelPos.z));
    L.box(-1.9, 0.6, 0, 0.5, 5.2, 0.5, '#ffd23f');
    L.box(1.9, 0.6, 0, 0.5, 5.2, 0.5, '#ffd23f');
    L.collide(0, 0, 5, 2.4, 1);
    L.sign('LUCKY WHEEL', 0, 7.6, 0.2, 4.4, 0.95, { bg: '#ff6fae', fg: '#ffffff', font: 80, border: '#ffd23f' });
    // spinning prize wheel between the posts
    const wheel = new THREE.Group();
    const cols = ['#ff6fae', '#ffcf3a', '#3aa7ff', '#3fd17a', '#ff8a3d', '#9b6bff', '#5fd0ff', '#ff5a5a'];
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.25, 8, 1, false, (i / 8) * Math.PI * 2, Math.PI / 4), new THREE.MeshLambertMaterial({ color: cols[i] }));
      seg.rotation.x = Math.PI / 2;
      wheel.add(seg);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.14, 8, 32), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#fff3a0', emissiveIntensity: 0.4 }));
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshLambertMaterial({ color: '#ffcf3a' }));
    wheel.add(rim, hub);
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? '#fff3a0' : '#ffffff' }));
      b.position.set(Math.cos((i / 16) * Math.PI * 2) * 1.8, Math.sin((i / 16) * Math.PI * 2) * 1.8, 0.15);
      wheel.add(b);
    }
    wheel.position.copy(L.world(0, 4.0, 0.1));
    wheel.rotation.y = L.ry;
    wheel.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    dynamic.add(wheel);
    L.box(0, 5.6, -0.1, 0.4, 0.6, 0.3, '#ffd23f');
    anims.push((t) => { wheel.children.forEach((c) => {}); wheel.rotateZ(0.004); });
    world_wheel = wheel;
  }
  Z('wheel', 10, -10, 4.5);

  // notice board
  {
    const L = B.local(W, 10, 12, Math.atan2(-10, -12));
    L.box(-1.6, 0, 0, 0.25, 3.2, 0.25, '#7a4e32');
    L.box(1.6, 0, 0, 0.25, 3.2, 0.25, '#7a4e32');
    L.box(0, 1.2, 0, 3.6, 2.0, 0.2, '#c99a6b');
    L.prism(0, 3.1, 0, 4.2, 0.8, 0.9, '#e05a4a');
    for (let i = 0; i < 4; i++) L.box(-1.1 + i * 0.75, 1.5 + (i % 2) * 0.6, 0.12, 0.6, 0.7, 0.04, ['#ffffff', '#fff3a0', '#c8f0ff', '#ffd6e8'][i]);
    L.collide(0, 0, 3.8, 0.6, 3.5);
  }
  await progress(0.3);

  // ------------------------------------------------ buildings
  const sH = { x: 0, z: -66, ry: 0 };
  B.hatchery(W, sH.x, sH.z, sH.ry);
  Z('hatchery', 0, -55.5, 4.5);

  const sVet = slot(-67.5); B.vet(W, sVet.x, sVet.z, sVet.ry);
  const sMarket = slot(-22.5); B.market(W, sMarket.x, sMarket.z, sMarket.ry);
  const sPizza = slot(22.5); B.pizza(W, sPizza.x, sPizza.z, sPizza.ry);
  const sSalon = slot(112.5); B.salon(W, sSalon.x, sSalon.z, sSalon.ry);
  const sHome = slot(157.5); B.homeStore(W, sHome.x, sHome.z, sHome.ry);
  const sHat = slot(-157.5, 50); B.hatHut(W, sHat.x, sHat.z, sHat.ry);
  const sSchool = slot(-112.5); B.school(W, sSchool.x, sSchool.z, sSchool.ry);
  const front = (deg, r = 44.5) => slot(deg, r);
  const zf = (id, deg, r, rad = 5) => { const s = front(deg, r); Z(id, s.x, s.z, rad); };
  zf('vet', -67.5, 44.5); zf('market', -22.5, 44.5); zf('pizza', 22.5, 44.5);
  zf('salon', 112.5, 44.5); zf('furniture', 157.5, 44.5); zf('hats', -157.5, 44.5, 4.5); zf('school', -112.5, 44.5);

  // ------------------------------------------------ playground (SSE)
  {
    const s = slot(67.5, 56);
    const L = B.local(W, s.x, s.z, s.ry);
    // soft rubber ground
    L.add(new THREE.CylinderGeometry(13, 13, 0.1, 40), 0, 0.06, 0, 1, 1, 1, '#ff9f7a', 0, 0, 0, 'main', { ao: 0 });
    L.add(new THREE.CylinderGeometry(9, 9, 0.12, 40), 0, 0.07, 0, 1, 1, 1, '#ffc46b', 0, 0, 0, 'main', { ao: 0 });
    // slide tower
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.box(-4 + sx * 1.4, 0, -2 + sz * 1.4, 0.3, 4.5, 0.3, '#3aa7ff');
    L.box(-4, 2.6, -2, 3.2, 0.3, 3.2, '#ffd23f');
    L.add(GEO.cone4, -4, 5.3, -2, 2.6, 1.8, 2.6, '#ff5a5a', 0, Math.PI / 4, 0);
    L.add(GEO.box, -4, 1.45, 1.8, 1.4, 0.15, 5.0, '#ff6fae', -0.55, 0, 0);
    L.collide(-4, -2, 3.2, 3.2, 2.9);
    // swings
    L.box(4, 0, -3, 0.25, 4, 0.25, '#ff5a5a'); L.box(9, 0, -3, 0.25, 4, 0.25, '#ff5a5a');
    L.add(GEO.cyl, 6.5, 4, -3, 0.15, 5.3, 0.15, '#ff5a5a', 0, 0, Math.PI / 2);
    for (const sx of [5.4, 7.6]) { L.box(sx, 1.0, -3, 1.0, 0.12, 0.5, '#ffd23f'); L.box(sx - 0.45, 1.1, -3, 0.04, 2.9, 0.04, '#d8dde8'); L.box(sx + 0.45, 1.1, -3, 0.04, 2.9, 0.04, '#d8dde8'); }
    L.collide(6.5, -3, 5.6, 0.8, 4);
    // seesaw
    L.box(5, 0, 5, 0.5, 0.8, 0.5, '#7a4e32');
    L.add(GEO.box, 5, 0.85, 5, 5, 0.15, 0.6, '#3fae6a', 0, 0, 0.18);
    // sandbox
    L.box(-4, 0, 6, 5, 0.5, 4, '#c99a6b');
    L.box(-4, 0.1, 6, 4.4, 0.45, 3.4, '#f5dfa0');
    L.add(GEO.sphere, -4.5, 0.55, 6, 0.8, 0.6, 0.8, '#f0d48c', 0, 0, 0);
    L.cone(-4.5, 1.0, 6, 0.35, 0.6, '#f0d48c', 'main', true);
    // ball pit dome
    L.add(GEO.sphere, 0, 0, -7, 2.2, 1.6, 2.2, '#9b6bff', 0, 0, 0, 'main', { ao: 0 });
    for (let i = 0; i < 10; i++) L.sphere(-2 + Math.random() * 4, 0.3, -5 + Math.random() * 1.5, 0.25, ['#ff5a5a', '#ffd23f', '#3aa7ff', '#3fae6a'][i % 4]);
    L.collide(0, -7, 4, 4, 1.6);
    Z('playground', s.x, s.z, 11);
  }
  await progress(0.4);

  // ------------------------------------------------ beach (south)
  {
    const bz = 136;
    const umbC = ['#ff5a5a', '#3aa7ff', '#ffd23f', '#ff6fae', '#3fae6a'];
    for (let i = 0; i < 7; i++) {
      const x = -36 + i * 12 + (Math.random() - 0.5) * 3, z = bz - 4 + (Math.random() - 0.5) * 6;
      if (Math.abs(x) < 5) continue;
      P.umbrella(W, x, z, umbC[i % umbC.length]);
      const y = heightAt(x + 1.6, z + 0.5);
      W.main.add(GEO.box, x + 1.6, y + 0.03, z + 0.5, 1.2, 0.04, 2.4, umbC[(i + 2) % umbC.length], 0, 0.2, 0, { ao: 0 });
    }
    // lifeguard tower
    {
      const L = B.local(W, 22, bz - 10, Math.PI);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.box(sx * 1.2, 0, sz * 1.2, 0.25, 3.4, 0.25, '#ffffff');
      L.box(0, 3.4, 0, 3.2, 0.3, 3.2, '#ff5a5a');
      L.box(0, 3.7, -1.5, 3.2, 1.2, 0.2, '#ffffff');
      L.prism(0, 5.6, 0, 3.6, 1.2, 3.6, '#ff5a5a');
      for (const sx of [-1.5, 1.5]) L.box(sx, 3.7, 0, 0.15, 1.9, 0.15, '#ffffff');
      L.collide(0, 0, 3.2, 3.2, 3.7);
    }
    // pier
    {
      const px = 34, pz0 = bz + 2;
      for (let i = 0; i < 12; i++) {
        const z = pz0 + i * 2;
        W.main.boxB(px, WATER_Y + 0.9, z, 4.2, 0.25, 1.9, i % 2 ? '#c99a6b' : '#b8875a');
        W.obb(px, z, 2.1, 1.0, 0, WATER_Y + 1.15, WATER_Y - 3);
        if (i % 3 === 0) for (const sx of [-2, 2]) W.main.cyl(px + sx, WATER_Y - 3, z, 0.22, 4.4, '#8a5a3a');
      }
      for (let i = 0; i < 12; i++) for (const sx of [-2, 2]) {
        const z = pz0 + i * 2;
        W.main.boxB(px + sx, WATER_Y + 1.15, z, 0.12, 1.0, 0.12, '#ffffff');
      }
      W.main.box(px - 2, WATER_Y + 2.1, pz0 + 11, 0.1, 0.1, 23, '#ffffff');
      W.main.box(px + 2, WATER_Y + 2.1, pz0 + 11, 0.1, 0.1, 23, '#ffffff');
      zones.pier = { id: 'pier', x: px, z: pz0 + 20, r: 3 };
    }
    // sandcastle + beach balls + palms
    {
      const sx = -14, sz = bz + 2, y = heightAt(sx, sz);
      W.main.boxB(sx, y, sz, 3, 1, 3, '#f0d48c');
      for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) { W.main.cyl(sx + dx, y, sz + dz, 0.55, 1.9, '#f0d48c'); W.main.cone(sx + dx, y + 1.9, sz + dz, 0.6, 0.8, '#e8c87c'); }
      W.main.boxB(sx, y + 1, sz, 1.4, 1.2, 1.4, '#f0d48c');
      W.main.box(sx, y + 2.6, sz, 0.05, 1.0, 0.05, '#8a5a3a');
      W.main.box(sx + 0.3, y + 2.9, sz, 0.6, 0.4, 0.03, '#ff5a5a');
      W.circle(sx, sz, 2.2, y + 1.8);
    }
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 0.25) + (i / 16) * Math.PI * 0.5 + (Math.random() - 0.5) * 0.05;
      const r = coastR(Math.cos(a), Math.sin(a)) - 22 + Math.random() * 8;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 8 || Math.abs(x - 34) < 5) continue;
      P.treePalm(W, x, z, 0.9 + Math.random() * 0.4);
    }
    Z('beach', 0, bz, 15);
  }
  await progress(0.5);

  // ------------------------------------------------ campsite (east)
  {
    const cx = 112, cz = 2;
    const tentC = ['#ff8a3d', '#3aa7ff', '#3fae6a'];
    const tents = [[-9, -7, 0.6], [-1, -11, 0], [8, -7, -0.6]];
    tents.forEach(([dx, dz, r], i) => {
      const x = cx + dx, z = cz + dz, y = heightAt(x, z);
      W.main.add(GEO.prism, x, y + 1.5, z, 3.6, 3, 4.2, tentC[i], 0, r + Math.PI / 2, 0, { ao: 0.1 });
      W.main.add(GEO.prism, x + Math.sin(r + Math.PI / 2) * 0, y + 0.9, z, 1.4, 1.8, 4.25, '#3a2a22', 0, r + Math.PI / 2, 0, { ao: 0 });
      W.obb(x, z, 2.1, 1.8, r, y + 3);
    });
    // campfire with logs around
    const fy = heightAt(cx, cz + 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      W.flat.add(GEO.dodeca, cx + Math.cos(a) * 1.3, fy + 0.2, cz + 2 + Math.sin(a) * 1.3, 0.35, 0.3, 0.35, '#8e909c', 0, a, 0);
    }
    W.main.add(GEO.cyl, cx, fy + 0.25, cz + 2, 0.16, 1.8, 0.16, '#6b4528', 0, 0.6, Math.PI / 2);
    W.main.add(GEO.cyl, cx, fy + 0.3, cz + 2, 0.16, 1.8, 0.16, '#6b4528', 0, -0.6, Math.PI / 2);
    for (const [dx, dz, r] of [[0, 6.5, 0], [-5, 3, 1.2], [5, 3, -1.2]]) {
      W.main.add(GEO.cyl, cx + dx, fy + 0.4, cz + 2 + dz, 0.4, 3.2, 0.4, '#8a5a3a', 0, r, Math.PI / 2);
      W.obb(cx + dx, cz + 2 + dz, 1.6, 0.4, r, fy + 0.8);
    }
    const fireMat = new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: 0.9 });
    const fireMat2 = new THREE.MeshBasicMaterial({ color: '#ff5a2b', transparent: true, opacity: 0.85 });
    const fire = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(GEO.cone, i % 2 ? fireMat : fireMat2);
      f.position.set((Math.random() - 0.5) * 0.6, 0.6, (Math.random() - 0.5) * 0.6);
      f.userData.p = Math.random() * 10;
      fire.add(f);
    }
    fire.position.set(cx, fy, cz + 2);
    dynamic.add(fire);
    anims.push((t) => fire.children.forEach((f, i) => {
      const k = 0.8 + Math.sin(t * 9 + f.userData.p) * 0.25;
      f.scale.set(0.45 * k, 1.3 * k + (i === 0 ? 0.4 : 0), 0.45 * k);
      f.position.y = 0.4 + 0.65 * k;
    }));
    W.lights.push({ x: cx, y: fy + 1.2, z: cz + 2, color: '#ffb060', size: 10, always: 0.6 });
    W.circle(cx, cz + 2, 1.5, fy + 0.6);
    // lantern string + sign
    P.lightString(W, cx - 9, fy + 3, cz - 4, cx + 8, fy + 3, cz - 4, 12);
    const sg = signMesh('CAMPSITE', 4, 1, { bg: '#7a4e32', fg: '#ffe8b0', font: 90 });
    sg.position.set(cx - 14, heightAt(cx - 14, cz + 6) + 2.6, cz + 6); sg.rotation.y = -Math.PI / 2;
    dynamic.add(sg);
    W.main.cyl(cx - 14, heightAt(cx - 14, cz + 6), cz + 4.6, 0.12, 2.6, '#7a4e32');
    W.main.cyl(cx - 14, heightAt(cx - 14, cz + 6), cz + 7.4, 0.12, 2.6, '#7a4e32');
    reserved.push({ x: cx, z: cz, r: 16 });
    Z('camp', cx, cz + 2, 11);
  }
  await progress(0.55);

  // ------------------------------------------------ glow grotto (NE hill)
  {
    const gx = 82, gz = -104;
    const gy = heightAt(gx, gz);
    const rockC = ['#b3a8e0', '#a89cd8', '#c2b8ec'];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 7 + Math.random() * 2;
      const x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      W.flat.add(GEO.dodeca, x, heightAt(x, z) + 2.5, z, 4 + Math.random() * 1.5, 4.5 + Math.random() * 2, 4 + Math.random() * 1.5, rockC[i % 3], Math.random(), Math.random() * 3, 0);
    }
    W.flat.add(GEO.dodeca, gx, gy + 6, gz, 8, 6.5, 8, '#a89cd8', 0.3, 0.5, 0.1);
    // dark entrance facing south-west
    const ea = Math.atan2(-gz, -gx); // toward the plaza
    const ex = gx + Math.cos(ea) * 8.6, ez = gz + Math.sin(ea) * 8.6;
    const ey = heightAt(ex, ez);
    W.main.add(GEO.sphere, ex, ey + 1.6, ez, 3.0, 3.4, 1.4, '#1d1830', 0, -ea + Math.PI / 2, 0, { ao: 0 });
    // crystals
    const cc = ['#7dffd6', '#ff7de9', '#7fb8ff', '#ffe66b'];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 6;
      const x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      const y = heightAt(x, z) + (r < 8 ? 4 + Math.random() * 3 : 0);
      W.glow.add(GEO.cone4, x, y + 1.2, z, 0.5, 2.4 + Math.random() * 1.5, 0.5, cc[i % 4], (Math.random() - 0.5) * 0.6, Math.random() * 3, (Math.random() - 0.5) * 0.6);
    }
    for (let i = 0; i < 4; i++) {
      const a = ea + (i - 1.5) * 0.35;
      const x = gx + Math.cos(a) * 10.5, z = gz + Math.sin(a) * 10.5;
      W.glow.add(GEO.cone4, x, heightAt(x, z) + 1.3, z, 0.6, 2.6, 0.6, cc[i], 0, i, 0.2);
      W.lights.push({ x, y: heightAt(x, z) + 1.5, z, color: cc[i], size: 6, always: 0.5 });
    }
    W.obb(gx, gz, 9, 9, 0.4, gy + 12);
    reserved.push({ x: gx, z: gz, r: 16 });
    // shimmering portal in the cave mouth
    const portal = new THREE.Group();
    const ringM = new THREE.MeshBasicMaterial({ color: '#7dffd6' });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.3, 10, 40), ringM);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), new THREE.MeshBasicMaterial({ color: '#c9a6ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    portal.add(ring, disc);
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: ['#7dffd6', '#ff7de9', '#ffe66b'][i % 3] }));
      sp.userData.a = (i / 10) * Math.PI * 2;
      portal.add(sp);
    }
    portal.position.set(ex + Math.cos(ea) * 1.2, ey + 2.4, ez + Math.sin(ea) * 1.2);
    portal.rotation.y = -ea + Math.PI / 2;
    dynamic.add(portal);
    anims.push((t) => {
      ringM.color.setHSL((t * 0.08) % 1, 0.9, 0.7);
      disc.material.opacity = 0.4 + Math.sin(t * 2) * 0.15;
      disc.scale.setScalar(0.95 + Math.sin(t * 3) * 0.05);
      portal.children.forEach((c, i) => { if (c.userData.a !== undefined) { const a = c.userData.a + t * 0.8; c.position.set(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0.2); c.rotation.y = t * 3; } });
    });
    W.lights.push({ x: portal.position.x, y: portal.position.y, z: portal.position.z, color: '#b48bff', size: 12, always: 0.8 });
    const sg = signMesh('GLOW GROTTO', 5, 1.1, { bg: '#2b2350', fg: '#7dffd6', font: 80, border: '#ff7de9' });
    sg.position.set(ex + Math.cos(ea) * 3, ey + 4.6, ez + Math.sin(ea) * 3); sg.rotation.y = -ea + Math.PI / 2;
    dynamic.add(sg);
    Z('grotto', ex + Math.cos(ea) * 3.5, ez + Math.sin(ea) * 3.5, 5);
  }

  // ------------------------------------------------ trade plaza (NW)
  {
    const tx = -70, tz = -70;
    W.main.add(new THREE.CylinderGeometry(12, 12, 0.12, 40), tx, heightAt(tx, tz) + 0.05, tz, 1, 1, 1, '#e8dcc8', 0, 0, 0, { ao: 0 });
    const L = B.local(W, tx, tz, Math.atan2(-tx, -tz));
    // gazebo
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      L.cyl(Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5, 0.2, 3.6, '#ffffff');
    }
    L.cyl(0, 0, 0, 3.9, 0.35, '#c99a6b');
    L.add(new THREE.ConeGeometry(5, 2.4, 6), 0, 4.8, 0, 1, 1, 1, '#3aa7ff', 0, 0, 0);
    L.sphere(0, 6.2, 0, 0.35, '#ffd23f');
    L.collide(0, 0, 1, 1, 0.4);
    // booths (traders stand behind)
    const bc = ['#ff6fae', '#ffd23f', '#3fae6a'];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * 0.5 + (i - 1) * 0.95;
      const bx = Math.cos(a) * 8.5, bz = Math.sin(a) * 8.5;
      const LL = B.local(W, ...L.T(bx, bz), L.ry + Math.atan2(-bx, -bz));
      LL.box(0, 0, 0, 3.4, 1.1, 1.2, '#c99a6b');
      LL.box(-1.6, 0, -0.5, 0.15, 3.2, 0.15, '#ffffff'); LL.box(1.6, 0, -0.5, 0.15, 3.2, 0.15, '#ffffff');
      for (let k = 0; k < 4; k++) LL.add(GEO.box, -1.3 + k * 0.87, 3.25, -0.1, 0.9, 0.12, 1.6, k % 2 ? '#ffffff' : bc[i], -0.25, 0, 0);
      LL.collide(0, 0, 3.4, 1.2, 1.1);
      zones['trader' + i] = { id: 'trader' + i, ...LL.world(0, 0, 1.6), behind: LL.world(0, 0, -1.4), ry: LL.ry, r: 2.6 };
    }
    const sg = signMesh('TRADE PLAZA', 5, 1.1, { bg: '#3aa7ff', fg: '#ffffff', font: 80, border: '#ffd23f' });
    const sp = L.world(0, 7.4, 0); sg.position.copy(sp); sg.rotation.y = L.ry;
    dynamic.add(sg);
    reserved.push({ x: tx, z: tz, r: 14 });
    Z('trade', tx, tz, 12);
  }
  await progress(0.62);

  // ------------------------------------------------ neighborhood (west)
  const houseC = [
    { wall: '#ffe8c2', roof: '#e05a4a' }, { wall: '#d6f0ff', roof: '#3a7bd5' }, { wall: '#e6ffd6', roof: '#3fae6a' },
    { wall: '#ffe0ec', roof: '#c0507a' }, { wall: '#fff3b0', roof: '#d9903a' },
  ];
  const homeSlot = { x: -82, z: -19, ry: 0 };
  const housesSpots = [[-108, -19, 0], [-134, -19, 0], [-82, 19, Math.PI], [-108, 19, Math.PI], [-134, 19, Math.PI]];
  housesSpots.forEach(([x, z, ry], i) => {
    B.cottage(W, x, z, ry, { wall: houseC[i].wall, roof: houseC[i].roof });
    const fz = z + (ry === 0 ? 8.5 : -8.5);
    P.mailbox(W, x + 3.5, fz, houseC[i].roof);
    P.fenceLine(W, x - 9, fz + (ry === 0 ? 0.6 : -0.6), x - 2.5, fz + (ry === 0 ? 0.6 : -0.6));
    P.fenceLine(W, x + 2.5, fz + (ry === 0 ? 0.6 : -0.6), x + 9, fz + (ry === 0 ? 0.6 : -0.6));
    P.bush(W, x - 7, z, 0.9); P.bush(W, x + 7, z, 0.9);
    P.treeRound(W, x - 9, z - (ry === 0 ? 7 : -7), 0.9);
  });
  // player's lot: driveway & mailbox; house mesh itself is built by the house module
  P.mailbox(W, homeSlot.x + 4, homeSlot.z + 9.5, '#ffd23f');
  P.flowers(W, homeSlot.x - 6, homeSlot.z + 8.5, 8, 2);
  P.flowers(W, homeSlot.x + 7, homeSlot.z + 8.5, 8, 2);
  reserved.push({ x: homeSlot.x, z: homeSlot.z, r: 16 });
  for (let i = 0; i < 6; i++) P.lamp(W, -50 - i * 18, i % 2 ? 6.6 : -6.6);
  await progress(0.68);

  // ------------------------------------------------ farm (SW)
  {
    B.barn(W, -72, 90, Math.atan2(72, -90) * 0 + Math.PI * 0.85);
    B.windmill(W, -98, 70, 0.6);
    const blades = new THREE.Group();
    const bm = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const sm = new THREE.MeshLambertMaterial({ color: '#c99a6b' });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(GEO.box, sm); arm.scale.set(0.3, 6.2, 0.2); arm.position.y = 3.1;
      const sail = new THREE.Mesh(GEO.box, bm); sail.scale.set(1.4, 4.6, 0.08); sail.position.set(0.85, 3.6, 0);
      const g = new THREE.Group(); g.add(arm, sail); g.rotation.z = (i / 4) * Math.PI * 2;
      blades.add(g);
    }
    const hub = new THREE.Mesh(GEO.sphere, sm); hub.scale.setScalar(0.6); blades.add(hub);
    const wy = heightAt(-98, 70);
    blades.position.set(-98 + Math.sin(0.6) * 2.6, wy + 9.2, 70 + Math.cos(0.6) * 2.6);
    blades.rotation.y = 0.6;
    dynamic.add(blades);
    anims.push((t, dt) => { blades.rotation.z = t * 0.6; });
    // crop rows
    for (let r = 0; r < 6; r++) for (let k = 0; k < 9; k++) {
      const x = -60 + k * 1.6, z = 64 + r * 2.2;
      const y = heightAt(x, z);
      W.main.boxB(x, y, z, 1.2, 0.25, 1.6, '#8a5a3a');
      if (r % 2) W.flat.add(GEO.cone4, x, y + 0.7, z, 0.35, 0.9, 0.35, '#ffcf3a', 0, k, 0);
      else { W.flat.add(GEO.ico, x, y + 0.55, z, 0.45, 0.4, 0.45, '#5cc24a', 0, k, 0); W.main.sphere(x, y + 0.45, z + 0.3, 0.16, '#ff8a3d', 1, { ao: 0 }, true); }
    }
    reserved.push({ x: -53, z: 70, r: 10 });
    P.fenceLine(W, -63, 61, -45, 61, '#c99a6b');
    P.fenceLine(W, -63, 77, -45, 77, '#c99a6b');
    for (let i = 0; i < 5; i++) { const x = -84 + i * 2.6, z = 78; const y = heightAt(x, z); W.main.add(GEO.cyl, x, y + 0.6, z, 0.65, 1.3, 0.65, '#f0cf6b', 0, 0, Math.PI / 2); W.circle(x, z, 0.7, y + 1.2); }
    reserved.push({ x: -80, z: 82, r: 16 });
    Z('farm', -64, 82, 10);
  }

  // ------------------------------------------------ pond (SE)
  {
    const px = 60, pz = 82;
    const py = heightAt(px, pz);
    W.main.add(new THREE.CylinderGeometry(10.5, 10.8, 0.25, 32), px, py + 0.02, pz, 1, 1, 1, '#e8d2a8', 0, 0, 0, { ao: 0 });
    const pondMat = new THREE.MeshLambertMaterial({ color: '#4fc8e8', emissive: '#1a5a8a', emissiveIntensity: 0.25, transparent: true, opacity: 0.88 });
    const pond = new THREE.Mesh(new THREE.CircleGeometry(9.5, 32).rotateX(-Math.PI / 2), pondMat);
    pond.position.set(px, py + 0.17, pz);
    dynamic.add(pond);
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 6;
      W.main.add(GEO.cyl, px + Math.cos(a) * r, py + 0.2, pz + Math.sin(a) * r, 0.7, 0.04, 0.7, '#3fae6a', 0, 0, 0, { ao: 0 });
      if (i % 3 === 0) W.main.sphere(px + Math.cos(a) * r, py + 0.32, pz + Math.sin(a) * r, 0.2, '#ff9fc8', 1, { ao: 0 }, true);
    }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; P.rock(W, px + Math.cos(a) * 10.6, pz + Math.sin(a) * 10.6, 0.5 + Math.random() * 0.3); }
    P.bench(W, px - 13, pz, Math.PI / 2);
    reserved.push({ x: px, z: pz, r: 14 });
    Z('pond', px, pz, 10);
  }

  // ------------------------------------------------ lighthouse (NE coast)
  {
    const a = -Math.PI * 0.3;
    const r = coastR(Math.cos(a) * 100, Math.sin(a) * 100) - 6;
    const lx = Math.cos(a) * r, lz = Math.sin(a) * r;
    for (let i = 0; i < 7; i++) P.rock(W, lx + Math.cos(i) * 5, lz + Math.sin(i) * 5, 1.4 + Math.random());
    B.lighthouse(W, lx, lz);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff7c0', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    beam.geometry.translate(0, -20, 0);
    beam.rotation.z = Math.PI / 2;
    const beamG = new THREE.Group(); beamG.add(beam);
    beamG.position.set(lx, heightAt(lx, lz) + 20.1, lz);
    dynamic.add(beamG);
    anims.push((t, dt, night) => { beamG.rotation.y = t * 0.8; beam.visible = night > 0.3; });
    reserved.push({ x: lx, z: lz, r: 10 });
    Z('lighthouse', lx - Math.cos(a) * 8, lz - Math.sin(a) * 8, 6);
  }
  await progress(0.75);

  // ------------------------------------------------ road lamps
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    P.lamp(W, Math.cos(a) * 43.2, Math.sin(a) * 43.2);
  }
  for (let i = 0; i < 4; i++) P.lamp(W, 5.5, 50 + i * 18);
  for (let i = 0; i < 3; i++) P.lamp(W, 50 + i * 18, -5.5);

  // ------------------------------------------------ forests & nature
  function distToRoads(x, z) {
    let best = 1e9;
    for (const r of roads) {
      const dx = r.x2 - r.x1, dz = r.z2 - r.z1;
      const L2 = dx * dx + dz * dz;
      let t = ((x - r.x1) * dx + (z - r.z1) * dz) / L2;
      t = clamp(t, 0, 1);
      const d = Math.hypot(x - (r.x1 + dx * t), z - (r.z1 + dz * t)) - r.w / 2;
      if (d < best) best = d;
    }
    return best;
  }
  const isFree = (x, z, pad) => {
    if (Math.hypot(x, z) < 46) return false;
    for (const r of reserved) if (Math.hypot(x - r.x, z - r.z) < r.r + pad) return false;
    if (distToRoads(x, z) < pad + 1) return false;
    return true;
  };
  let placed = 0;
  const treeTarget = quality === 'low' ? 260 : 420;
  for (let tries = 0; tries < 6000 && placed < treeTarget; tries++) {
    const a = Math.random() * Math.PI * 2, r = 30 + Math.sqrt(Math.random()) * 140;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cr = coastR(x, z);
    if (r > cr - 14) continue;
    if (sandAt(x, z) > 0.2) continue;
    if (!isFree(x, z, 3)) continue;
    // forest density from noise: clumps
    const dens = Math.sin(x * 0.045) * Math.cos(z * 0.05) + Math.sin((x + z) * 0.02);
    if (dens < -0.2 && Math.random() < 0.75) continue;
    const s = 0.8 + Math.random() * 0.6;
    if (z < -70 || heightAt(x, z) > 2) P.treePine(W, x, z, s, Math.random() < 0.25);
    else if (Math.random() < 0.15) P.treeBlossom(W, x, z, s);
    else P.treeRound(W, x, z, s);
    reserved.push({ x, z, r: 2.2 });
    placed++;
  }
  const deco = quality === 'low' ? 250 : 520;
  for (let i = 0; i < deco; i++) {
    const a = Math.random() * Math.PI * 2, r = 25 + Math.random() * 140;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (r > coastR(x, z) - 14 || sandAt(x, z) > 0.2) continue;
    if (!isFree(x, z, 0.5)) continue;
    const k = Math.random();
    if (k < 0.35) P.grassTufts(W, x, z, 4, 1.2);
    else if (k < 0.55) P.flowers(W, x, z, 5, 1.4);
    else if (k < 0.75) P.bush(W, x, z, 0.6 + Math.random() * 0.5);
    else if (k < 0.85) P.rock(W, x, z, 0.4 + Math.random() * 0.6);
    else P.mushroom(W, x, z, 0.8 + Math.random() * 0.6);
  }
  await progress(0.85);

  // ------------------------------------------------ bake
  const terrain = buildTerrain();
  scene.add(terrain);
  const CH = 60;
  const shadowy = (o) => o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const mainMesh = W.main.build(staticMaterial(), CH);
  shadowy(mainMesh);
  const flatMesh = W.flat.build(staticMaterial({ flatShading: true }), CH);
  shadowy(flatMesh);
  const glassMat = staticMaterial({ emissive: new THREE.Color('#ffcf6b'), emissiveIntensity: 0 });
  const glassMesh = W.glass.build(glassMat, CH);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glowMesh = W.glow.build(glowMat, CH);
  scene.add(mainMesh, flatMesh, glassMesh, glowMesh);

  // night glow sprites
  const spriteMat = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const sprites = W.lights.map((l) => {
    const m = spriteMat.clone();
    m.color.set(l.color);
    const s = new THREE.Sprite(m);
    s.position.set(l.x, l.y, l.z);
    s.scale.setScalar(l.size);
    s.userData.always = l.always || 0;
    dynamic.add(s);
    return s;
  });

  Math.random = savedRandom;
  await progress(0.92);

  // ------------------------------------------------ collision structures
  const CELL = 16, OFF = 240, GN = Math.ceil((OFF * 2) / CELL);
  const grid = new Array(GN * GN).fill(null).map(() => ({ o: [], c: [], s: [] }));
  const cellIdx = (x, z) => {
    const i = Math.floor((x + OFF) / CELL), j = Math.floor((z + OFF) / CELL);
    if (i < 0 || j < 0 || i >= GN || j >= GN) return -1;
    return j * GN + i;
  };
  function insertObb(o) {
    const r = Math.hypot(o.hw, o.hd) + 1;
    for (let x = o.x - r; x <= o.x + r + CELL; x += CELL) for (let z = o.z - r; z <= o.z + r + CELL; z += CELL) {
      const k = cellIdx(Math.min(x, o.x + r), Math.min(z, o.z + r));
      if (k >= 0 && !grid[k].o.includes(o)) grid[k].o.push(o);
    }
  }
  function insertCircle(c) {
    for (let x = c.x - c.r; x <= c.x + c.r + CELL; x += CELL) for (let z = c.z - c.r; z <= c.z + c.r + CELL; z += CELL) {
      const k = cellIdx(Math.min(x, c.x + c.r), Math.min(z, c.z + c.r));
      if (k >= 0 && !grid[k].c.includes(c)) grid[k].c.push(c);
    }
  }
  obbs.forEach(insertObb);
  circles.forEach(insertCircle);
  for (const c of canopies) { const k = cellIdx(c.x, c.z); if (k >= 0) grid[k].s.push(c); }

  const world = {
    zones, obbs, circles, anims, sprites, glassMat, glowMat, homeSlot, wheelPos, wheel: world_wheel,
    heightAt, dynamic,
    addObb(o) { o.c = Math.cos(o.ry); o.s = Math.sin(o.ry); obbs.push(o); insertObb(o); return o; },
    removeObb(o) {
      const i = obbs.indexOf(o); if (i >= 0) obbs.splice(i, 1);
      for (const g of grid) { const k = g.o.indexOf(o); if (k >= 0) g.o.splice(k, 1); }
    },
    near(x, z) { const k = cellIdx(x, z); return k >= 0 ? grid[k] : { o: [], c: [], s: [] }; },
    // push a circle (player/pet) out of solid things it's not standing on
    resolve(pos, r, height = 1.8) {
      for (let pass = 0; pass < 2; pass++) {
        const cell = world.near(pos.x, pos.z);
        for (const o of cell.o) {
          if (pos.y >= o.top - 0.35 || pos.y + height < o.bottom) continue;
          const dx = pos.x - o.x, dz = pos.z - o.z;
          const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
          const cx = clamp(lx, -o.hw, o.hw), cz = clamp(lz, -o.hd, o.hd);
          let ex = lx - cx, ez = lz - cz;
          const d2 = ex * ex + ez * ez;
          if (d2 > r * r) continue;
          let nlx, nlz;
          if (d2 < 1e-6) {
            // center inside box: push along smallest penetration axis
            const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz);
            if (px < pz) { nlx = Math.sign(lx) * (o.hw + r); nlz = lz; } else { nlx = lx; nlz = Math.sign(lz) * (o.hd + r); }
          } else {
            const d = Math.sqrt(d2);
            nlx = cx + (ex / d) * r; nlz = cz + (ez / d) * r;
          }
          pos.x = o.x + nlx * o.c + nlz * o.s;
          pos.z = o.z - nlx * o.s + nlz * o.c;
        }
        for (const c of cell.c) {
          if (pos.y >= c.top - 0.35) continue;
          const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
          if (d < m && d > 1e-5) { pos.x = c.x + (dx / d) * m; pos.z = c.z + (dz / d) * m; }
        }
      }
    },
    groundAt(x, z, y, r = 0.3) {
      let g = heightAt(x, z);
      const cell = world.near(x, z);
      for (const o of cell.o) {
        if (o.top > y + 0.6 || o.top <= g) continue;
        const dx = x - o.x, dz = z - o.z;
        const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
        if (Math.abs(lx) <= o.hw + r * 0.5 && Math.abs(lz) <= o.hd + r * 0.5) g = o.top;
      }
      for (const c of cell.c) {
        if (c.top > y + 0.6 || c.top <= g) continue;
        if (Math.hypot(x - c.x, z - c.z) < c.r) g = c.top;
      }
      return g;
    },
    // ray vs boxes for camera collision: returns fraction 0..1 of segment
    raycast(ax, ay, az, bx, by, bz) {
      let best = 1;
      const seen = new Set();
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        const cell = world.near(ax + (bx - ax) * (i / steps), az + (bz - az) * (i / steps));
        for (const o of cell.o) {
          if (seen.has(o)) continue; seen.add(o);
          // into local frame
          const tx = (p, q) => [(p - o.x) * o.c - (q - o.z) * o.s, (p - o.x) * o.s + (q - o.z) * o.c];
          const [alx, alz] = tx(ax, az), [blx, blz] = tx(bx, bz);
          const d = [blx - alx, by - ay, blz - alz], s = [alx, ay, alz];
          const mn = [-o.hw, o.bottom, -o.hd], mx = [o.hw, o.top, o.hd];
          let t0 = 0, t1 = 1, ok = true;
          for (let k = 0; k < 3; k++) {
            if (Math.abs(d[k]) < 1e-8) { if (s[k] < mn[k] || s[k] > mx[k]) { ok = false; break; } continue; }
            let ta = (mn[k] - s[k]) / d[k], tb = (mx[k] - s[k]) / d[k];
            if (ta > tb) [ta, tb] = [tb, ta];
            t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
            if (t0 > t1) { ok = false; break; }
          }
          if (ok && t0 < best && t0 > 0) best = t0;
        }
        // tree canopies (spheres) so foliage never hides the player
        for (const c of cell.s) {
          if (seen.has(c)) continue; seen.add(c);
          const dx = bx - ax, dy = by - ay, dz = bz - az;
          const fx = ax - c.x, fy = ay - c.y, fz = az - c.z;
          const A = dx * dx + dy * dy + dz * dz, Bq = 2 * (fx * dx + fy * dy + fz * dz), Cq = fx * fx + fy * fy + fz * fz - c.r * c.r;
          const disc = Bq * Bq - 4 * A * Cq;
          if (disc < 0 || Cq < 0) continue;
          const t = (-Bq - Math.sqrt(disc)) / (2 * A);
          if (t > 0.05 && t < best) best = t;
        }
      }
      return best;
    },
    update(t, dt, night) {
      for (const a of anims) a(t, dt, night);
      glassMat.emissiveIntensity = night * 1.1;
      const k = 0.55 + night * 0.6;
      glowMat.color.setRGB(k, k, k);
      for (const s of sprites) s.material.opacity = Math.max(night * 0.85, s.userData.always * (0.6 + 0.4 * Math.sin(t * 8 + s.position.x)));
    },
  };

  // ------------------------------------------------ navigation grid
  const NC = 3, NOFF = 186, NN = Math.ceil((NOFF * 2) / NC);
  const nav = new Uint8Array(NN * NN);
  for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
    const x = -NOFF + (i + 0.5) * NC, z = -NOFF + (j + 0.5) * NC;
    let blocked = heightAt(x, z) < WATER_Y - 0.9;
    if (!blocked) {
      const cell = world.near(x, z);
      for (const o of cell.o) {
        if (o.top < 0.9 + heightAt(x, z)) continue;
        const dx = x - o.x, dz = z - o.z;
        const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
        if (Math.abs(lx) < o.hw + 0.8 && Math.abs(lz) < o.hd + 0.8) { blocked = true; break; }
      }
      if (!blocked) for (const c of cell.c) if (c.top > 1.2 + heightAt(x, z) && Math.hypot(x - c.x, z - c.z) < c.r + 0.6) { blocked = true; break; }
    }
    nav[j * NN + i] = blocked ? 1 : 0;
  }
  world.findPath = (sx, sz, tx, tz) => astar(nav, NN, NC, NOFF, sx, sz, tx, tz);

  // ------------------------------------------------ minimap image
  world.minimap = drawMinimap(roads, obbs, zones);
  await progress(1);
  return world;
}

// ---------------------------------------------------------------- A*
function astar(nav, N, C, OFF, sx, sz, tx, tz) {
  const toI = (x) => clamp(Math.floor((x + OFF) / C), 0, N - 1);
  let si = toI(sx), sj = toI(sz), ti = toI(tx), tj = toI(tz);
  const free = (i, j) => i >= 0 && j >= 0 && i < N && j < N && nav[j * N + i] === 0;
  // snap blocked endpoints to nearest free cell
  const snap = (i, j) => {
    if (free(i, j)) return [i, j];
    for (let r = 1; r < 6; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (free(i + di, j + dj)) return [i + di, j + dj];
    return [i, j];
  };
  [si, sj] = snap(si, sj); [ti, tj] = snap(ti, tj);
  const start = sj * N + si, goal = tj * N + ti;
  const g = new Float32Array(N * N).fill(1e9);
  const came = new Int32Array(N * N).fill(-1);
  const closed = new Uint8Array(N * N);
  const open = [start];
  const f = new Float32Array(N * N).fill(1e9);
  g[start] = 0;
  const hfun = (k) => { const i = k % N, j = (k / N) | 0; return Math.hypot(i - ti, j - tj); };
  f[start] = hfun(start);
  let iter = 0;
  while (open.length && iter++ < 9000) {
    // pop lowest f (binary-ish: linear scan is fine for our sizes)
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
    const cur = open[bi];
    open[bi] = open[open.length - 1]; open.pop();
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const ci = cur % N, cj = (cur / N) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = ci + di, nj = cj + dj;
      if (!free(ni, nj)) continue;
      if (di && dj && (!free(ci + di, cj) || !free(ci, cj + dj))) continue;
      const nk = nj * N + ni;
      if (closed[nk]) continue;
      const ng = g[cur] + (di && dj ? 1.414 : 1);
      if (ng < g[nk]) { g[nk] = ng; came[nk] = cur; f[nk] = ng + hfun(nk); open.push(nk); }
    }
  }
  if (came[goal] === -1 && goal !== start) return [{ x: tx, z: tz }];
  const pts = [];
  let k = goal;
  while (k !== -1 && k !== start) { pts.push({ x: -OFF + ((k % N) + 0.5) * C, z: -OFF + (((k / N) | 0) + 0.5) * C }); k = came[k]; }
  pts.reverse();
  // simplify: drop collinear points
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (i > 0 && i < pts.length - 1) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      if (Math.abs((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) < 0.01) continue;
    }
    out.push(pts[i]);
  }
  out.push({ x: tx, z: tz });
  return out;
}

// ---------------------------------------------------------------- minimap
function drawMinimap(roads, obbs, zones) {
  const S = 512, SPAN = 380;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  const toPx = (w) => (w / SPAN + 0.5) * S;
  x.fillStyle = '#3d9be8'; x.fillRect(0, 0, S, S);
  const img = x.getImageData(0, 0, S, S);
  for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) {
    const wx = (i / S - 0.5) * SPAN, wz = (j / S - 0.5) * SPAN;
    const h = heightAt(wx, wz);
    let col;
    if (h < WATER_Y - 1.5) col = [61, 155, 232];
    else if (h < WATER_Y) col = [95, 200, 230];
    else if (sandAt(wx, wz) > 0.5) col = [245, 223, 160];
    else { const k = Math.min(1, h / 8); col = [120 + k * 40, 205 + k * 20, 90 + k * 30]; }
    for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) {
      const o = ((j + dj) * S + (i + di)) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  // roads
  x.lineCap = 'round';
  x.strokeStyle = '#e8e2d6';
  x.lineWidth = (8 / SPAN) * S * 1.4;
  x.beginPath(); x.arc(toPx(0), toPx(0), (36 / SPAN) * S, 0, Math.PI * 2); x.stroke();
  for (const r of roads) {
    x.lineWidth = Math.max(3, (r.w / SPAN) * S * 0.8);
    x.beginPath(); x.moveTo(toPx(r.x1), toPx(r.z1)); x.lineTo(toPx(r.x2), toPx(r.z2)); x.stroke();
  }
  x.fillStyle = '#f2e6cc';
  x.beginPath(); x.arc(toPx(0), toPx(0), (26 / SPAN) * S, 0, Math.PI * 2); x.fill();
  // buildings
  x.fillStyle = 'rgba(70,60,110,0.55)';
  for (const o of obbs) {
    if (o.hw < 1.5 && o.hd < 1.5) continue;
    if (o.top - o.bottom < 3) continue;
    x.save(); x.translate(toPx(o.x), toPx(o.z)); x.rotate(-o.ry);
    const w = (o.hw * 2 / SPAN) * S, h = (o.hd * 2 / SPAN) * S;
    x.fillRect(-w / 2, -h / 2, w, h);
    x.restore();
  }
  return { canvas: c, span: SPAN, size: S };
}
