// Hat / accessory models, built for a head of radius 1 (scaled by the wearer).
import * as THREE from 'three';
import { HATS } from '../data/items.js';

const SPH = new THREE.SphereGeometry(1, 16, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 20);
const CONE = new THREE.ConeGeometry(1, 1, 16);
const TOR = new THREE.TorusGeometry(1, 0.18, 8, 28);
const mats = new Map();
const M = (c, o = {}) => {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o }));
  return mats.get(k);
};
function add(g, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  g.add(m);
  return m;
}

export function buildHat(id) {
  const g = new THREE.Group();
  const h = HATS[id];
  if (!h) return g;
  const c = h.color;
  switch (id) {
    case 'cap':
      add(g, SPH, M(c), 0, 0.55, 0, 0.95, 0.55, 0.95);
      add(g, CYL, M(c), 0, 0.58, 0.75, 0.7, 0.06, 0.6);
      add(g, SPH, M('#ffffff'), 0, 1.08, 0, 0.12, 0.08, 0.12);
      break;
    case 'beanie':
      add(g, SPH, M(c), 0, 0.5, 0, 1.0, 0.72, 1.0);
      add(g, TOR, M('#ffffff'), 0, 0.42, 0, 0.98, 0.98, 1.4, Math.PI / 2);
      add(g, SPH, M('#ffffff'), 0, 1.25, 0, 0.28, 0.28, 0.28);
      break;
    case 'flower':
      add(g, TOR, M('#5fcf5a'), 0, 0.72, 0, 0.82, 0.82, 0.8, Math.PI / 2);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        add(g, SPH, M(['#ff8fd0', '#ffd23f', '#ffffff', '#b88bff'][i % 4]), Math.cos(a) * 0.82, 0.78, Math.sin(a) * 0.82, 0.2, 0.14, 0.2);
      }
      break;
    case 'party':
      add(g, CONE, M(c), 0, 1.3, 0, 0.5, 1.2, 0.5, 0, 0, 0.12);
      add(g, SPH, M('#ff5fa8'), -0.14, 1.95, 0, 0.18, 0.18, 0.18);
      add(g, TOR, M('#3aa7ff'), 0, 0.85, 0, 0.45, 0.45, 0.5, Math.PI / 2);
      break;
    case 'bow':
      add(g, SPH, M(c), -0.35, 0.95, 0.15, 0.42, 0.28, 0.16, 0, 0, 0.4);
      add(g, SPH, M(c), 0.35, 0.95, 0.15, 0.42, 0.28, 0.16, 0, 0, -0.4);
      add(g, SPH, M('#ff2f7f'), 0, 0.95, 0.18, 0.16, 0.16, 0.16);
      break;
    case 'bunnyears':
      add(g, TOR, M('#ffffff'), 0, 0.78, 0, 0.85, 0.85, 0.6, Math.PI / 2 + 0.2);
      for (const sx of [-1, 1]) {
        add(g, SPH, M('#ffffff'), sx * 0.38, 1.55, 0, 0.2, 0.7, 0.12, 0, 0, -sx * 0.15);
        add(g, SPH, M('#ffb6cb'), sx * 0.38, 1.55, 0.06, 0.12, 0.55, 0.08, 0, 0, -sx * 0.15);
      }
      break;
    case 'chef':
      add(g, CYL, M('#ffffff'), 0, 0.9, 0, 0.75, 0.6, 0.75);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(g, SPH, M('#ffffff'), Math.cos(a) * 0.45, 1.4, Math.sin(a) * 0.45, 0.48, 0.42, 0.48); }
      add(g, SPH, M('#ffffff'), 0, 1.55, 0, 0.5, 0.42, 0.5);
      break;
    case 'tophat':
      add(g, CYL, M(c), 0, 0.7, 0, 1.25, 0.08, 1.25);
      add(g, CYL, M(c), 0, 1.3, 0, 0.72, 1.15, 0.72);
      add(g, CYL, M('#ff4a6a'), 0, 0.92, 0, 0.74, 0.22, 0.74);
      break;
    case 'cowboy':
      add(g, CYL, M(c), 0, 0.68, 0, 1.6, 0.08, 1.6);
      add(g, SPH, M(c), 0, 0.85, 0, 0.8, 0.6, 0.8);
      add(g, CYL, M('#7a4e32'), 0, 0.82, 0, 0.82, 0.14, 0.82);
      break;
    case 'pirate': {
      const s = new THREE.Shape(); s.moveTo(-1.3, 0); s.quadraticCurveTo(0, 1.6, 1.3, 0); s.quadraticCurveTo(0, 0.3, -1.3, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false });
      add(g, geo, M(c), 0, 0.6, -0.25, 1, 1, 1);
      add(g, SPH, M('#ffffff'), 0, 1.15, 0.27, 0.16, 0.16, 0.05);
      break;
    }
    case 'wizard':
      add(g, CYL, M(c), 0, 0.68, 0, 1.4, 0.06, 1.4);
      add(g, CONE, M(c), 0, 1.5, -0.1, 0.8, 1.7, 0.8, -0.18, 0, 0);
      for (let i = 0; i < 4; i++) add(g, SPH, M('#ffe66b', { emissive: '#ffe66b', emissiveIntensity: 0.6 }), Math.cos(i * 1.6) * 0.5, 1.1 + i * 0.25, Math.sin(i * 1.6) * 0.45, 0.08, 0.08, 0.08);
      break;
    case 'santa':
      add(g, CONE, M(c), 0, 1.3, -0.15, 0.85, 1.4, 0.85, -0.35, 0, 0);
      add(g, TOR, M('#ffffff'), 0, 0.7, 0, 0.88, 0.88, 1.5, Math.PI / 2);
      add(g, SPH, M('#ffffff'), 0, 1.75, -0.65, 0.25, 0.25, 0.25);
      break;
    case 'headphones':
      add(g, TOR, M('#2b2535'), 0, 0.15, 0, 1.08, 1.08, 0.7, 0, 0, 0);
      for (const sx of [-1, 1]) add(g, CYL, M(c), sx * 1.02, 0.0, 0, 0.42, 0.25, 0.42, 0, 0, Math.PI / 2);
      break;
    case 'crown':
      add(g, CYL, M(c, { metalness: 0.5, roughness: 0.3 }), 0, 0.92, 0, 0.75, 0.4, 0.75);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(g, CONE, M(c, { metalness: 0.5, roughness: 0.3 }), Math.cos(a) * 0.7, 1.3, Math.sin(a) * 0.7, 0.16, 0.42, 0.16);
        add(g, SPH, M(['#ff4a6a', '#3aa7ff', '#3fd17a'][i % 3]), Math.cos(a) * 0.76, 0.95, Math.sin(a) * 0.76, 0.1, 0.1, 0.1);
      }
      break;
    case 'halo':
      add(g, TOR, new THREE.MeshBasicMaterial({ color: '#fff3a0' }), 0, 1.45, 0, 0.62, 0.62, 0.62, Math.PI / 2);
      break;
    case 'sprout':
      add(g, CYL, M('#3d8f3a'), 0, 1.1, 0, 0.05, 0.5, 0.05);
      for (const sx of [-1, 1]) add(g, SPH, M(c), sx * 0.28, 1.35, 0, 0.32, 0.08, 0.17, 0, 0, sx * 0.4);
      break;
    default: break;
  }
  return g;
}
