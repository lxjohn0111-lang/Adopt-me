// Procedural cute pets. Every species is assembled from a few templates
// (quad / bird / blob) plus feature flags, then animated by animatePet().
import * as THREE from 'three';
import { SPECIES, AGE_SCALE, AGE_HEAD } from '../data/pets.js';
import { buildHat } from './hats.js';
import { glowTexture } from '../gfx/builder.js';

const SPH = new THREE.SphereGeometry(1, 18, 14);
const SPH_LO = new THREE.SphereGeometry(1, 10, 8);
const CONE = new THREE.ConeGeometry(1, 1, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const TOR = new THREE.TorusGeometry(1, 0.16, 8, 24);
const OCTA = new THREE.OctahedronGeometry(1, 0);
const batWingGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(1.0, 0.35); s.quadraticCurveTo(0.85, 0.05, 0.95, -0.25);
  s.quadraticCurveTo(0.7, -0.12, 0.62, -0.42); s.quadraticCurveTo(0.45, -0.2, 0.3, -0.45); s.quadraticCurveTo(0.2, -0.15, 0, -0.1);
  return new THREE.ShapeGeometry(s);
})();

const matCache = new Map();
export function petMat(color, rough = 0.6) {
  const k = color + rough;
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }); matCache.set(k, m); }
  return m;
}
const EYE = new THREE.MeshStandardMaterial({ color: '#1b1726', roughness: 0.15, metalness: 0.1 });
const WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const BLUSH = new THREE.MeshStandardMaterial({ color: '#ff9fb8', roughness: 0.8, transparent: true, opacity: 0.75 });

function mesh(parent, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}
function pivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function addEyes(P, face, x, y, z, size = 1, sp) {
  const em = sp.eyes ? new THREE.MeshStandardMaterial({ color: sp.eyes, emissive: sp.eyes, emissiveIntensity: 0.6, roughness: 0.2 }) : EYE;
  for (const sx of [-1, 1]) {
    const eg = pivot(face, sx * x, y, z);
    mesh(eg, SPH, em, 0, 0, 0, 0.075 * size, 0.092 * size, 0.05 * size, 0, 0, 0, false);
    mesh(eg, SPH_LO, WHITE, 0.022 * size * sx * -1 + 0.02 * size, 0.036 * size, 0.04 * size, 0.026 * size, 0.026 * size, 0.02 * size, 0, 0, 0, false);
    mesh(eg, SPH_LO, WHITE, -0.025 * size, -0.03 * size, 0.042 * size, 0.012 * size, 0.012 * size, 0.01 * size, 0, 0, 0, false);
    P.eyes.push(eg);
  }
}
function addBlush(face, x, y, z, s = 1) {
  for (const sx of [-1, 1]) mesh(face, SPH_LO, BLUSH, sx * x, y, z, 0.065 * s, 0.04 * s, 0.025 * s, 0, sx * 0.6, 0, false);
}

// ---------------------------------------------------------------- ears
function addEars(P, face, type, C, G, R) {
  const ear = (x, y, z, rz, build) => { const p = pivot(face, x, y, z); p.rotation.z = rz; build(p); P.ears.push(p); return p; };
  const inner = petMat('#ffb3c8');
  switch (type) {
    case 'pointy': case 'cat': case 'bigpointy': {
      const h = type === 'bigpointy' ? 0.34 : type === 'cat' ? 0.2 : 0.26;
      const w = type === 'bigpointy' ? 0.14 : 0.11;
      for (const sx of [-1, 1]) ear(sx * 0.19, 0.25, -0.02, -sx * 0.32, (p) => {
        mesh(p, CONE, G(C.b), 0, h / 2, 0, w, h, w * 0.6);
        mesh(p, CONE, G(C.l === '#ffffff' ? '#ffd0dc' : C.l), 0, h / 2 - 0.01, 0.03, w * 0.6, h * 0.75, w * 0.3);
      });
      break;
    }
    case 'floppy':
      for (const sx of [-1, 1]) ear(sx * 0.3, 0.12, -0.02, -sx * 0.45, (p) => { mesh(p, SPH, G(C.a), 0, -0.1, 0, 0.09, 0.2, 0.14, 0, 0, sx * 0.15); });
      break;
    case 'round': case 'fluffyround': case 'mouse': {
      const r = type === 'mouse' ? 0.15 : type === 'fluffyround' ? 0.15 : 0.1;
      for (const sx of [-1, 1]) ear(sx * (type === 'mouse' ? 0.24 : 0.23), 0.27, -0.03, -sx * 0.25, (p) => {
        mesh(p, SPH, G(C.b), 0, 0, 0, r, r, r * 0.55);
        mesh(p, SPH, G(type === 'fluffyround' ? '#ffffff' : (type === 'mouse' ? C.a : C.l)), 0, 0, 0.03, r * 0.6, r * 0.6, r * 0.35);
      });
      break;
    }
    case 'bunny':
      for (const sx of [-1, 1]) ear(sx * 0.11, 0.28, -0.04, -sx * 0.15, (p) => {
        mesh(p, SPH, G(C.b), 0, 0.2, 0, 0.075, 0.24, 0.05);
        mesh(p, SPH, G(C.a), 0, 0.2, 0.025, 0.045, 0.19, 0.03);
      });
      break;
    case 'small':
      for (const sx of [-1, 1]) ear(sx * 0.2, 0.25, 0, -sx * 0.6, (p) => { mesh(p, CONE, G(C.a), 0, 0.06, 0, 0.08, 0.13, 0.05); });
      break;
    case 'side':
      for (const sx of [-1, 1]) ear(sx * 0.34, 0.02, 0, 0, (p) => { mesh(p, SPH, G(C.a), 0, 0, 0, 0.09, 0.1, 0.05, 0, sx * 0.6, 0); });
      break;
    case 'tufts':
      for (const sx of [-1, 1]) ear(sx * 0.16, 0.26, 0, -sx * 0.4, (p) => { mesh(p, CONE, G(C.b), 0, 0.07, 0, 0.06, 0.16, 0.04); });
      break;
    case 'fins':
      for (const sx of [-1, 1]) ear(sx * 0.26, 0.16, -0.06, -sx * 0.9, (p) => { mesh(p, CONE, G(C.a), 0, 0.1, 0, 0.1, 0.24, 0.03); });
      break;
    default: break;
  }
}

