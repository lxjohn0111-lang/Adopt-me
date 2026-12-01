// Reusable static props baked into the world batches.
// W = { main, flat, glow, box(minX,maxX,minZ,maxZ,top), circle(x,z,r,top), h(x,z), lights:[] }
import { GEO } from '../gfx/builder.js';

const LEAF = ['#5cc24a', '#4fb446', '#6fd35a', '#46a83e'];
const R = Math.random;

export function treeRound(W, x, z, s = 1, palette = LEAF) {
  const y = W.h(x, z);
  W.main.cyl(x, y - 0.2, z, 0.32 * s, 3.2 * s, '#8a5a3a');
  const c = palette[Math.floor(R() * palette.length)];
  W.flat.add(GEO.ico1, x, y + 4.0 * s, z, 2.1 * s, 1.9 * s, 2.1 * s, c, 0, R() * 3, 0, { ao: 0.35 });
  W.flat.add(GEO.ico1, x + 1.1 * s, y + 3.3 * s, z + 0.4 * s, 1.3 * s, 1.2 * s, 1.3 * s, c, 0, R() * 3, 0, { ao: 0.35 });
  W.flat.add(GEO.ico1, x - 0.9 * s, y + 3.5 * s, z - 0.5 * s, 1.4 * s, 1.3 * s, 1.4 * s, c, 0, R() * 3, 0, { ao: 0.35 });
  W.circle(x, z, 0.5 * s, y + 6 * s);
  W.canopy && W.canopy(x, y + 3.9 * s, z, 2.3 * s);
}

export function treePine(W, x, z, s = 1, snow = false) {
  const y = W.h(x, z);
  W.main.cyl(x, y - 0.2, z, 0.3 * s, 2 * s, '#7a4e32');
  const greens = ['#2f9e5a', '#38a964', '#2a8f52'];
  const g = greens[Math.floor(R() * greens.length)];
  for (let i = 0; i < 3; i++) {
    const r = (2.2 - i * 0.55) * s, hh = (2.4 - i * 0.3) * s, yy = y + (1.4 + i * 1.5) * s;
    W.flat.add(GEO.coneLo, x, yy + hh / 2, z, r, hh, r, g, 0, R() * 3, 0, { ao: 0.4 });
    if (snow) W.flat.add(GEO.coneLo, x, yy + hh * 0.78, z, r * 0.45, hh * 0.45, r * 0.45, '#ffffff', 0, R() * 3, 0, { ao: 0 });
  }
  W.circle(x, z, 0.5 * s, y + 6 * s);
  W.canopy && W.canopy(x, y + 3.2 * s, z, 2.0 * s);
}

export function treePalm(W, x, z, s = 1) {
  const y = W.h(x, z);
  let px = x, pz = z, py = y;
  const lean = R() * Math.PI * 2, lx = Math.cos(lean) * 0.18 * s, lz = Math.sin(lean) * 0.18 * s;
  for (let i = 0; i < 6; i++) {
    W.main.add(GEO.cylLo, px, py + 0.55 * s, pz, 0.28 * s * (1 - i * 0.06), 1.1 * s, 0.28 * s * (1 - i * 0.06), i % 2 ? '#b8875a' : '#a87a4e', 0, 0, 0);
    px += lx * (1 + i * 0.3); pz += lz * (1 + i * 0.3); py += 1.0 * s;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    W.flat.add(GEO.sphereLo, px + Math.cos(a) * 1.6 * s, py - 0.3 * s, pz + Math.sin(a) * 1.6 * s, 2.0 * s, 0.18 * s, 0.55 * s, i % 2 ? '#3fbf5a' : '#52cf62', 0, -a, -0.35, { ao: 0.2 });
  }
  W.main.sphere(px, py - 0.2 * s, pz, 0.35 * s, '#7a5a3a');
  W.circle(x, z, 0.45 * s, y + 6 * s);
}

export function treeBlossom(W, x, z, s = 1) {
  treeRound(W, x, z, s, ['#ffb3d1', '#ffc4dd', '#ff9fc4']);
}

export function bush(W, x, z, s = 1, color) {
  const y = W.h(x, z);
  const c = color || LEAF[Math.floor(R() * LEAF.length)];
  W.flat.add(GEO.ico1, x, y + 0.5 * s, z, 1.0 * s, 0.8 * s, 1.0 * s, c, 0, R() * 3, 0, { ao: 0.4 });
  W.flat.add(GEO.ico1, x + 0.7 * s, y + 0.35 * s, z + 0.2 * s, 0.7 * s, 0.6 * s, 0.7 * s, c, 0, R() * 3, 0, { ao: 0.4 });
  if (R() < 0.4) {
    const fc = ['#ff6fae', '#ffffff', '#ffd23f', '#ff5a5a'][Math.floor(R() * 4)];
    for (let i = 0; i < 4; i++) W.main.sphere(x + (R() - 0.5) * 1.4 * s, y + (0.7 + R() * 0.4) * s, z + (R() - 0.5) * 1.4 * s, 0.12 * s, fc, 1, { ao: 0 }, true);
  }
}

