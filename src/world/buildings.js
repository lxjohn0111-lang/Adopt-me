// Landmark buildings. Each is assembled from primitives in local space
// (front = local +Z) and baked into the static batches.
import * as THREE from 'three';
import { GEO, signMesh, textTexture } from '../gfx/builder.js';

export function local(W, ox, oz, ry, oy) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const baseY = oy !== undefined ? oy : W.h(ox, oz);
  const T = (lx, lz) => [ox + lx * c + lz * s, oz - lx * s + lz * c];
  const L = {
    oy: baseY, T, ry,
    add(geo, lx, ly, lz, sx, sy, sz, color, rx = 0, rr = 0, rz = 0, batch = 'main', opts) {
      const [x, z] = T(lx, lz);
      W[batch].add(geo, x, baseY + ly, z, sx, sy, sz, color, rx, ry + rr, rz, opts);
    },
    box(lx, ly, lz, w, h, d, color, batch = 'main', rr = 0, opts) { L.add(GEO.box, lx, ly + h / 2, lz, w, h, d, color, 0, rr, 0, batch, opts); },
    cyl(lx, ly, lz, r, h, color, batch = 'main', lo) { L.add(lo ? GEO.cylLo : GEO.cyl, lx, ly + h / 2, lz, r, h, r, color, 0, 0, 0, batch); },
    sphere(lx, ly, lz, r, color, sy = 1, batch = 'main') { L.add(GEO.sphere, lx, ly, lz, r, r * sy, r, color, 0, 0, 0, batch, { ao: 0.1 }); },
    cone(lx, ly, lz, r, h, color, batch = 'main', seg4) { L.add(seg4 ? GEO.cone4 : GEO.cone, lx, ly + h / 2, lz, r, h, r, color, 0, seg4 ? Math.PI / 4 : 0, 0, batch); },
    prism(lx, ly, lz, w, h, d, color, rr = 0) { L.add(GEO.prism, lx, ly + h / 2, lz, w, h, d, color, 0, rr, 0, 'main', { ao: 0.05 }); },
    collide(lx, lz, w, d, top, bottom = -5) { const [x, z] = T(lx, lz); W.obb(x, z, w / 2, d / 2, ry, baseY + top, baseY + bottom); },
    sign(text, lx, ly, lz, w, h, opts = {}) {
      const m = signMesh(text, w, h, opts);
      const [x, z] = T(lx, lz);
      m.position.set(x, baseY + ly, z);
      m.rotation.y = ry + (opts.rot || 0);
      W.dynamic.add(m);
      return m;
    },
    world(lx, ly, lz) { const [x, z] = T(lx, lz); return new THREE.Vector3(x, baseY + ly, z); },
  };
  return L;
}