// ---------------------------------------------------------------- tails
function addTail(P, body, type, C, G, x, y, z) {
  const t = pivot(body, x, y, z);
  P.tail.push(t);
  switch (type) {
    case 'wag': mesh(t, SPH, G(C.b), 0, 0.12, -0.06, 0.06, 0.16, 0.06, -0.5); break;
    case 'fluffy':
      mesh(t, SPH, G(C.b), 0, 0.1, -0.2, 0.15, 0.15, 0.26, 0.6);
      mesh(t, SPH, G(C.l), 0, 0.24, -0.38, 0.1, 0.1, 0.12, 0.6);
      break;
    case 'fluffylong':
      mesh(t, SPH, G(C.b), 0, 0.06, -0.28, 0.12, 0.12, 0.34, 0.25);
      mesh(t, SPH, G(C.a), 0, 0.12, -0.52, 0.08, 0.08, 0.1);
      break;
    case 'puff': mesh(t, SPH, G(C.l), 0, 0.02, -0.06, 0.11, 0.11, 0.11); break;
    case 'stub': mesh(t, SPH, G(C.b), 0, 0.02, -0.04, 0.06, 0.06, 0.08); break;
    case 'thin': case 'long': {
      let parent = t;
      const n = 5;
      for (let i = 0; i < n; i++) {
        const seg = pivot(parent, 0, i === 0 ? 0 : 0.0, i === 0 ? 0 : -0.1);
        seg.rotation.x = -0.25;
        mesh(seg, SPH_LO, G(type === 'thin' && i === n - 1 && C.a ? C.a : C.b), 0, 0, -0.05, type === 'thin' ? 0.03 : 0.045, type === 'thin' ? 0.03 : 0.045, 0.07);
        if (i > 0) P.tail.push(seg);
        parent = seg;
      }
      break;
    }
    case 'thick': mesh(t, SPH, G(C.b), 0, -0.05, -0.22, 0.08, 0.06, 0.28, 0.25); break;
    case 'curly': mesh(t, TOR, G(C.a), 0, 0.05, -0.04, 0.07, 0.07, 0.07, 0, Math.PI / 2, 0); break;
    case 'curl': mesh(t, TOR, G(C.b), 0, 0.04, -0.12, 0.12, 0.12, 0.18, 0, Math.PI / 2, 0); break;
    case 'ringed':
      for (let i = 0; i < 4; i++) mesh(t, SPH, G(i % 2 ? C.a : C.b), 0, 0.05 + i * 0.07, -0.12 - i * 0.09, 0.13 - i * 0.012, 0.13 - i * 0.012, 0.09, 0.6);
      break;
    case 'tuft':
      mesh(t, CYL, G(C.b), 0, 0.05, -0.22, 0.03, 0.45, 0.03, 1.2);
      mesh(t, SPH, G(C.a), 0, 0.15, -0.44, 0.09, 0.11, 0.09);
      break;
    case 'mane':
      for (let i = 0; i < 4; i++) mesh(t, SPH, G(C.a), (i % 2 - 0.5) * 0.06, -0.02 - i * 0.07, -0.12 - i * 0.06, 0.1, 0.12, 0.12);
      break;
    case 'tri':
      for (const ry of [-0.5, 0, 0.5]) {
        const sub = pivot(t, 0, 0, 0); sub.rotation.y = ry;
        mesh(sub, SPH, G(C.b), 0, 0.14, -0.22, 0.12, 0.12, 0.26, 0.75);
        mesh(sub, SPH, G(C.a), 0, 0.3, -0.38, 0.08, 0.08, 0.1, 0.75);
      }
      break;
    case 'fin': mesh(t, SPH, G(C.a), 0, 0.02, -0.2, 0.02, 0.12, 0.28); break;
    case 'dragon': {
      let parent = t;
      for (let i = 0; i < 4; i++) {
        const seg = pivot(parent, 0, 0, i === 0 ? 0 : -0.12);
        seg.rotation.x = 0.12;
        mesh(seg, SPH_LO, G(C.b), 0, 0, -0.06, 0.08 - i * 0.012, 0.08 - i * 0.012, 0.1);
        if (i > 0) P.tail.push(seg);
        parent = seg;
      }
      mesh(parent, CONE, G(C.a), 0, 0, -0.16, 0.1, 0.16, 0.03, -Math.PI / 2);
      break;
    }
    case 'feather':
      for (const ry of [-0.4, 0, 0.4]) mesh(t, SPH, G(C.b), Math.sin(ry) * 0.06, 0.06, -0.1, 0.06, 0.03, 0.15, 0.5, ry);
      break;
    case 'fan':
      for (let i = 0; i < 9; i++) {
        const a = -1.2 + (i / 8) * 2.4;
        const f = pivot(t, 0, 0, 0); f.rotation.set(0, 0, a);
        mesh(f, SPH, G(i % 2 ? C.b : C.l), 0, 0.42, -0.05, 0.1, 0.42, 0.03, -0.2);
        mesh(f, SPH_LO, G(C.a), 0, 0.72, -0.08, 0.06, 0.06, 0.03);
      }
      break;
    case 'flame': case 'cometflame': {
      const fc = type === 'cometflame' ? ['#7fe0ff', '#ffffff'] : ['#ffb02e', '#ffef6b'];
      const fm = new THREE.MeshBasicMaterial({ color: fc[0] }), fm2 = new THREE.MeshBasicMaterial({ color: fc[1] });
      for (let i = 0; i < 3; i++) {
        const f = pivot(t, 0, 0, 0); f.rotation.set(-1.1 - i * 0.15, (i - 1) * 0.4, 0);
        mesh(f, CONE, i === 1 ? fm2 : fm, 0, 0.25, 0, 0.09, 0.5, 0.09, 0, 0, 0, false);
        P.flames.push(f);
      }
      break;
    }
    default: break;
  }
  return t;
}