export function flowers(W, x, z, n = 6, spread = 1.5) {
  const cols = ['#ff6fae', '#ffd23f', '#ffffff', '#b88bff', '#ff8a3d', '#5fc9ff'];
  for (let i = 0; i < n; i++) {
    const fx = x + (R() - 0.5) * spread * 2, fz = z + (R() - 0.5) * spread * 2;
    const y = W.h(fx, fz);
    W.main.add(GEO.cylLo, fx, y + 0.22, fz, 0.035, 0.44, 0.035, '#3f9e3a', 0, 0, 0, { ao: 0 });
    const c = cols[Math.floor(R() * cols.length)];
    W.main.add(GEO.sphereLo, fx, y + 0.48, fz, 0.16, 0.1, 0.16, c, 0, 0, 0, { ao: 0 });
    W.main.add(GEO.sphereLo, fx, y + 0.52, fz, 0.06, 0.06, 0.06, '#ffe66b', 0, 0, 0, { ao: 0 });
  }
}

export function grassTufts(W, x, z, n = 5, spread = 2) {
  for (let i = 0; i < n; i++) {
    const fx = x + (R() - 0.5) * spread * 2, fz = z + (R() - 0.5) * spread * 2;
    const y = W.h(fx, fz);
    const c = ['#5fc24a', '#6fd35a', '#4fb446'][i % 3];
    W.flat.add(GEO.cone4, fx, y + 0.25, fz, 0.12, 0.6, 0.12, c, (R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5, { ao: 0.5 });
  }
}

export function rock(W, x, z, s = 1, color = '#a7a9b8') {
  const y = W.h(x, z);
  W.flat.add(GEO.dodeca, x, y + 0.3 * s, z, 1.0 * s, 0.7 * s, 0.9 * s, color, R(), R() * 3, R(), { ao: 0.3 });
  W.circle(x, z, 0.8 * s, y + 0.9 * s);
}

export function lamp(W, x, z, color = '#ffd98a') {
  const y = W.h(x, z);
  W.main.cyl(x, y, z, 0.12, 4.2, '#3d4458');
  W.main.cyl(x, y, z, 0.25, 0.4, '#3d4458');
  W.main.box(x, y + 4.35, z, 0.7, 0.12, 0.7, '#3d4458');
  W.glow.box(x, y + 4.0, z, 0.5, 0.6, 0.5, color);
  W.main.add(GEO.cone4, x, y + 4.6, z, 0.55, 0.4, 0.55, '#3d4458', 0, Math.PI / 4, 0);
  W.lights.push({ x, y: y + 4.0, z, color, size: 7 });
  W.circle(x, z, 0.3, y + 4.5);
}

export function bench(W, x, z, ry = 0) {
  const y = W.h(x, z);
  const c = Math.cos(ry), s = Math.sin(ry);
  const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  W.main.boxB(...[P(0, 0)[0], y + 0.5, P(0, 0)[1]], 2.2, 0.12, 0.7, '#c98a4b', ry);
  const back = P(0, -0.32);
  W.main.boxB(back[0], y + 0.75, back[1], 2.2, 0.55, 0.1, '#c98a4b', ry);
  for (const lx of [-0.9, 0.9]) {
    const p = P(lx, 0);
    W.main.boxB(p[0], y, p[1], 0.12, 0.5, 0.6, '#4a4f63', ry);
  }
  W.circle(x, z, 0.8, y + 0.62);
}

export function fenceLine(W, x1, z1, x2, z2, color = '#ffffff') {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(1, Math.round(len / 2));
  const ry = Math.atan2(x2 - x1, z2 - z1) + Math.PI / 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, y = W.h(x, z);
    W.main.boxB(x, y, z, 0.18, 1.1, 0.18, color);
    W.main.add(GEO.cone4, x, y + 1.2, z, 0.16, 0.2, 0.16, color, 0, Math.PI / 4, 0);
  }
  const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, my = W.h(mx, mz);
  W.main.box(mx, my + 0.75, mz, len, 0.1, 0.08, color, ry);
  W.main.box(mx, my + 0.4, mz, len, 0.1, 0.08, color, ry);
}

export function mushroom(W, x, z, s = 1) {
  const y = W.h(x, z);
  W.main.cyl(x, y, z, 0.12 * s, 0.4 * s, '#fff3e0');
  W.main.add(GEO.sphere, x, y + 0.42 * s, z, 0.32 * s, 0.2 * s, 0.32 * s, '#ff5a5a', 0, 0, 0, { ao: 0 });
  W.main.sphere(x + 0.12 * s, y + 0.56 * s, z, 0.05 * s, '#ffffff', 1, { ao: 0 }, true);
  W.main.sphere(x - 0.1 * s, y + 0.55 * s, z + 0.1 * s, 0.04 * s, '#ffffff', 1, { ao: 0 }, true);
}