// Generic shop shell with lots of detail knobs
function shell(L, o) {
  const { w, d, h } = o;
  // foundation + step
  L.box(0, -0.4, 0, w + 1.2, 0.6, d + 1.2, o.base || '#d8d2c8');
  L.box(0, -0.4, d / 2 + 1.1, 4.2, 0.45, 1.6, o.base || '#d8d2c8');
  // walls
  L.box(0, 0, 0, w, h, d, o.wall);
  // corner pillars
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.box(sx * w / 2, 0, sz * d / 2, 0.7, h + 0.1, 0.7, o.trim);
  // top trim
  L.box(0, h - 0.3, 0, w + 0.5, 0.5, d + 0.5, o.trim);
  // door
  const dw = o.doorW || 2.6;
  L.box(0, 0, d / 2 + 0.05, dw + 0.6, 3.7, 0.2, o.trim);
  L.box(0, 0, d / 2 + 0.12, dw, 3.4, 0.15, o.door || '#7a4e32');
  L.box(-dw / 4, 0.3, d / 2 + 0.2, dw / 2 - 0.25, 2.6, 0.08, '#a8d8ff', 'glass');
  L.box(dw / 4, 0.3, d / 2 + 0.2, dw / 2 - 0.25, 2.6, 0.08, '#a8d8ff', 'glass');
  // front windows
  const nWin = o.windows !== undefined ? o.windows : 2;
  for (let i = 0; i < nWin; i++) {
    const side = i % 2 ? 1 : -1;
    const off = (dw / 2 + 1.0 + Math.floor(i / 2) * 3.4 + 1.4) * side;
    if (Math.abs(off) + 1.5 > w / 2) continue;
    L.box(off, 1.0, d / 2 + 0.05, 2.8, 2.6, 0.2, o.trim);
    L.box(off, 1.2, d / 2 + 0.12, 2.3, 2.2, 0.12, '#a8d8ff', 'glass');
    L.box(off, 2.2, d / 2 + 0.2, 2.3, 0.12, 0.06, o.trim);
    L.box(off, 0.85, d / 2 + 0.45, 2.9, 0.18, 0.6, o.trim);
  }
  // side windows
  for (const sx of [-1, 1]) for (let k = -1; k <= 1; k += 2) {
    if (d < 8) continue;
    L.box(sx * (w / 2 + 0.05), 1.3, k * d / 5, 0.15, 2.2, 2.2, '#a8d8ff', 'glass');
  }
  // awning
  if (o.awning) {
    const aw = w - 1.4, n = Math.round(aw / 1.2);
    for (let i = 0; i < n; i++) {
      const lx = -aw / 2 + (i + 0.5) * (aw / n);
      L.add(GEO.box, lx, 3.9, d / 2 + 1.0, aw / n + 0.02, 0.12, 2.2, i % 2 ? '#ffffff' : o.awning, -0.35, 0, 0);
    }
    L.box(0, 3.45, d / 2 + 2.05, aw, 0.25, 0.2, o.awning);
  }
  // roof
  if (o.roof === 'gable') {
    L.prism(0, h, 0, w + 1.6, o.roofH || 4, d + 1.4, o.roofColor);
  } else if (o.roof === 'hip') {
    L.add(GEO.cone4, 0, h + (o.roofH || 3.5) / 2, 0, (w + 1.6) * 0.72, o.roofH || 3.5, (d + 1.6) * 0.72, o.roofColor, 0, Math.PI / 4, 0);
  } else if (o.roof === 'flat') {
    L.box(0, h, 0, w + 0.6, 0.4, d + 0.6, o.roofColor);
    L.box(0, h + 0.4, d / 2 + 0.1, w + 0.6, 0.6, 0.3, o.trim);
  } else if (o.roof === 'dome') {
    L.add(GEO.sphere, 0, h, 0, w * 0.52, (o.roofH || 5), d * 0.52, o.roofColor, 0, 0, 0, 'main', { ao: 0 });
  }
  L.collide(0, 0, w + 0.8, d + 0.8, h + (o.roofH || 3));
}

// ---------------------------------------------------------------- landmarks
export function hatchery(W, x, z, ry) {
  const L = local(W, x, z, ry);
  shell(L, { w: 20, d: 15, h: 7, wall: '#fff1c2', trim: '#ffb84a', roofColor: '#ffcf5a', roof: 'flat', windows: 4, awning: '#ff9f3a', door: '#e07a2e' });
  // giant egg on the roof in a straw nest
  L.add(GEO.torus, 0, 7.6, -1, 4.2, 4.2, 3.2, '#e0b45a', Math.PI / 2, 0, 0);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    L.add(GEO.box, Math.cos(a) * 4.2, 7.9, -1 + Math.sin(a) * 4.2, 2.2, 0.15, 0.25, i % 2 ? '#d9a54a' : '#f0c870', 0.3, a, 0.4);
  }
  L.add(GEO.sphere, 0, 11.2, -1, 3.4, 4.6, 3.4, '#bfeea0', 0, 0, 0, 'main', { ao: 0.05 });
  const spots = [[1.6, 12.4, 1.8], [-2.2, 10.6, 1.6], [0.4, 9.4, 2.9], [-1.0, 13.6, 1.2], [2.6, 10.2, 0.4], [-2.6, 12.2, -1.2]];
  for (const [sx, sy, sz] of spots) L.add(GEO.sphere, sx, sy, sz - 1, 0.7, 0.7, 0.3, '#78c552', 0, Math.atan2(sx, sz), 0, 'main', { ao: 0 });
  // little eggs by the door
  const ec = ['#ffd6f6', '#8adcff', '#ffe98f'];
  for (let i = 0; i < 3; i++) L.add(GEO.sphere, -5.5 + i * 1.3, 0.6, 9.2, 0.55, 0.75, 0.55, ec[i], 0, 0, 0, 'main', { ao: 0 });
  for (let i = 0; i < 3; i++) L.add(GEO.sphere, 4.2 + i * 1.3, 0.6, 9.2, 0.55, 0.75, 0.55, ec[2 - i], 0, 0, 0, 'main', { ao: 0 });
  L.sign('HATCHERY', 0, 5.8, 7.8, 9, 1.9, { bg: '#ff9f3a', fg: '#ffffff', stroke: '#c0541a', font: 84, border: '#fff1c2' });
  return L;
}