// ---------------------------------------------------------------- extras
function addExtras(P, sp, body, face, C, G, tmpl) {
  const x = sp.x || [];
  const has = (k) => x.includes(k);
  const bodyY = tmpl === 'blob' ? 0.44 : 0.5;
  if (has('horn')) {
    const h = pivot(face, 0, 0.3, 0.12); h.rotation.x = 0.35;
    mesh(h, CONE, G(sp.egg === 'meadow' ? '#ffd86b' : C.a), 0, 0.13, 0, 0.06, 0.28, 0.06);
    mesh(h, TOR, G('#ffffff'), 0, 0.06, 0, 0.05, 0.05, 0.05, Math.PI / 2);
    P.extra.push(h);
  }
  if (has('horns')) for (const sx of [-1, 1]) mesh(face, CONE, G(sp.id === 'yeti' ? '#e8e0c8' : C.a), sx * 0.15, 0.3, -0.06, 0.05, 0.2, 0.05, -0.4, 0, -sx * 0.35);
  if (has('antlers')) for (const sx of [-1, 1]) {
    const a = pivot(face, sx * 0.14, 0.28, -0.04); a.rotation.z = -sx * 0.35;
    const am = G('#c9a06b');
    mesh(a, CYL, am, 0, 0.14, 0, 0.025, 0.28, 0.025);
    mesh(a, CYL, am, sx * 0.07, 0.2, 0, 0.02, 0.16, 0.02, 0, 0, -sx * 0.9);
    mesh(a, CYL, am, -sx * 0.03, 0.3, 0, 0.02, 0.12, 0.02, 0, 0, sx * 0.6);
  }
  if (has('mane')) for (let i = 0; i < 5; i++) mesh(body, SPH, G(C.a), 0, 0.85 - i * 0.05, 0.32 - i * 0.14, 0.09, 0.1, 0.1);
  if (has('bigmane')) {
    const m = pivot(face, 0, 0, -0.05);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      mesh(m, SPH, G(C.a), Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.05, 0.16, 0.16, 0.12);
    }
    P.extra.push(m);
  }
  if (has('shell')) {
    mesh(body, SPH, petMat(C.a), 0, bodyY + 0.1, -0.02, 0.44, 0.33, 0.54);
    for (const [px, pz] of [[0, 0.1], [0.2, -0.15], [-0.2, -0.15], [0, -0.3]]) mesh(body, SPH_LO, G('#7fc86a'), px, bodyY + 0.36, pz, 0.12, 0.04, 0.12);
  }
  if (has('spots') || has('darkspots')) {
    const sc = has('darkspots') ? '#5a5f70' : (sp.id === 'fawn' || sp.id === 'kirin' ? '#ffffff' : C.a);
    const pts = tmpl === 'blob'
      ? [[0.3, 0.7, 0.15], [-0.32, 0.6, 0.1], [0.12, 0.84, -0.12], [-0.18, 0.8, -0.2]]
      : [[0.22, 0.68, 0.1], [-0.24, 0.62, -0.05], [0.12, 0.78, -0.2], [-0.1, 0.8, 0.12], [0.28, 0.55, -0.25]];
    for (const [px, py, pz] of pts) mesh(body, SPH_LO, G(sc), px, py, pz, 0.07, 0.035, 0.07, Math.atan2(pz, py) * 0.3, 0, -Math.atan2(px, 0.5));
  }
  if (has('stripes')) for (let i = 0; i < 3; i++) mesh(body, SPH, G(C.a), 0, 0.8, 0.15 - i * 0.2, 0.32, 0.04, 0.05, 0, 0, 0);
  if (has('stars')) {
    const sm = new THREE.MeshBasicMaterial({ color: '#fff3a0' });
    const pts = [[0.25, 0.68, 0.1], [-0.27, 0.6, -0.1], [0.1, 0.82, -0.2], [-0.1, 0.78, 0.18], [0.3, 0.5, -0.25], [-0.2, 0.5, 0.25]];
    for (const [px, py, pz] of pts) P.sparkles.push(mesh(body, OCTA, sm, px, py, pz, 0.04, 0.04, 0.04, 0, 0, 0, false));
  }
  if (has('mask')) mesh(face, SPH, petMat(C.a), 0, 0.04, 0.2, 0.3, 0.09, 0.17);
  if (has('facemask')) mesh(face, SPH, petMat(C.l === C.b ? '#ffffff' : C.l), 0, -0.06, 0.14, 0.27, 0.2, 0.22);
  if (has('slothmask')) for (const sx of [-1, 1]) mesh(face, SPH, petMat('#5e4632'), sx * 0.14, 0.03, 0.25, 0.1, 0.06, 0.06, 0, 0, sx * 0.4);
  if (has('facemarks')) for (const sx of [-1, 1]) mesh(face, SPH_LO, G(C.a), sx * 0.24, 0.05, 0.22, 0.06, 0.02, 0.02, 0, sx * 0.7, sx * 0.3);
  if (has('whitehead')) mesh(face, SPH, petMat('#ffffff'), 0, 0.02, 0, 0.37, 0.37, 0.37);
  if (has('whiskers')) for (const sx of [-1, 1]) for (const dy of [-0.02, 0.03]) mesh(face, CYL, petMat('#3a3540'), sx * 0.2, -0.07 + dy, 0.3, 0.006, 0.2, 0.006, 0, 0, Math.PI / 2 + dy * 4 * sx);
  if (has('gills')) for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const g = pivot(face, sx * 0.3, 0.06 + (i - 1) * 0.1, -0.04); g.rotation.z = -sx * (1.0 + (i - 1) * 0.4);
    mesh(g, SPH, G(C.a), 0, 0.1, 0, 0.035, 0.12, 0.035);
    P.ears.push(g);
  }
  if (has('crest')) for (let i = 0; i < 3; i++) mesh(face, SPH, G(C.a), 0, 0.3 + i * 0.03, 0.05 - i * 0.1, 0.05, 0.1, 0.06, -0.5);
  if (has('flamecrest')) {
    const fm = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
    for (let i = 0; i < 3; i++) { const f = pivot(face, 0, 0.28, -0.05 - i * 0.08); f.rotation.x = -0.4 - i * 0.2; mesh(f, CONE, fm, 0, 0.1, 0, 0.05, 0.22, 0.05, 0, 0, 0, false); P.flames.push(f); }
  }
  if (has('tufts')) for (const sx of [-1, 1]) mesh(face, CONE, G(C.b), sx * 0.17, 0.28, 0, 0.06, 0.16, 0.04, 0, 0, -sx * 0.4);
  if (has('owleyes')) for (const sx of [-1, 1]) mesh(face, SPH, petMat(C.l), sx * 0.13, 0.04, 0.24, 0.12, 0.12, 0.05);
  if (has('fluff')) {
    const fl = petMat(C.l);
    const pts = [[0, 0.82, 0], [0.24, 0.72, 0.15], [-0.24, 0.72, 0.15], [0.26, 0.7, -0.2], [-0.26, 0.7, -0.2], [0, 0.8, -0.3], [0, 0.78, 0.28]];
    for (const [px, py, pz] of pts) mesh(body, SPH_LO, fl, px, tmpl === 'blob' ? py - 0.05 : py, pz, 0.17, 0.15, 0.17);
    if (tmpl !== 'blob') mesh(face, SPH_LO, fl, 0, 0.28, -0.02, 0.17, 0.12, 0.15);
  }
  if (has('halo') || has('sunhalo')) {
    const hm = new THREE.MeshBasicMaterial({ color: has('sunhalo') ? '#ffd23f' : '#fff3a0' });
    const h = mesh(face, TOR, hm, 0, has('sunhalo') ? 0.05 : 0.45, has('sunhalo') ? -0.18 : 0, has('sunhalo') ? 0.5 : 0.18, has('sunhalo') ? 0.5 : 0.18, has('sunhalo') ? 0.5 : 0.18, has('sunhalo') ? 0 : Math.PI / 2, 0, 0, false);
    P.extra.push(h);
  }
  if (has('crescent')) mesh(face, TOR, new THREE.MeshBasicMaterial({ color: '#fff3a0' }), 0, 0.2, 0.24, 0.07, 0.07, 0.07, 0, 0, 0.5, false);
  if (has('glownose')) mesh(face, SPH, new THREE.MeshBasicMaterial({ color: '#ff3b3b' }), 0, -0.07, 0.5, 0.06, 0.06, 0.06, 0, 0, 0, false);
  if (has('spikes')) for (let i = 0; i < 4; i++) mesh(body, CONE, G(C.a), 0, 0.86 - i * 0.03, 0.25 - i * 0.18, 0.06, 0.14, 0.06, -0.3);
  if (has('spines')) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI - Math.PI / 2, b = (i % 4) * 0.4 - 0.6;
      const px = Math.sin(a) * 0.42, pz = -0.15 + Math.cos(a) * -0.25 + b * 0.1, py = 0.62 + Math.cos(a) * 0.15;
      mesh(body, CONE, G(C.a), px, py, pz, 0.07, 0.24, 0.07, -0.9 + b * 0.3, 0, -a * 0.8);
    }
  }
  if (has('backfin')) mesh(body, CONE, G(C.a), 0, tmpl === 'blob' ? 0.92 : 0.95, -0.05, 0.12, 0.35, 0.04, -0.3);
  if (has('tailfin')) { const t = pivot(body, 0, 0.42, -0.45); P.tail.push(t); mesh(t, SPH, G(C.a), 0, 0.05, -0.12, 0.25, 0.05, 0.12, 0.2); }
  if (has('flippers')) for (const sx of [-1, 1]) { const f = pivot(body, sx * 0.42, tmpl === 'bird' ? 0.55 : 0.3, 0.1); f.rotation.z = sx * 0.6; mesh(f, SPH, G(tmpl === 'bird' ? C.b : C.a), sx * 0.08, -0.05, 0, 0.16, 0.04, 0.1); P.wings.push(f); }
  if (has('tentacles')) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const t = pivot(body, Math.cos(a) * 0.26, 0.15, Math.sin(a) * 0.26);
    mesh(t, SPH, G(C.a), 0, -0.18, 0, 0.05, 0.22, 0.05);
    P.legs.push(t);
  }
  if (has('leaf')) { const l = pivot(body, 0, 0.86, 0); P.ears.push(l); mesh(l, CYL, petMat('#3d8f3a'), 0, 0.06, 0, 0.02, 0.14, 0.02); for (const sx of [-1, 1]) mesh(l, SPH, G('#6fd35a'), sx * 0.1, 0.14, 0, 0.11, 0.03, 0.06, 0, 0, sx * 0.4); }
  if (has('flametop')) {
    const fm = new THREE.MeshBasicMaterial({ color: C.a, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 3; i++) { const f = pivot(body, (i - 1) * 0.12, 0.82, 0); mesh(f, CONE, fm, 0, 0.14, 0, 0.1, 0.32 - Math.abs(i - 1) * 0.1, 0.1, 0, 0, 0, false); P.flames.push(f); }
  }
  if (has('bigcheeks')) for (const sx of [-1, 1]) mesh(body, SPH, petMat(C.l), sx * 0.3, 0.38, 0.28, 0.14, 0.12, 0.12);
  if (has('frogeyes')) {
    for (const sx of [-1, 1]) mesh(body, SPH, petMat(C.b), sx * 0.2, 0.78, 0.22, 0.14, 0.14, 0.14);
  }
  if (has('yetiface')) mesh(body, SPH, petMat(C.l), 0, 0.48, 0.3, 0.3, 0.26, 0.2);
  if (has('core')) mesh(body, SPH, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }), 0.1, 0.5, 0.05, 0.12, 0.12, 0.12, 0, 0, 0, false);
  if (has('socks')) for (const leg of P.legs) if (leg.userData.paw) leg.userData.paw.material = G(C.a);
  if (has('aurora')) P.aurora = true;
  // wings
  if (has('wings') || sp.addWings) {
    for (const sx of [-1, 1]) {
      const w = pivot(body, sx * 0.3, tmpl === 'bird' ? 0.6 : 0.78, tmpl === 'bird' ? 0 : 0.05);
      w.rotation.z = sx * 0.5;
      for (let i = 0; i < 3; i++) mesh(w, SPH, G(sp.wingColor || (C.l === C.b ? '#ffffff' : C.l)), sx * (0.18 + i * 0.05), 0.05 - i * 0.07, -0.05 - i * 0.07, 0.24 - i * 0.04, 0.05, 0.12, 0, sx * (0.3 + i * 0.25), 0);
      w.userData.side = sx;
      P.wings.push(w);
    }
  }
  if (has('batwings')) {
    for (const sx of [-1, 1]) {
      const w = pivot(body, sx * 0.25, 0.82, 0.05);
      let wm = G(C.a);
      if (wm === P.glowMat) wm.side = THREE.DoubleSide;
      else { wm = wm.clone(); wm.side = THREE.DoubleSide; }
      const m = new THREE.Mesh(batWingGeo, wm);
      m.scale.set(0.7 * sx, 0.7, 0.7);
      m.rotation.set(-Math.PI / 2 + 0.3, 0, 0);
      m.castShadow = true;
      w.add(m);
      w.userData.side = sx;
      P.wings.push(w);
    }
  }
}

