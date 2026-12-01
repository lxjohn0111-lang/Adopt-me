// Chibi player/NPC avatar with hair styles, hats and simple procedural animation.
import * as THREE from 'three';
import { buildHat } from './hats.js';

const SPH = new THREE.SphereGeometry(1, 18, 14);
const SPH_LO = new THREE.SphereGeometry(1, 10, 8);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const TOR = new THREE.TorusGeometry(1, 0.2, 6, 16, Math.PI);
const mats = new Map();
const M = (c, r = 0.65) => { const k = c + r; if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r })); return mats.get(k); };
const EYE = new THREE.MeshStandardMaterial({ color: '#1b1726', roughness: 0.2 });
const WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });

function mesh(p, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  p.add(m);
  return m;
}
function pivot(p, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }

export const HAIR_STYLES = ['short', 'spiky', 'long', 'buns', 'pony', 'curly', 'bob', 'bald'];
export const SKIN_TONES = ['#ffe0c4', '#ffd9b8', '#f2c29b', '#d9a07a', '#b87a52', '#8a5a3a', '#5e3b26'];
export const HAIR_COLORS = ['#2b1d14', '#5a3a22', '#a8642e', '#e8c26b', '#ff7a3d', '#ff6fae', '#6fa8ff', '#b88bff', '#f4f4f4'];
export const CLOTH_COLORS = ['#3aa7ff', '#ff5a5a', '#3fd17a', '#ffd23f', '#ff8a3d', '#b46bff', '#ff6fae', '#2b2b38', '#ffffff', '#3d4a6b', '#7fd3c0'];

function hair(head, style, c) {
  const hm = M(c, 0.8);
  switch (style) {
    case 'short':
      mesh(head, SPH, hm, 0, 0.1, -0.04, 0.45, 0.4, 0.44);
      mesh(head, SPH, hm, 0, 0.26, 0.2, 0.36, 0.14, 0.22, 0.3);
      break;
    case 'spiky':
      mesh(head, SPH, hm, 0, 0.08, -0.05, 0.44, 0.38, 0.43);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; mesh(head, CONE, hm, Math.cos(a) * 0.22, 0.42, Math.sin(a) * 0.2 - 0.04, 0.12, 0.3, 0.12, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
      break;
    case 'long':
      mesh(head, SPH, hm, 0, 0.1, -0.05, 0.46, 0.42, 0.45);
      mesh(head, SPH, hm, 0, -0.3, -0.18, 0.42, 0.55, 0.28);
      mesh(head, SPH, hm, 0, 0.24, 0.2, 0.38, 0.16, 0.22, 0.4);
      break;
    case 'buns':
      mesh(head, SPH, hm, 0, 0.1, -0.04, 0.45, 0.4, 0.44);
      for (const sx of [-1, 1]) mesh(head, SPH, hm, sx * 0.3, 0.38, -0.05, 0.17, 0.17, 0.17);
      break;
    case 'pony': {
      mesh(head, SPH, hm, 0, 0.1, -0.04, 0.45, 0.4, 0.44);
      const p = pivot(head, 0, 0.18, -0.4);
      mesh(p, SPH, hm, 0, -0.2, -0.08, 0.14, 0.32, 0.14, 0.4);
      break;
    }
    case 'curly':
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; mesh(head, SPH_LO, hm, Math.cos(a) * 0.32, 0.16 + Math.sin(i * 1.7) * 0.08, Math.sin(a) * 0.3 - 0.05, 0.2, 0.2, 0.2); }
      mesh(head, SPH, hm, 0, 0.28, 0, 0.36, 0.22, 0.34);
      break;
    case 'bob':
      mesh(head, SPH, hm, 0, 0.04, -0.03, 0.47, 0.44, 0.46);
      mesh(head, SPH, hm, 0, 0.26, 0.22, 0.38, 0.12, 0.2, 0.3);
      break;
    default: break;
  }
}