export function vet(W, x, z, ry) {
  const L = local(W, x, z, ry);
  shell(L, { w: 18, d: 14, h: 7.5, wall: '#ffffff', trim: '#6fd3c0', roofColor: '#4fc3b0', roof: 'hip', roofH: 3.5, windows: 4, awning: '#4fc3b0', door: '#3aa0d8' });
  // red cross on roof front
  L.box(0, 8.3, 7.2, 1.0, 3.2, 0.5, '#ff4a5a', 'glow');
  L.box(0, 9.4, 7.2, 3.2, 1.0, 0.5, '#ff4a5a', 'glow');
  L.sign('VET CLINIC', 0, 5.6, 7.3, 8, 1.6, { bg: '#ffffff', fg: '#2a9d8f', border: '#6fd3c0', font: 80 });
  // ambulance-ish cart
  L.box(8.5, 0, 10, 2.4, 1.6, 3.8, '#ffffff');
  L.box(8.5, 1.6, 9.2, 2.2, 0.9, 2.0, '#a8d8ff', 'glass');
  L.box(8.5, 1.0, 12, 2.45, 0.3, 0.1, '#ff4a5a');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.add(GEO.cyl, 8.5 + sx * 1.2, 0.4, 10 + sz * 1.3, 0.45, 0.3, 0.45, '#2b2b35', 0, 0, Math.PI / 2);
  L.collide(8.5, 10, 2.6, 4, 2.4);
  return L;
}

export function market(W, x, z, ry) {
  const L = local(W, x, z, ry);
  shell(L, { w: 20, d: 14, h: 7, wall: '#ffe27a', trim: '#ff6b5a', roofColor: '#ff6b5a', roof: 'flat', windows: 4, awning: '#ff6b5a', door: '#c0392b' });
  // fruit crates out front
  const fruit = ['#ff4a4a', '#ffb02e', '#7ed957', '#ffd23f'];
  for (let i = 0; i < 4; i++) {
    const lx = -8 + i * 1.6 + (i > 1 ? 11 : 0);
    L.box(lx, 0, 9.6, 1.3, 0.8, 1.1, '#c99a5c');
    for (let k = 0; k < 6; k++) L.sphere(lx - 0.4 + (k % 3) * 0.4, 0.95, 9.4 + Math.floor(k / 3) * 0.4, 0.2, fruit[i], 1, 'main');
    L.collide(lx, 9.6, 1.3, 1.1, 0.9);
  }
  // giant bone sign on roof
  L.add(GEO.cyl, 0, 9.0, 0, 0.5, 5, 0.5, '#fff6e6', 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) L.sphere(sx * 2.6, 9.0 + sy * 0.45, 0, 0.75, '#fff6e6');
  L.sign('PET MART', 0, 5.6, 7.3, 8, 1.7, { bg: '#ff6b5a', fg: '#ffffff', stroke: '#a8322a', border: '#ffe27a', font: 88 });
  return L;
}