// ---------------------------------------------------------------- templates
function quad(P, sp, C, G) {
  const body = P.body;
  // legs
  const legPos = [[-0.2, 0.27], [0.2, 0.27], [-0.2, -0.27], [0.2, -0.27]];
  for (const [lx, lz] of legPos) {
    const l = pivot(body, lx, 0.36, lz);
    mesh(l, SPH, petMat(C.b), 0, -0.16, 0, 0.11, 0.2, 0.11);
    const paw = mesh(l, SPH, sp.glowPaws ? G(C.b) : petMat(C.b), 0, -0.31, 0.03, 0.12, 0.07, 0.14);
    l.userData.paw = paw;
    P.legs.push(l);
  }
  mesh(body, SPH, petMat(C.b), 0, 0.5, 0, 0.38, 0.33, 0.48);
  mesh(body, SPH, petMat(C.l), 0, 0.43, 0.1, 0.3, 0.24, 0.36);
  // head
  const head = pivot(body, 0, 0.72, 0.36);
  P.head = head;
  const face = pivot(head, 0, 0.14, 0.1);
  P.face = face;
  mesh(face, SPH, petMat(C.b), 0, 0, 0, 0.36, 0.34, 0.34);
  // snout
  const sn = sp.snout || 'cat';
  const nose = petMat(C.n || '#2b1d14', 0.3);
  if (sn === 'dog') { mesh(face, SPH, petMat(C.l), 0, -0.1, 0.27, 0.17, 0.13, 0.15); mesh(face, SPH, nose, 0, -0.04, 0.42, 0.06, 0.045, 0.04); }
  else if (sn === 'cat') { mesh(face, SPH, petMat(C.l), 0, -0.1, 0.28, 0.13, 0.08, 0.08); mesh(face, SPH, nose, 0, -0.06, 0.35, 0.035, 0.025, 0.025); }
  else if (sn === 'long') { mesh(face, SPH, petMat(C.l), 0, -0.1, 0.3, 0.13, 0.1, 0.2); mesh(face, SPH, nose, 0, -0.06, 0.5, 0.045, 0.035, 0.035); }
  else if (sn === 'pig') { mesh(face, CYL, petMat(C.a), 0, -0.08, 0.33, 0.12, 0.1, 0.09, Math.PI / 2); for (const sx of [-1, 1]) mesh(face, SPH_LO, nose, sx * 0.04, -0.08, 0.38, 0.02, 0.03, 0.01); }
  else if (sn === 'bear') { mesh(face, SPH, petMat(C.l), 0, -0.1, 0.27, 0.15, 0.11, 0.12); mesh(face, SPH, nose, 0, -0.06, 0.38, 0.055, 0.04, 0.04); }
  else if (sn === 'koala') { mesh(face, SPH, nose, 0, -0.04, 0.33, 0.09, 0.12, 0.07); }
  else if (sn === 'flat') { mesh(face, SPH, nose, 0, -0.07, 0.34, 0.025, 0.02, 0.02); }
  else if (sn === 'beak') { mesh(face, CONE, petMat(C.n), 0, -0.06, 0.4, 0.08, 0.2, 0.08, Math.PI / 2 + 0.3); }
  addEyes(P, face, 0.14, 0.04, 0.29, 1, sp);
  addBlush(face, 0.22, -0.07, 0.24);
  addEars(P, face, sp.ears, C, G);
  addTail(P, body, sp.tail, C, G, 0, 0.58, -0.44);
}