export function buildAvatar(look = {}) {
  const L = { skin: '#ffd9b8', hair: 'short', hairColor: '#5a3a22', shirt: '#3aa7ff', pants: '#3d4a6b', hat: null, ...look };
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);
  const P = { root, body };
  const skin = M(L.skin), shirt = M(L.shirt), pants = M(L.pants), shoe = M('#3a3545');
  // legs
  P.legs = [-1, 1].map((sx) => {
    const l = pivot(body, sx * 0.15, 0.62, 0);
    mesh(l, SPH, pants, 0, -0.22, 0, 0.13, 0.27, 0.13);
    mesh(l, SPH, shoe, 0, -0.52, 0.05, 0.14, 0.09, 0.19);
    return l;
  });
  // torso
  const torso = pivot(body, 0, 0.62, 0);
  P.torso = torso;
  mesh(torso, SPH, shirt, 0, 0.32, 0, 0.3, 0.36, 0.23);
  mesh(torso, SPH, pants, 0, 0.04, 0, 0.28, 0.13, 0.21);
  // arms
  P.arms = [-1, 1].map((sx) => {
    const a = pivot(torso, sx * 0.3, 0.55, 0);
    mesh(a, SPH, shirt, sx * 0.05, -0.14, 0, 0.1, 0.18, 0.1);
    mesh(a, SPH, skin, sx * 0.05, -0.36, 0, 0.09, 0.1, 0.09);
    return a;
  });
  P.hand = pivot(P.arms[1], 0.05, -0.42, 0.05);
  // head
  const head = pivot(torso, 0, 1.08, 0);
  P.head = head;
  mesh(head, SPH, skin, 0, 0, 0, 0.42, 0.4, 0.4);
  P.eyes = [-1, 1].map((sx) => {
    const e = pivot(head, sx * 0.14, 0.02, 0.36);
    mesh(e, SPH, EYE, 0, 0, 0, 0.055, 0.075, 0.04);
    mesh(e, SPH_LO, WHITE, 0.018, 0.028, 0.03, 0.02, 0.02, 0.015);
    return e;
  });
  for (const sx of [-1, 1]) mesh(head, SPH_LO, M('#ff9fb8', 0.9), sx * 0.24, -0.09, 0.3, 0.06, 0.035, 0.02, 0, sx * 0.6);
  mesh(head, TOR, M('#7a3a3a'), 0, -0.12, 0.37, 0.05, 0.04, 0.04, Math.PI, 0, 0);
  hair(head, L.hair, L.hairColor);
  P.hatSlot = pivot(head, 0, 0.0, 0);
  if (L.hat) setAvatarHat(root, L.hat, P);
  root.userData.P = P;
  root.userData.anim = { phase: 0, t: Math.random() * 10, blink: 2, blinkT: 0, wave: 0 };
  return root;
}

export function setAvatarHat(root, id, Pin) {
  const P = Pin || root.userData.P;
  while (P.hatSlot.children.length) P.hatSlot.remove(P.hatSlot.children[0]);
  if (!id) return;
  const h = buildHat(id);
  h.scale.setScalar(0.44);
  h.position.y = -0.04;
  P.hatSlot.add(h);
}

// st: { speed (0..2), air (bool), state: 'idle'|'sit'|'board'|'wave'|'hold' }
export function animateAvatar(model, dt, st) {
  const P = model.userData.P, A = model.userData.anim;
  A.t += dt;
  const spd = Math.min(st.speed || 0, 2);
  const moving = spd > 0.05 && st.state !== 'sit' && st.state !== 'board';
  if (moving) A.phase += dt * (5 + spd * 5);
  const sw = moving ? Math.sin(A.phase) : 0;
  const amp = Math.min(spd, 1.4) * 0.8;
  P.legs[0].rotation.x = sw * amp; P.legs[1].rotation.x = -sw * amp;
  P.arms[0].rotation.x = -sw * amp * 0.9; P.arms[1].rotation.x = sw * amp * 0.9;
  P.arms[0].rotation.z = -0.12; P.arms[1].rotation.z = 0.12;
  P.body.position.y = moving ? Math.abs(Math.cos(A.phase)) * 0.07 : Math.sin(A.t * 2) * 0.01;
  P.torso.rotation.x = moving ? 0.08 * spd * 0.5 : 0;
  P.torso.rotation.z = 0;
  P.head.rotation.x = 0; P.head.rotation.z = 0;
  P.head.rotation.y = Math.sin(A.t * 0.6) * 0.15 * (moving ? 0 : 1);
  if (st.air) {
    P.arms[0].rotation.z = -1.0; P.arms[1].rotation.z = 1.0;
    P.legs[0].rotation.x = 0.5; P.legs[1].rotation.x = -0.3;
  }
  if (st.state === 'sit') {
    P.legs[0].rotation.x = P.legs[1].rotation.x = -1.4;
    P.legs[0].rotation.z = 0.25; P.legs[1].rotation.z = -0.25;
    P.arms[0].rotation.x = P.arms[1].rotation.x = -0.6;
    P.body.position.y = -0.3;
  } else { P.legs[0].rotation.z = 0; P.legs[1].rotation.z = 0; }
  if (st.state === 'board') {
    P.legs[0].rotation.x = 0.15; P.legs[1].rotation.x = -0.15;
    P.arms[0].rotation.z = -0.6; P.arms[1].rotation.z = 0.6;
    P.torso.rotation.z = Math.sin(A.t * 2) * 0.05;
    P.body.position.y = 0;
  }
  if (st.state === 'hold' || st.holding) {
    P.arms[1].rotation.x = -1.0;
  }
  if (A.wave > 0) {
    A.wave -= dt;
    P.arms[1].rotation.z = 2.6 + Math.sin(A.t * 14) * 0.35;
    P.arms[1].rotation.x = 0;
  }
  if (st.state === 'throw') { P.arms[1].rotation.x = -2.6; }
  // blink
  A.blink -= dt;
  let ey = 1;
  if (A.blink < 0) { A.blinkT += dt; ey = 0.1; if (A.blinkT > 0.12) { A.blink = 2 + Math.random() * 3; A.blinkT = 0; } }
  for (const e of P.eyes) e.scale.y = ey;
}
