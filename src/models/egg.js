// Patterned eggs (lathe geometry + canvas textures per egg type).
import * as THREE from 'three';
import { EGGS } from '../data/pets.js';

const texCache = new Map();
let eggGeo = null;
function geo() {
  if (eggGeo) return eggGeo;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const p = (i / 24) * Math.PI;
    const y = -Math.cos(p) * 0.62;
    const r = Math.sin(p) * 0.46 * (1 + 0.12 * Math.cos(p));
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), y));
  }
  eggGeo = new THREE.LatheGeometry(pts, 28);
  eggGeo.translate(0, 0.62, 0);
  return eggGeo;
}

export function eggTexture(id) {
  if (texCache.has(id)) return texCache.get(id);
  const e = EGGS[id];
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, e.c1); g.addColorStop(1, e.c2);
  x.fillStyle = e.pattern === 'galaxy' ? '#1a1240' : e.c1;
  x.fillRect(0, 0, 256, 256);
  if (e.pattern !== 'galaxy') { x.globalAlpha = 0.35; x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.globalAlpha = 1; }
  const R = (a, b) => a + Math.random() * (b - a);
  switch (e.pattern) {
    case 'spots':
      x.fillStyle = e.c2;
      for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(R(0, 256), R(30, 230), R(10, 22), R(10, 22), 0, 0, 7); x.fill(); }
      break;
    case 'flowers':
      for (let i = 0; i < 14; i++) {
        const fx = R(0, 256), fy = R(30, 230);
        x.fillStyle = i % 2 ? e.c2 : '#ffffff';
        for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(fx + Math.cos(k * 1.256) * 8, fy + Math.sin(k * 1.256) * 8, 6, 0, 7); x.fill(); }
        x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(fx, fy, 5, 0, 7); x.fill();
      }
      break;
    case 'waves':
      x.strokeStyle = e.c2; x.lineWidth = 12;
      for (let row = 0; row < 6; row++) {
        x.beginPath();
        for (let i = 0; i <= 256; i += 4) x.lineTo(i, 40 + row * 36 + Math.sin(i / 16 + row) * 8);
        x.stroke();
      }
      x.strokeStyle = '#ffffff'; x.lineWidth = 4;
      for (let row = 0; row < 6; row++) { x.beginPath(); for (let i = 0; i <= 256; i += 4) x.lineTo(i, 52 + row * 36 + Math.sin(i / 16 + row) * 8); x.stroke(); }
      break;
    case 'stripes':
      x.fillStyle = e.c2;
      for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 36, 0); x.lineTo(i * 36 + 18, 0); x.lineTo(i * 36 - 12, 256); x.lineTo(i * 36 - 30, 256); x.fill(); }
      x.fillStyle = '#ffd23f';
      for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(R(0, 256), R(30, 230), 5, 0, 7); x.fill(); }
      break;
    case 'snow':
      x.fillStyle = e.c2;
      for (let i = 0; i < 12; i++) {
        const fx = R(0, 256), fy = R(30, 230);
        x.save(); x.translate(fx, fy); x.strokeStyle = e.c2; x.lineWidth = 3;
        for (let k = 0; k < 6; k++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 12); x.stroke(); }
        x.restore();
      }
      break;
    case 'stars':
    case 'galaxy': {
      if (e.pattern === 'galaxy') {
        for (let i = 0; i < 6; i++) {
          const gg = x.createRadialGradient(R(0, 256), R(0, 256), 0, R(0, 256), R(0, 256), 90);
          gg.addColorStop(0, ['#ff6fd8', '#7a5cff', '#3fd1ff'][i % 3] + 'aa'); gg.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = gg; x.fillRect(0, 0, 256, 256);
        }
      }
      x.fillStyle = e.pattern === 'galaxy' ? '#ffffff' : e.c2;
      for (let i = 0; i < (e.pattern === 'galaxy' ? 60 : 12); i++) {
        const fx = R(0, 256), fy = R(20, 236), s = e.pattern === 'galaxy' ? R(1, 3) : R(6, 11);
        x.beginPath();
        for (let k = 0; k < 10; k++) { const r = k % 2 ? s * 0.45 : s; const a = (k / 10) * Math.PI * 2 - Math.PI / 2; x.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r); }
        x.fill();
      }
      break;
    }
    default: break;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(id, t);
  return t;
}

export function buildEgg(id) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const m = new THREE.Mesh(geo(), new THREE.MeshStandardMaterial({ map: eggTexture(id), roughness: 0.35, metalness: 0.05 }));
  m.castShadow = true;
  body.add(m);
  root.userData.egg = true;
  root.userData.body = body;
  root.userData.mesh = m;
  root.userData.anim = { t: Math.random() * 5, phase: 0 };
  root.userData.baseScale = 0.75;
  body.scale.setScalar(0.75);
  return root;
}

export function animateEgg(model, dt, st) {
  const A = model.userData.anim, body = model.userData.body;
  A.t += dt;
  const spd = Math.min(st.speed || 0, 1.5);
  if (spd > 0.08) A.phase += dt * (8 + spd * 6);
  const hop = spd > 0.08 ? Math.abs(Math.sin(A.phase)) : 0;
  const wob = st.wobble || 0;
  body.position.y = hop * 0.35;
  body.rotation.z = Math.sin(A.t * (wob ? 22 : 2.5)) * (0.05 + wob * 0.25) + (spd > 0.08 ? Math.sin(A.phase) * 0.12 : 0);
  body.rotation.x = Math.cos(A.t * 2.1) * 0.03;
  const sq = 1 - hop * 0.08;
  const s = model.userData.baseScale;
  body.scale.set(s * (2 - sq), s * sq, s * (2 - sq));
}