export function pizza(W, x, z, ry) {
  const L = local(W, x, z, ry);
  shell(L, { w: 17, d: 13, h: 6.5, wall: '#ffb36b', trim: '#d94a3a', roofColor: '#d94a3a', roof: 'gable', roofH: 3.6, windows: 2, awning: '#2f9e5a', door: '#7a3a2a' });
  // giant pizza slice on roof
  const slice = new THREE.Shape();
  slice.moveTo(-2.6, 0); slice.lineTo(2.6, 0); slice.lineTo(0, -5.5); slice.closePath();
  const sg = new THREE.ExtrudeGeometry(slice, { depth: 0.5, bevelEnabled: false });
  L.add(sg, 0, 13.2, 1.0, 1, 1, 1, '#ffd25a', 0, 0, 0);
  L.add(GEO.box, 0, 13.2, 1.25, 5.6, 0.7, 0.8, '#d9903a', 0, 0, 0);
  for (const [px, py] of [[-0.9, -1.4], [0.8, -2.2], [0, -3.6], [-0.2, -0.8], [1.3, -0.9]]) L.add(GEO.cyl, px, 13.2 + py, 1.55, 0.38, 0.12, 0.38, '#e0433a', Math.PI / 2, 0, 0);
  L.add(GEO.box, 0, 10.0, 0.6, 0.3, 1.8, 0.3, '#7a4e32', 0, 0, 0);
  // patio tables
  for (const lx of [-6, 6]) {
    L.cyl(lx, 0, 10.5, 0.9, 0.9, '#ffffff');
    L.cyl(lx, 0, 10.5, 0.1, 2.6, '#ffffff');
    L.add(GEO.cone, lx, 2.9, 10.5, 1.9, 0.7, 1.9, lx < 0 ? '#2f9e5a' : '#d94a3a', 0, 0, 0, 'main');
    L.collide(lx, 10.5, 1.8, 1.8, 1.0);
  }
  L.sign('PIZZA PALS', 0, 4.7, 6.8, 7.5, 1.5, { bg: '#2f9e5a', fg: '#ffffff', border: '#ffd25a', font: 80 });
  return L;
}

export function salon(W, x, z, ry) {
  const L = local(W, x, z, ry);
  shell(L, { w: 17, d: 13, h: 7, wall: '#ffc9e0', trim: '#b46bff', roofColor: '#9b59ff', roof: 'dome', roofH: 4.2, windows: 2, awning: '#ff6fae', door: '#b46bff' });
  // round windows
  for (const sx of [-1, 1]) L.add(GEO.cyl, sx * 5.4, 4.2, 6.6, 1.1, 0.2, 1.1, '#a8d8ff', Math.PI / 2, 0, 0, 'glass');
  // giant bubbles + bow on top
  L.sphere(-3.5, 11.5, 0, 1.3, '#ffe0f0');
  L.sphere(3.0, 12.2, 1.0, 0.9, '#e7d4ff');
  L.add(GEO.sphere, -1.5, 11.6, 0, 1.6, 1.0, 0.8, '#ff6fae', 0, 0, 0.5);
  L.add(GEO.sphere, 1.5, 11.6, 0, 1.6, 1.0, 0.8, '#ff6fae', 0, 0, -0.5);
  L.sphere(0, 11.6, 0.2, 0.7, '#ff3f8f');
  L.sign('FLUFF & PUFF', 0, 5.4, 6.8, 8, 1.6, { bg: '#ff6fae', fg: '#ffffff', stroke: '#b8336b', border: '#ffe0f0', font: 70 });
  return L;
}