export function crate(W, x, z, s = 1, ry = 0) {
  const y = W.h(x, z);
  W.main.boxB(x, y, z, 1.1 * s, 1.1 * s, 1.1 * s, '#c99a5c', ry);
  W.main.boxB(x, y + 1.1 * s, z, 1.16 * s, 0.08, 1.16 * s, '#a77a42', ry);
  W.box(x - 0.55 * s, x + 0.55 * s, z - 0.55 * s, z + 0.55 * s, y + 1.15 * s);
}

export function barrel(W, x, z) {
  const y = W.h(x, z);
  W.main.cylT(x, y, z, 0.45, 0.45, 1.2, '#a8743f', 10);
  W.main.cylT(x, y + 0.25, z, 0.47, 0.47, 0.08, '#5a5f70', 10);
  W.main.cylT(x, y + 0.85, z, 0.47, 0.47, 0.08, '#5a5f70', 10);
  W.circle(x, z, 0.5, y + 1.2);
}

export function umbrella(W, x, z, color) {
  const y = W.h(x, z);
  W.main.cyl(x, y, z, 0.06, 2.6, '#ffffff');
  const cols = [color, '#ffffff'];
  for (let i = 0; i < 8; i++) {
    W.main.add(GEO.cone, x, y + 2.75, z, 1.7, 0.7, 1.7, cols[i % 2], 0, 0, 0, { ao: 0 });
    break;
  }
  W.main.sphere(x, y + 3.12, z, 0.12, cols[0], 1, { ao: 0 }, true);
}

export function picnicTable(W, x, z, ry = 0) {
  const y = W.h(x, z);
  W.main.boxB(x, y + 0.8, z, 2.2, 0.12, 1.1, '#c98a4b', ry);
  W.main.boxB(x, y, z, 0.15, 0.8, 0.9, '#a8743f', ry);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const side of [-1, 1]) {
    W.main.boxB(x + s * side * 0.95, y + 0.45, z + c * side * 0.95, 2.2, 0.1, 0.35, '#c98a4b', ry);
  }
  W.circle(x, z, 1.2, y + 0.9);
}

export function flowerBed(W, x, z, w, d, ry = 0) {
  const y = W.h(x, z);
  W.main.boxB(x, y, z, w, 0.4, d, '#b8875a', ry);
  W.main.boxB(x, y + 0.35, z, w - 0.3, 0.12, d - 0.3, '#6b4a2e', ry);
  const n = Math.round(w * d * 1.2);
  const cols = ['#ff6fae', '#ffd23f', '#ffffff', '#b88bff', '#ff5a5a'];
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < n; i++) {
    const lx = (R() - 0.5) * (w - 0.6), lz = (R() - 0.5) * (d - 0.6);
    const fx = x + lx * c + lz * s, fz = z - lx * s + lz * c;
    W.flat.add(GEO.ico, fx, y + 0.6, fz, 0.28, 0.24, 0.28, '#4fb446', 0, R() * 3, 0, { ao: 0.3 });
    W.main.sphere(fx, y + 0.82, fz, 0.13, cols[i % cols.length], 1, { ao: 0 }, true);
  }
  W.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + 0.45);
}

export function trashcan(W, x, z) {
  const y = W.h(x, z);
  W.main.cylT(x, y, z, 0.38, 0.32, 1.0, '#3fae6a', 10);
  W.main.cylT(x, y + 1.0, z, 0.42, 0.42, 0.1, '#2f8f55', 10);
  W.circle(x, z, 0.4, y + 1.1);
}

export function mailbox(W, x, z, color = '#3a7bff') {
  const y = W.h(x, z);
  W.main.boxB(x, y, z, 0.12, 1.0, 0.12, '#8a5a3a');
  W.main.boxB(x, y + 1.0, z, 0.4, 0.4, 0.6, color);
  W.main.boxB(x + 0.22, y + 1.2, z - 0.1, 0.04, 0.3, 0.08, '#ff4a4a');
}

export function streetSign(W, x, z) {
  const y = W.h(x, z);
  W.main.cyl(x, y, z, 0.07, 2.6, '#8a93a8');
}

export function lightString(W, x1, y1, z1, x2, y2, z2, n = 10) {
  const cols = ['#ff6f6f', '#ffd23f', '#6fe0ff', '#9fff6f', '#ff8fd0'];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
    const y = y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * 0.8;
    W.glow.sphere(x, y, z, 0.13, cols[i % cols.length], 1, { ao: 0 }, true);
  }
}