function bird(P, sp, C, G) {
  const body = P.body;
  for (const sx of [-1, 1]) {
    const l = pivot(body, sx * 0.14, 0.2, 0.04);
    mesh(l, CYL, petMat(C.a), 0, -0.08, 0, 0.03, 0.18, 0.03);
    mesh(l, SPH, petMat(C.a), 0, -0.17, 0.05, 0.08, 0.03, 0.11);
    P.legs.push(l);
  }
  mesh(body, SPH, petMat(C.b), 0, 0.5, 0, 0.42, 0.42, 0.42);
  mesh(body, SPH, petMat(C.l), 0, 0.46, 0.14, 0.32, 0.34, 0.3);
  const head = pivot(body, 0, 0.78, 0.06);
  P.head = head;
  const face = pivot(head, 0, 0.16, 0.04);
  P.face = face;
  mesh(face, SPH, petMat(C.b), 0, 0, 0, 0.32, 0.3, 0.3);
  const beak = sp.beak || 'cone';
  const bm = petMat(C.n || C.a, 0.4);
  if (beak === 'duck') mesh(face, SPH, bm, 0, -0.06, 0.29, 0.12, 0.045, 0.12);
  else if (beak === 'big') { mesh(face, CONE, bm, 0, -0.05, 0.36, 0.09, 0.2, 0.1, Math.PI / 2); mesh(face, CONE, petMat('#ffd23f'), 0, -0.02, 0.3, 0.095, 0.06, 0.105, Math.PI / 2); }
  else if (beak === 'toucan') { mesh(face, SPH, bm, 0, -0.05, 0.42, 0.1, 0.1, 0.25); mesh(face, SPH, petMat('#2b2b35'), 0, -0.04, 0.63, 0.045, 0.05, 0.05); }
  else mesh(face, CONE, bm, 0, -0.04, 0.33, 0.06, 0.13, 0.06, Math.PI / 2);
  addEyes(P, face, 0.13, 0.05, 0.26, 0.95, sp);
  addBlush(face, 0.2, -0.06, 0.21, 0.9);
  // wings
  if (!(sp.x || []).includes('flippers')) for (const sx of [-1, 1]) {
    const w = pivot(body, sx * 0.39, 0.62, 0);
    w.userData.side = sx;
    mesh(w, SPH, G(C.b), sx * 0.04, -0.14, -0.02, 0.07, 0.24, 0.26, 0, 0, sx * 0.15);
    P.wings.push(w);
  }
  addTail(P, body, sp.tail, C, G, 0, 0.42, -0.38);
}