export function school(W, x, z, ry) {
  const L = local(W, x, z, ry);
  shell(L, { w: 24, d: 15, h: 8, wall: '#e8735a', trim: '#fff1dc', roofColor: '#5a6b8f', roof: 'gable', roofH: 4.5, windows: 6, door: '#3a5a8f' });
  // bell tower
  L.box(0, 8, 2, 4.2, 6, 4.2, '#fff1dc');
  L.add(GEO.cone4, 0, 17.5, 2, 3.6, 3.2, 3.6, '#5a6b8f', 0, Math.PI / 4, 0);
  L.add(GEO.cyl, 0, 12, 4.15, 1.5, 0.15, 1.5, '#ffffff', Math.PI / 2, 0, 0, 'glow');
  L.add(GEO.box, 0, 12.35, 4.3, 0.12, 0.9, 0.08, '#2b2350', 0, 0, 0);
  L.add(GEO.box, 0.3, 12.0, 4.3, 0.7, 0.12, 0.08, '#2b2350', 0, 0, 0);
  L.sphere(0, 14.6, 2, 0.8, '#ffcf3a');
  // flagpole
  L.cyl(9, 0, 11, 0.12, 10, '#d8dde8');
  L.add(GEO.box, 10.4, 8.9, 11, 2.6, 1.6, 0.06, '#3aa7ff', 0, 0, 0);
  L.add(GEO.sphere, 10.4, 8.9, 11.05, 0.45, 0.45, 0.1, '#ffffff', 0, 0, 0);
  L.collide(9, 11, 0.5, 0.5, 10);
  L.sign('PAWTOPIA ACADEMY', 0, 6.1, 7.8, 10, 1.6, { bg: '#fff1dc', fg: '#c0392b', border: '#e8735a', font: 64 });
  return L;
}

export function homeStore(W, x, z, ry) {
  const L = local(W, x, z, ry);
  shell(L, { w: 19, d: 14, h: 7, wall: '#c99a6b', trim: '#7a5236', roofColor: '#4f9a5a', roof: 'gable', roofH: 4, windows: 4, awning: '#4f9a5a', door: '#5a3a24' });
  // log texture strips
  for (let i = 0; i < 6; i++) L.box(0, 0.6 + i * 1.1, 7.05, 18.6, 0.12, 0.05, '#a87a4e');
  // giant chair on roof
  L.box(0, 11.6, 0.5, 3.4, 0.5, 3.0, '#ff8a3d');
  L.box(0, 12.1, -0.9, 3.4, 3.2, 0.5, '#ff8a3d');
  for (const sx of [-1.4, 1.4]) for (const sz of [-1, 1.8]) L.box(sx, 10.2, sz * 0.8, 0.35, 1.5, 0.35, '#7a4e32');
  L.sign('COZY HOME CO.', 0, 5.6, 7.3, 8.5, 1.6, { bg: '#4f9a5a', fg: '#ffffff', border: '#fff1dc', font: 72 });
  return L;
}

export function hatHut(W, x, z, ry) {
  const L = local(W, x, z, ry);
  L.cyl(0, -0.3, 0, 4.2, 0.5, '#d8d2c8');
  L.cyl(0, 0, 0, 3.4, 3.6, '#7fd3ff');
  L.box(0, 0, 3.3, 3.8, 1.2, 0.6, '#ffffff');
  L.box(0, 1.2, 3.25, 3.4, 2.1, 0.3, '#a8d8ff', 'glass');
  // giant top hat roof
  L.cyl(0, 3.6, 0, 5.2, 0.45, '#2b2535');
  L.cyl(0, 4.05, 0, 3.4, 4.0, '#2b2535');
  L.cyl(0, 4.4, 0, 3.45, 0.7, '#ff4a6a');
  L.collide(0, 0, 7.6, 7.6, 8.1);
  L.sign('HAT HUT', 0, 2.75, 3.65, 3.6, 0.9, { bg: '#ff4a6a', fg: '#ffffff', font: 80 });
  return L;
}

