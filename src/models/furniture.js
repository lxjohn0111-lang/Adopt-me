// Furniture models. Origin = footprint center on the floor, front = +Z.
import * as THREE from 'three';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPH = new THREE.SphereGeometry(1, 16, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const CONE = new THREE.ConeGeometry(1, 1, 12);
const TOR = new THREE.TorusGeometry(1, 0.2, 8, 20);
const mats = new Map();
const M = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...(o || {}) })); return mats.get(k); };
const GL = (c) => M(c, { emissive: c, emissiveIntensity: 0.8 });

function mk(g, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m); return m;
}
const b = (g, x, y, z, w, h, d, c, ry = 0) => mk(g, BOX, typeof c === 'string' ? M(c) : c, x, y + h / 2, z, w, h, d, 0, ry, 0);
const s = (g, x, y, z, r, c, sy = 1) => mk(g, SPH, typeof c === 'string' ? M(c) : c, x, y, z, r, r * sy, r);
const cy = (g, x, y, z, r, h, c) => mk(g, CYL, typeof c === 'string' ? M(c) : c, x, y + h / 2, z, r, h, r);

const WOOD = '#c98f5c', DWOOD = '#8a5a3a';

const BUILDERS = {
  bed(g) {
    b(g, 0, 0, 0, 1.9, 0.5, 2.8, WOOD);
    b(g, 0, 0.5, 0.1, 1.8, 0.3, 2.5, '#ffffff');
    b(g, 0, 0.62, 0.45, 1.85, 0.22, 1.8, '#5fa8ff');
    s(g, 0, 0.9, -0.9, 0.45, '#ffffff', 0.4);
    b(g, 0, 0, -1.35, 1.9, 1.4, 0.15, DWOOD);
    s(g, 0, 1.4, -1.35, 0.3, '#ffd23f', 0.6);
  },
  petbed(g) {
    mk(g, TOR, M('#ff8fb8'), 0, 0.2, 0, 0.42, 0.42, 0.8, Math.PI / 2);
    cy(g, 0, 0, 0, 0.38, 0.18, '#ffd6e6');
  },
  canopy(g) {
    b(g, 0, 0, 0, 2.6, 0.55, 2.8, '#f2d5ff');
    b(g, 0, 0.55, 0.1, 2.5, 0.35, 2.5, '#ffffff');
    b(g, 0, 0.72, 0.5, 2.55, 0.22, 1.7, '#c88bff');
    s(g, -0.6, 1.0, -0.9, 0.42, '#ffe0f0', 0.4); s(g, 0.6, 1.0, -0.9, 0.42, '#ffe0f0', 0.4);
    for (const x of [-1.25, 1.25]) for (const z of [-1.35, 1.35]) cy(g, x, 0, z, 0.08, 3, '#ffd23f');
    b(g, 0, 3, 0, 2.7, 0.15, 2.9, '#c88bff');
    for (const x of [-1.25, 1.25]) b(g, x, 1.2, 0, 0.05, 1.8, 2.7, M('#ffd6f6', { transparent: true, opacity: 0.55 }));
    mk(g, CONE, M('#ffd23f'), 0, 3.3, 0, 0.3, 0.45, 0.3);
  },
  bath(g) {
    b(g, 0, 0, 0, 1.9, 0.75, 0.95, '#ffffff');
    b(g, 0, 0.6, 0, 1.6, 0.16, 0.7, M('#7fd8ff', { transparent: true, opacity: 0.85 }));
    for (let i = 0; i < 5; i++) s(g, -0.6 + i * 0.3, 0.78, (i % 2 - 0.5) * 0.25, 0.14, '#ffffff');
    cy(g, 0.85, 0.75, 0, 0.05, 0.45, '#c0c8d8');
    for (const x of [-0.8, 0.8]) for (const z of [-0.35, 0.35]) s(g, x, 0.05, z, 0.1, '#ffd23f');
    s(g, -0.5, 0.82, 0.1, 0.1, '#ffd23f');
  },
  shower(g) {
    b(g, 0, 0, 0, 0.95, 0.15, 0.95, '#e8eef2');
    cy(g, -0.35, 0, -0.35, 0.05, 2.6, '#c0c8d8');
    cy(g, -0.1, 2.5, -0.1, 0.25, 0.08, '#c0c8d8');
    b(g, 0, 0.15, 0.46, 0.95, 2.2, 0.04, M('#bfe8ff', { transparent: true, opacity: 0.4 }));
    b(g, 0.46, 0.15, 0, 0.04, 2.2, 0.95, M('#bfe8ff', { transparent: true, opacity: 0.4 }));
  },
  foodbowl(g) {
    cy(g, 0, 0, 0, 0.36, 0.22, '#ff6b5a');
    cy(g, 0, 0.18, 0, 0.3, 0.06, '#c98f5c');
    for (let i = 0; i < 6; i++) s(g, Math.cos(i) * 0.15, 0.25, Math.sin(i) * 0.15, 0.07, '#a8642e');
  },
  waterbowl(g) {
    cy(g, 0, 0, 0, 0.36, 0.22, '#3aa7ff');
    cy(g, 0, 0.18, 0, 0.3, 0.05, M('#9fe6ff', { transparent: true, opacity: 0.85 }));
  },
  fridge(g) {
    b(g, 0, 0, 0, 0.95, 2.3, 0.9, '#e8f4ff');
    b(g, 0, 1.4, 0.46, 0.9, 0.02, 0.02, '#a8b8c8');
    b(g, 0.36, 1.6, 0.47, 0.06, 0.5, 0.06, '#a8b8c8');
    b(g, 0.36, 0.7, 0.47, 0.06, 0.4, 0.06, '#a8b8c8');
    for (const [x, y, c] of [[-0.2, 1.9, '#ff6fae'], [0.05, 1.75, '#ffd23f'], [-0.15, 0.9, '#3fd17a']]) b(g, x, y, 0.47, 0.15, 0.15, 0.03, c);
  },
  toybox(g) {
    b(g, 0, 0, 0, 0.95, 0.7, 0.8, '#3aa7ff');
    b(g, 0, 0.7, 0, 1.0, 0.12, 0.85, '#ffd23f');
    s(g, -0.2, 0.95, 0, 0.2, '#ff5a5a'); s(g, 0.2, 0.92, 0.1, 0.15, '#3fd17a');
    b(g, 0, 0.25, 0.41, 0.4, 0.25, 0.02, '#ffffff');
  },
  ballpit(g) {
    cy(g, 0, 0, 0, 0.95, 0.55, '#ff6fae');
    const cols = ['#ff5a5a', '#ffd23f', '#3aa7ff', '#3fd17a', '#b46bff'];
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = Math.random() * 0.75; s(g, Math.cos(a) * r, 0.55 + Math.random() * 0.1, Math.sin(a) * r, 0.14, cols[i % 5]); }
  },
  sofa(g) {
    b(g, 0, 0, 0.05, 2.8, 0.55, 0.9, '#ff8a5a');
    b(g, 0, 0.55, -0.35, 2.8, 0.75, 0.25, '#ff8a5a');
    for (const x of [-1.3, 1.3]) b(g, x, 0.4, 0.05, 0.25, 0.45, 0.9, '#e86e46');
    for (const x of [-0.65, 0.65]) b(g, x, 0.55, 0.08, 1.2, 0.15, 0.75, '#ffa07a');
    s(g, -0.9, 0.9, -0.1, 0.22, '#ffd23f', 0.8); s(g, 0.95, 0.9, -0.1, 0.22, '#3aa7ff', 0.8);
  },
  armchair(g) {
    b(g, 0, 0, 0.05, 0.9, 0.5, 0.85, '#3fae6a');
    b(g, 0, 0.5, -0.32, 0.9, 0.7, 0.22, '#3fae6a');
    for (const x of [-0.4, 0.4]) b(g, x, 0.4, 0.05, 0.16, 0.4, 0.85, '#2f8f55');
  },
  table(g) {
    cy(g, 0, 0.82, 0, 0.9, 0.1, WOOD);
    cy(g, 0, 0, 0, 0.1, 0.85, DWOOD);
    cy(g, 0, 0, 0, 0.4, 0.06, DWOOD);
    s(g, 0.2, 0.98, 0.1, 0.12, '#ff5a5a');
    cy(g, -0.25, 0.92, -0.1, 0.12, 0.2, '#ffffff');
  },
  chair(g) {
    b(g, 0, 0.45, 0, 0.6, 0.08, 0.6, WOOD);
    for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) b(g, x, 0, z, 0.07, 0.45, 0.07, DWOOD);
    b(g, 0, 0.5, -0.27, 0.6, 0.7, 0.07, WOOD);
  },
  lamp(g) {
    cy(g, 0, 0, 0, 0.22, 0.06, '#3d4458');
    cy(g, 0, 0, 0, 0.04, 1.6, '#3d4458');
    mk(g, new THREE.CylinderGeometry(0.2, 0.35, 0.45, 16), GL('#ffe8a0'), 0, 1.75, 0, 1, 1, 1);
  },
  plant(g) {
    mk(g, new THREE.CylinderGeometry(0.28, 0.2, 0.45, 12), M('#e07a4e'), 0, 0.22, 0, 1, 1, 1);
    s(g, 0, 0.65, 0, 0.35, '#4fb446'); s(g, 0.15, 0.85, 0.05, 0.22, '#5cc24a'); s(g, -0.12, 0.8, -0.08, 0.2, '#46a83e');
  },
  bigplant(g) {
    mk(g, new THREE.CylinderGeometry(0.3, 0.22, 0.5, 12), M('#ffffff'), 0, 0.25, 0, 1, 1, 1);
    cy(g, 0, 0.5, 0, 0.05, 1.3, '#8a5a3a');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; mk(g, SPH, M('#3fbf5a'), Math.cos(a) * 0.4, 1.75, Math.sin(a) * 0.4, 0.55, 0.06, 0.18, 0, -a, -0.4); }
  },
  rug(g) {
    cy(g, 0, 0, 0, 1.4, 0.04, '#ff9f7a');
    cy(g, 0, 0.005, 0, 1.0, 0.04, '#ffd2a8');
    cy(g, 0, 0.01, 0, 0.55, 0.04, '#ff9f7a');
  },
  bookshelf(g) {
    b(g, 0, 0, 0, 1.9, 2.2, 0.5, DWOOD);
    const cols = ['#ff5a5a', '#3aa7ff', '#ffd23f', '#3fd17a', '#b46bff', '#ff8a3d'];
    for (let r = 0; r < 3; r++) {
      b(g, 0, 0.15 + r * 0.7, 0.05, 1.75, 0.05, 0.45, WOOD);
      for (let i = 0; i < 8; i++) b(g, -0.75 + i * 0.2, 0.2 + r * 0.7, 0.08, 0.14, 0.42 + (i % 3) * 0.06, 0.32, cols[(i + r) % 6]);
    }
  },
  tv(g) {
    b(g, 0, 0, 0, 1.9, 0.6, 0.55, DWOOD);
    b(g, 0, 0.6, 0, 0.2, 0.2, 0.15, '#2b2b38');
    b(g, 0, 0.8, 0, 1.8, 1.05, 0.1, '#2b2b38');
    b(g, 0, 0.85, 0.06, 1.65, 0.92, 0.02, GL('#6fd0ff'));
  },
  piano(g) {
    b(g, 0, 0, -0.1, 1.9, 1.3, 0.7, '#2b2535');
    b(g, 0, 0.7, 0.35, 1.8, 0.1, 0.4, '#ffffff');
    for (let i = 0; i < 12; i++) b(g, -0.8 + i * 0.145, 0.8, 0.3, 0.06, 0.05, 0.22, '#2b2535');
    b(g, 0, 0, 0.75, 0.8, 0.45, 0.35, '#2b2535');
  },
  fishtank(g) {
    b(g, 0, 0, 0, 1.9, 0.6, 0.8, DWOOD);
    b(g, 0, 0.6, 0, 1.8, 0.9, 0.7, M('#7fd8ff', { transparent: true, opacity: 0.55 }));
    b(g, 0, 0.6, 0, 1.75, 0.12, 0.65, '#f5dfa0');
    for (const [x, y, c] of [[-0.4, 1.05, '#ff8a3d'], [0.3, 1.2, '#ffd23f'], [0.0, 0.95, '#ff6fae']]) { s(g, x, y, 0, 0.1, c, 0.7); mk(g, CONE, M(c), x - 0.14, y, 0, 0.06, 0.1, 0.06, 0, 0, Math.PI / 2); }
    for (const x of [-0.7, 0.65]) mk(g, CONE, M('#3fbf5a'), x, 0.95, 0, 0.08, 0.6, 0.08);
  },
  fireplace(g) {
    b(g, 0, 0, -0.1, 1.9, 1.5, 0.6, '#c8b8a8');
    b(g, 0, 1.5, -0.05, 2.1, 0.15, 0.75, '#8a7a6a');
    b(g, 0, 0.1, 0.15, 1.1, 0.9, 0.2, '#3a2a22');
    mk(g, CONE, GL('#ff8a2e'), -0.2, 0.42, 0.2, 0.18, 0.55, 0.18);
    mk(g, CONE, GL('#ffd23f'), 0.15, 0.38, 0.22, 0.14, 0.42, 0.14);
  },
  beanbag(g) { s(g, 0, 0.35, 0, 0.5, '#ffd23f', 0.75); s(g, 0, 0.55, -0.2, 0.35, '#ffe066', 0.7); },
  arcade(g) {
    b(g, 0, 0, 0, 0.85, 1.9, 0.75, '#6b4cff');
    b(g, 0, 1.1, 0.33, 0.7, 0.55, 0.1, GL('#3affd8'));
    b(g, 0, 0.85, 0.42, 0.75, 0.12, 0.3, '#2b2535');
    s(g, -0.15, 0.97, 0.45, 0.05, '#ff5a5a'); s(g, 0.15, 0.97, 0.45, 0.05, '#ffd23f');
    b(g, 0, 1.75, 0.3, 0.8, 0.2, 0.15, GL('#ff6fd8'));
  },
  cattree(g) {
    b(g, 0, 0, 0, 0.9, 0.1, 0.9, '#c8b8a8');
    cy(g, 0, 0, 0, 0.12, 1.8, '#d9c4a0');
    b(g, 0, 0.8, 0, 0.7, 0.12, 0.7, '#c8b8a8');
    cy(g, 0, 1.8, 0, 0.42, 0.18, '#c8b8a8');
    s(g, 0.3, 1.0, 0.3, 0.12, '#ff6fae');
  },
  dresser(g) {
    b(g, 0, 0, 0, 1.8, 1.1, 0.6, '#f2e1c8');
    for (let i = 0; i < 3; i++) { b(g, 0, 0.12 + i * 0.32, 0.3, 1.65, 0.26, 0.02, '#ffffff'); s(g, 0, 0.25 + i * 0.32, 0.33, 0.04, '#ffd23f'); }
    s(g, -0.6, 1.25, 0, 0.15, '#ff8fd0');
  },
  desk(g) {
    b(g, 0, 0.72, 0, 1.8, 0.08, 0.8, WOOD);
    for (const x of [-0.82, 0.82]) b(g, x, 0, 0, 0.1, 0.72, 0.75, DWOOD);
    b(g, 0, 0.8, -0.2, 0.7, 0.45, 0.06, '#2b2b38');
    b(g, 0, 0.83, -0.16, 0.62, 0.38, 0.02, GL('#9fe6ff'));
    b(g, 0, 0.8, 0.15, 0.5, 0.03, 0.18, '#d8dde8');
  },
  xmastree(g) {
    cy(g, 0, 0, 0, 0.2, 0.5, DWOOD);
    for (let i = 0; i < 4; i++) mk(g, CONE, M('#2f9e5a'), 0, 0.9 + i * 0.6, 0, 0.95 - i * 0.2, 0.9, 0.95 - i * 0.2);
    const bc = ['#ff5a5a', '#ffd23f', '#5fd0ff', '#ff8fd0'];
    for (let i = 0; i < 14; i++) { const lv = Math.random() * 2.2, a = Math.random() * 6.28, r = 0.85 - lv * 0.3; s(g, Math.cos(a) * r, 0.7 + lv, Math.sin(a) * r, 0.07, GL(bc[i % 4])); }
    mk(g, new THREE.OctahedronGeometry(1, 0), GL('#ffe066'), 0, 3.15, 0, 0.22, 0.22, 0.08);
  },
  telescope(g) {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.28; mk(g, CYL, M('#3d4458'), Math.cos(a) * 0.25, 0.5, Math.sin(a) * 0.25, 0.04, 1.1, 0.04, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); }
    mk(g, CYL, M('#3a7bff'), 0, 1.2, 0.1, 0.14, 1.0, 0.14, -1.0, 0, 0);
    mk(g, CYL, M('#ffd23f'), 0, 1.45, 0.5, 0.17, 0.12, 0.17, -1.0, 0, 0);
  },
  plushie(g) {
    s(g, 0, 0.45, 0, 0.42, '#c98a4b'); s(g, 0, 1.0, 0, 0.32, '#c98a4b');
    s(g, -0.22, 1.25, 0, 0.11, '#c98a4b'); s(g, 0.22, 1.25, 0, 0.11, '#c98a4b');
    s(g, 0, 0.93, 0.26, 0.12, '#f2d5b0', 0.8);
    s(g, -0.1, 1.05, 0.28, 0.04, '#1b1726'); s(g, 0.1, 1.05, 0.28, 0.04, '#1b1726');
    s(g, 0, 0.98, 0.37, 0.035, '#1b1726');
  },
  starlamp(g) {
    cy(g, 0, 0, 0, 0.25, 0.08, '#3d4458'); cy(g, 0, 0, 0, 0.03, 0.9, '#3d4458');
    mk(g, new THREE.OctahedronGeometry(1, 0), GL('#ffe66b'), 0, 1.15, 0, 0.32, 0.32, 0.12);
  },
  trophy(g) {
    b(g, 0, 0, 0, 0.5, 0.25, 0.5, '#5a3a24');
    cy(g, 0, 0.25, 0, 0.06, 0.3, M('#ffcf3a', { metalness: 0.6, roughness: 0.25 }));
    mk(g, new THREE.CylinderGeometry(0.3, 0.12, 0.45, 16), M('#ffcf3a', { metalness: 0.6, roughness: 0.25 }), 0, 0.78, 0, 1, 1, 1);
    for (const x of [-0.3, 0.3]) mk(g, TOR, M('#ffcf3a', { metalness: 0.6, roughness: 0.25 }), x, 0.8, 0, 0.12, 0.12, 0.12, 0, 0, 0);
  },
};

export function buildFurniture(id) {
  const g = new THREE.Group();
  const f = BUILDERS[id];
  if (f) f(g);
  g.userData.furn = id;
  return g;
}