function blob(P, sp, C, G) {
  const body = P.body;
  const glass = (sp.x || []).includes('glass');
  const bmat = glass ? new THREE.MeshStandardMaterial({ color: C.b, roughness: 0.15, transparent: true, opacity: 0.78 }) : petMat(C.b);
  P.bodyMesh = mesh(body, SPH, bmat, 0, 0.44, 0, 0.5, 0.44, 0.48);
  if (!glass) mesh(body, SPH, petMat(C.l), 0, 0.38, 0.14, 0.38, 0.3, 0.36);
  const head = pivot(body, 0, 0.44, 0);
  P.head = head;
  const face = pivot(head, 0, 0.08, 0.2);
  P.face = face;
  const frog = (sp.x || []).includes('frogeyes');
  addEyes(P, face, frog ? 0.2 : 0.15, frog ? 0.31 : 0.05, frog ? 0.12 : 0.22, frog ? 0.9 : 1, sp);
  addBlush(face, 0.25, -0.06, 0.18);
  mesh(face, SPH, petMat(C.n || '#2b1d14', 0.3), 0, -0.04, 0.27, 0.03, 0.022, 0.02);
  addEars(P, face, sp.ears, C, G);
}

// ---------------------------------------------------------------- public
export function buildPet(rec, opts = {}) {
  const sp = SPECIES[rec.sp] || SPECIES.puppy;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const P = { root, body, legs: [], ears: [], tail: [], wings: [], eyes: [], extra: [], flames: [], sparkles: [], head: null, face: null, glowMat: null };
  const C = { b: sp.b, l: sp.l, a: sp.a, n: sp.n };
  let glowMat = null;
  if (rec.glow) {
    glowMat = new THREE.MeshStandardMaterial({ color: sp.g, emissive: sp.g, emissiveIntensity: 0.9, roughness: 0.4 });
    P.glowMat = glowMat;
  }
  const G = (c) => (glowMat ? glowMat : petMat(c));
  const spx = { ...sp, addWings: rec.fly && !(sp.x || []).some((k) => k === 'wings' || k === 'batwings') && sp.t !== 'bird' && !sp.hover, glowPaws: !!rec.glow };
  if (sp.t === 'bird') bird(P, spx, C, G);
  else if (sp.t === 'blob') blob(P, spx, C, G);
  else quad(P, spx, C, G);
  addExtras(P, spx, body, P.face, C, G, sp.t);
  if ((sp.x || []).includes('colorshift')) {
    // chameleons get their own body material so it can cycle color
    const cm = new THREE.MeshStandardMaterial({ color: sp.b, roughness: 0.5 });
    body.traverse((o) => { if (o.isMesh && o.material === petMat(C.b)) o.material = cm; });
    P.shiftMat = cm;
  }
  // hats/accessories
  if (rec.acc) {
    const hat = buildHat(rec.acc);
    const hs = sp.t === 'bird' ? 0.32 : sp.t === 'blob' ? 0.45 : 0.35;
    hat.scale.setScalar(hs);
    // hats are modelled for a head of radius 1; seat them on the pet's crown
    if (sp.t === 'blob') { P.body.add(hat); hat.position.set(0, 0.6, 0.02); }
    else { P.face.add(hat); hat.position.set(0, sp.t === 'bird' ? 0.08 : 0.1, -0.02); }
  }
  const age = rec.age || 0;
  const s = AGE_SCALE[age] * (sp.size || 1) * (opts.scale || 1);
  root.userData.baseScale = s;
  body.scale.setScalar(s);
  if (P.head) P.head.scale.setScalar(AGE_HEAD[age]);
  // glow aura for neon pets
  if (rec.glow && !opts.noAura) {
    const sm = new THREE.SpriteMaterial({ color: sp.g, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
    sm.map = glowTexture();
    const aura = new THREE.Sprite(sm);
    aura.scale.setScalar(1.6 * s);
    aura.position.y = 0.55 * s;
    root.add(aura);
    P.aura = aura;
  }
  root.userData.P = P;
  root.userData.sp = sp;
  root.userData.rec = rec;
  root.userData.anim = { phase: 0, blink: 1 + Math.random() * 3, blinkT: 0, look: 0, lookT: 0, lookTarget: 0, t: Math.random() * 10 };
  return root;
}

const _col = new THREE.Color();
// st: { speed, state, jump, fly }
export function animatePet(model, dt, st) {
  const P = model.userData.P, sp = model.userData.sp, A = model.userData.anim;
  if (!P) return;
  A.t += dt;
  const t = A.t;
  const spd = Math.min(st.speed || 0, 1.6);
  const moving = spd > 0.08;
  const state = st.state || 'idle';
  const fly = st.fly;
  if (moving) A.phase += dt * (7 + spd * 7);
  const hop = moving ? Math.abs(Math.sin(A.phase)) : 0;
  const breathe = Math.sin(t * 2.2) * 0.012;
  const body = P.body;
  const s = model.userData.baseScale;
  let by = 0, brx = 0, brz = 0;

  // blink
  A.blink -= dt;
  let eyeY = 1;
  if (A.blink < 0) { A.blinkT += dt; eyeY = 0.12; if (A.blinkT > 0.12) { A.blink = 2 + Math.random() * 3.5; A.blinkT = 0; } }
  if (state === 'sleep') eyeY = 0.1;
  if (state === 'happy') eyeY = 0.55;
  for (const e of P.eyes) e.scale.y = eyeY;

  // look around
  A.lookT -= dt;
  if (A.lookT <= 0) { A.lookT = 1.5 + Math.random() * 3; A.lookTarget = moving ? 0 : (Math.random() - 0.5) * 1.2; }
  A.look += (A.lookTarget - A.look) * Math.min(1, dt * 3);

  if (sp.t === 'quad') {
    by = hop * 0.1 * spd;
    P.legs.forEach((l, i) => {
      const off = i === 0 || i === 3 ? 0 : Math.PI;
      l.rotation.x = moving ? Math.sin(A.phase + off) * 0.75 * Math.min(spd, 1) : 0;
      l.scale.y = 1;
    });
    if (state === 'sit') {
      brx = -0.35; by = -0.08;
      P.legs[2].rotation.x = -1.3; P.legs[3].rotation.x = -1.3;
      P.legs[0].rotation.x = 0.3; P.legs[1].rotation.x = 0.3;
    }
    if (state === 'sleep') {
      by = -0.18; brz = 0.1;
      P.legs.forEach((l) => { l.rotation.x = -1.4; });
    }
    if (fly) P.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -0.9 : 0.9; });
  } else if (sp.t === 'bird') {
    by = hop * 0.08;
    brz = moving ? Math.sin(A.phase) * 0.16 * spd : 0;
    P.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(A.phase + i * Math.PI) * 0.6 : 0; });
    if (state === 'sleep') { by = -0.1; }
  } else {
    // blob: squash & stretch hops
    const hv = sp.hover ? 0.3 + Math.sin(t * 2) * 0.06 : 0;
    by = hop * 0.18 + hv;
    const sq = moving ? 1 - (1 - hop) * 0.12 : 1 + Math.sin(t * 2.5) * 0.025;
    body.scale.set(s * (2 - sq) * 0.98 + s * 0.02, s * sq, s * (2 - sq) * 0.98 + s * 0.02);
    P.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 3 + i) * 0.3; l.rotation.z = Math.cos(t * 2.5 + i) * 0.2; });
    if (state === 'sleep') by = -0.05;
  }
  if (state === 'happy') { by += Math.abs(Math.sin(t * 9)) * 0.25; }
  if (state === 'eat' && P.head) { P.head.rotation.x = 0.45 + Math.sin(t * 14) * 0.15; }
  else if (P.head) {
    P.head.rotation.x = (moving ? 0.08 : 0) + (state === 'sleep' ? 0.35 : 0) + Math.sin(t * 1.7) * 0.03;
    P.head.rotation.y = state === 'sleep' ? 0 : A.look;
    P.head.rotation.z = state === 'happy' ? Math.sin(t * 8) * 0.15 : 0;
  }
  body.position.y = by * s + (sp.t !== 'blob' ? breathe * s : 0);
  body.rotation.x = brx;
  body.rotation.z = brz;

  // tail wag (faster when happy or moving)
  const wagSpeed = state === 'happy' ? 18 : moving ? 10 : 4;
  P.tail.forEach((tl, i) => {
    tl.rotation.y = Math.sin(t * wagSpeed - i * 0.6) * (i === 0 ? 0.45 : 0.25);
    if (sp.tail === 'thin' || sp.tail === 'long' || sp.tail === 'dragon') tl.rotation.x = (i === 0 ? -0.3 : -0.18) + Math.sin(t * 3 - i) * 0.08;
  });
  // ears bounce
  P.ears.forEach((e, i) => { e.rotation.x = -hop * 0.35 + Math.sin(t * 3 + i) * 0.05; });
  // wings
  P.wings.forEach((w) => {
    const sx = w.userData.side || 1;
    if (fly || st.jump) w.rotation.z = sx * (0.2 + Math.sin(t * 22) * 0.75);
    else w.rotation.z = sx * (0.35 + Math.sin(t * 2) * 0.05 + hop * 0.25);
  });
  P.flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 15 + i) * 0.15, 1 + Math.sin(t * 11 + i * 2) * 0.25, 1); });
  P.sparkles.forEach((sp2, i) => { const k = 0.7 + Math.sin(t * 4 + i * 1.7) * 0.4; sp2.scale.setScalar(0.04 * k); sp2.rotation.y = t * 2; });
  P.extra.forEach((e) => { if (e.geometry === TOR) e.rotation.z = t; });
  // prism / aurora color cycling
  if (P.glowMat && (model.userData.rec.glow === 2 || P.aurora)) {
    _col.setHSL((t * 0.15) % 1, 0.9, 0.6);
    P.glowMat.color.copy(_col); P.glowMat.emissive.copy(_col);
    if (P.aura) P.aura.material.color.copy(_col);
  }
  if (P.shiftMat) { _col.setHSL((0.38 + Math.sin(t * 0.4) * 0.18 + 1) % 1, 0.65, 0.55); P.shiftMat.color.copy(_col); }
  if (P.aura) P.aura.material.opacity = 0.28 + Math.sin(t * 3) * 0.08;
}