export function cottage(W, x, z, ry, o = {}) {
  const L = local(W, x, z, ry);
  const w = o.w || 12, d = o.d || 10, h = o.h || 5;
  L.box(0, -0.3, 0, w + 1, 0.5, d + 1, '#d8d2c8');
  L.box(0, 0, 0, w, h, d, o.wall || '#ffe8c2');
  L.prism(0, h, 0, w + 1.4, o.roofH || 3.6, d + 1.4, o.roof || '#e05a4a');
  L.box(w * 0.28, h + 0.6, -d * 0.15, 1.1, 3, 1.1, '#b0675a');
  // door + porch
  L.box(0, 0, d / 2 + 0.06, 2.1, 3.2, 0.15, o.door || '#7a4e32');
  L.sphere(0.65, 1.5, d / 2 + 0.2, 0.1, '#ffd23f');
  L.box(0, -0.3, d / 2 + 1.2, 4, 0.4, 2.2, '#c99a6b');
  for (const sx of [-1, 1]) {
    L.box(sx * w * 0.3, 1.2, d / 2 + 0.06, 2.2, 2.0, 0.12, '#a8d8ff', 'glass');
    L.box(sx * w * 0.3, 2.25, d / 2 + 0.1, 2.5, 0.15, 0.15, '#ffffff');
    L.box(sx * w * 0.3, 1.05, d / 2 + 0.3, 2.4, 0.15, 0.4, '#ffffff');
    // flower box
    L.box(sx * w * 0.3, 0.75, d / 2 + 0.35, 2.2, 0.35, 0.4, '#8a5a3a');
    for (let k = 0; k < 4; k++) L.sphere(sx * w * 0.3 - 0.8 + k * 0.55, 1.05, d / 2 + 0.4, 0.17, ['#ff6fae', '#ffd23f', '#ffffff', '#ff5a5a'][k]);
  }
  L.collide(0, 0, w + 0.6, d + 0.6, h + 3);
  return L;
}

export function playerHouseMesh(tier, wallColor) {
  // separate dynamic batch so upgrading can rebuild it
  const sizes = [{ w: 12, d: 10, h: 5, rh: 3.6 }, { w: 16, d: 12, h: 6.5, rh: 4.2 }, { w: 22, d: 15, h: 8, rh: 5 }];
  return sizes[tier] || sizes[0];
}

export function lighthouse(W, x, z) {
  const L = local(W, x, z, 0);
  L.cyl(0, -0.5, 0, 4.2, 1.2, '#a7a9b8');
  for (let i = 0; i < 6; i++) {
    const r0 = 2.6 - i * 0.18;
    L.add(new THREE.CylinderGeometry(r0 - 0.18, r0, 3, 16), 0, 0.7 + i * 3 + 1.5, 0, 1, 1, 1, i % 2 ? '#ffffff' : '#ff5a5a');
  }
  L.cyl(0, 18.7, 0, 2.2, 0.4, '#3d4458');
  L.cyl(0, 19.1, 0, 1.4, 2.0, '#fff3b0', 'glow');
  L.cone(0, 21.1, 0, 1.9, 1.8, '#ff5a5a');
  L.collide(0, 0, 6, 6, 22);
  return L;
}

export function windmill(W, x, z, ry) {
  const L = local(W, x, z, ry);
  L.add(new THREE.CylinderGeometry(2.0, 3.0, 10, 8), 0, 5, 0, 1, 1, 1, '#fff1dc');
  L.cone(0, 10, 0, 2.6, 3, '#c0392b', 'main');
  L.box(0, 0, 2.7, 1.6, 2.6, 0.3, '#7a4e32');
  L.collide(0, 0, 5.5, 5.5, 13);
  return L;
}

export function barn(W, x, z, ry) {
  const L = local(W, x, z, ry);
  L.box(0, 0, 0, 12, 6, 10, '#d9483b');
  L.prism(0, 6, 0, 12.8, 4, 10.8, '#5a4a4a');
  L.box(0, 0, 5.05, 4.4, 4.6, 0.12, '#ffffff');
  L.box(0, 0, 5.1, 4.0, 4.2, 0.12, '#b8382d');
  L.add(GEO.box, 0, 2.2, 5.18, 5.6, 0.25, 0.06, '#ffffff', 0, 0, 0.75);
  L.add(GEO.box, 0, 2.2, 5.18, 5.6, 0.25, 0.06, '#ffffff', 0, 0, -0.75);
  L.box(0, 7.0, 5.1, 1.6, 1.6, 0.12, '#ffffff');
  L.collide(0, 0, 12.4, 10.4, 10);
  return L;
}

export { textTexture };
