// Particle effects: hearts, sparkles, confetti, Zzz, bubbles, dust, shockwave rings.
import * as THREE from 'three';
import { G } from './ctx.js';

function canvasTex(draw, size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  draw(x, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const TEX = {};
function makeTextures() {
  TEX.heart = canvasTex((x, s) => {
    x.fillStyle = '#ff5f9e'; x.strokeStyle = '#ffffff'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(s / 2, s * 0.85);
    x.bezierCurveTo(s * 0.05, s * 0.55, s * 0.12, s * 0.12, s / 2, s * 0.3);
    x.bezierCurveTo(s * 0.88, s * 0.12, s * 0.95, s * 0.55, s / 2, s * 0.85);
    x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(s * 0.33, s * 0.35, 5, 3, -0.6, 0, 7); x.fill();
  });
  TEX.star = canvasTex((x, s) => {
    x.fillStyle = '#ffe14d'; x.strokeStyle = '#ffffff'; x.lineWidth = 4;
    x.beginPath();
    for (let k = 0; k < 10; k++) { const r = k % 2 ? s * 0.2 : s * 0.45; const a = (k / 10) * Math.PI * 2 - Math.PI / 2; x.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); }
    x.closePath(); x.fill(); x.stroke();
  });
  TEX.sparkle = canvasTex((x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(s / 2, 0); x.lineTo(s * 0.56, s / 2); x.lineTo(s / 2, s); x.lineTo(s * 0.44, s / 2); x.fill();
    x.beginPath(); x.moveTo(0, s / 2); x.lineTo(s / 2, s * 0.44); x.lineTo(s, s / 2); x.lineTo(s / 2, s * 0.56); x.fill();
  });
  TEX.z = canvasTex((x, s) => {
    x.font = `700 ${s * 0.8}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.strokeText('Z', s / 2, s / 2); x.fillStyle = '#6f8bff'; x.fillText('Z', s / 2, s / 2);
  });
  TEX.bubble = canvasTex((x, s) => {
    x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 4; x.fillStyle = 'rgba(160,220,255,0.35)';
    x.beginPath(); x.arc(s / 2, s / 2, s * 0.4, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(s * 0.38, s * 0.36, 5, 0, 7); x.fill();
  });
  TEX.dust = canvasTex((x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
  });
  TEX.coin = canvasTex((x, s) => {
    x.fillStyle = '#ffc61a'; x.beginPath(); x.arc(s / 2, s / 2, s * 0.42, 0, 7); x.fill();
    x.lineWidth = 4; x.strokeStyle = '#e09a00'; x.stroke();
    x.fillStyle = '#ffe680'; x.beginPath(); x.arc(s / 2, s / 2, s * 0.26, 0, 7); x.fill();
  });
  TEX.note = canvasTex((x, s) => {
    x.font = `700 ${s * 0.8}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#b46bff'; x.fillText('♪', s / 2, s / 2);
  });
}

const POOL = 260;
const parts = [];
const confetti = [];
const rings = [];
let group;

export function initFx(scene) {
  makeTextures();
  group = new THREE.Group();
  scene.add(group);
  for (let i = 0; i < POOL; i++) {
    const m = new THREE.SpriteMaterial({ map: TEX.sparkle, transparent: true, depthWrite: false });
    const s = new THREE.Sprite(m);
    s.visible = false;
    group.add(s);
    parts.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, size: 1, grow: 0, spin: 0, alive: false });
  }
  const cg = new THREE.PlaneGeometry(0.18, 0.28);
  const cols = ['#ff5a5a', '#ffd23f', '#3aa7ff', '#3fd17a', '#ff6fae', '#b46bff', '#ff8a3d'];
  for (let i = 0; i < 160; i++) {
    const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }));
    m.visible = false;
    group.add(m);
    confetti.push({ m, life: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, alive: false });
  }
  const rg = new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false;
    group.add(m);
    rings.push({ m, life: 0, max: 1, size: 6, alive: false });
  }
  G.fx = fx;
}

function spawn(pos, tex, o) {
  const p = parts.find((q) => !q.alive);
  if (!p) return;
  p.alive = true;
  p.s.visible = true;
  p.s.material.map = tex;
  p.s.material.color.set(o.color || '#ffffff');
  p.s.material.opacity = 1;
  p.s.material.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending;
  p.s.material.needsUpdate = true;
  p.s.position.set(pos.x + (o.ox || 0), pos.y + (o.oy || 0), pos.z + (o.oz || 0));
  p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
  p.g = o.g === undefined ? 0 : o.g;
  p.life = 0; p.max = o.life || 1;
  p.size = o.size || 0.5; p.grow = o.grow || 0;
  p.s.material.rotation = o.rot || 0;
  p.spin = o.spin || 0;
  p.s.scale.setScalar(p.size);
}

const R = (a) => (Math.random() - 0.5) * a;
export const fx = {
  burst(pos, kind, n = 10, opts = {}) {
    for (let i = 0; i < n; i++) {
      switch (kind) {
        case 'hearts': spawn(pos, TEX.heart, { ox: R(0.8), oy: 0.5 + Math.random() * 0.5, oz: R(0.8), vx: R(1.5), vy: 2 + Math.random() * 2, vz: R(1.5), life: 1.2 + Math.random() * 0.5, size: 0.35 + Math.random() * 0.25, grow: 0.2 }); break;
        case 'sparkle': spawn(pos, TEX.sparkle, { ox: R(opts.spread || 1.5), oy: Math.random() * (opts.h || 1.5), oz: R(opts.spread || 1.5), vy: 1 + Math.random(), life: 0.8 + Math.random() * 0.6, size: 0.3 + Math.random() * 0.4, color: opts.color, add: true, spin: R(4) }); break;
        case 'stars': spawn(pos, TEX.star, { ox: R(0.5), oy: 0.8, oz: R(0.5), vx: R(7), vy: 4 + Math.random() * 4, vz: R(7), g: -12, life: 1.1, size: 0.4 + Math.random() * 0.3, spin: R(8) }); break;
        case 'zzz': spawn(pos, TEX.z, { ox: 0.2 + R(0.3), oy: 1.0, vx: 0.4, vy: 0.8, life: 1.8, size: 0.35, grow: 0.3 }); break;
        case 'bubbles': spawn(pos, TEX.bubble, { ox: R(1.2), oy: Math.random() * 1.2, oz: R(1.2), vy: 0.8 + Math.random(), life: 1.4, size: 0.25 + Math.random() * 0.3, grow: 0.1 }); break;
        case 'dust': spawn(pos, TEX.dust, { ox: R(0.4), oy: 0.15, oz: R(0.4), vx: R(1), vy: 0.6, vz: R(1), life: 0.6, size: 0.4, grow: 1.2, color: opts.color || '#f5ead0' }); break;
        case 'splash': spawn(pos, TEX.dust, { ox: R(0.6), oy: 0.2, oz: R(0.6), vx: R(4), vy: 4 + Math.random() * 3, vz: R(4), g: -15, life: 0.7, size: 0.35, color: '#bff0ff' }); break;
        case 'coins': spawn(pos, TEX.coin, { ox: R(0.6), oy: 1, oz: R(0.6), vx: R(5), vy: 5 + Math.random() * 3, vz: R(5), g: -16, life: 0.9, size: 0.45 }); break;
        case 'notes': spawn(pos, TEX.note, { ox: R(0.8), oy: 1.2, oz: R(0.8), vx: R(1), vy: 1.2, life: 1.4, size: 0.4 }); break;
        case 'glow': spawn(pos, TEX.sparkle, { ox: R(opts.spread || 2), oy: Math.random() * 2, oz: R(opts.spread || 2), vy: 0.6, life: 1.5, size: 0.6 + Math.random() * 0.6, color: opts.color || '#7dffd6', add: true }); break;
        default: break;
      }
    }
  },
  confetti(pos, n = 60) {
    for (let i = 0; i < n; i++) {
      const c = confetti.find((q) => !q.alive);
      if (!c) return;
      c.alive = true; c.m.visible = true; c.life = 0;
      c.m.position.set(pos.x + R(1), pos.y + 1.5, pos.z + R(1));
      c.vx = R(10); c.vy = 6 + Math.random() * 7; c.vz = R(10);
      c.rx = R(14); c.ry = R(14);
    }
  },
  ring(pos, color = '#ffffff', size = 7, life = 0.7) {
    const r = rings.find((q) => !q.alive);
    if (!r) return;
    r.alive = true; r.m.visible = true; r.life = 0; r.max = life; r.size = size;
    r.m.material.color.set(color);
    r.m.position.set(pos.x, pos.y + 0.15, pos.z);
  },
  update(dt) {
    const cam = G.camera;
    for (const p of parts) {
      if (!p.alive) continue;
      p.life += dt;
      if (p.life >= p.max) { p.alive = false; p.s.visible = false; continue; }
      p.vy += p.g * dt;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      const k = p.life / p.max;
      p.s.scale.setScalar(p.size * (1 + p.grow * k) * (k < 0.15 ? k / 0.15 : 1));
      p.s.material.opacity = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      p.s.material.rotation += p.spin * dt;
    }
    for (const c of confetti) {
      if (!c.alive) continue;
      c.life += dt;
      if (c.life > 2.6) { c.alive = false; c.m.visible = false; continue; }
      c.vy -= 14 * dt; c.vx *= 0.98; c.vz *= 0.98;
      if (c.vy < -3) c.vy = -3;
      c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt;
      c.m.rotation.x += c.rx * dt; c.m.rotation.y += c.ry * dt;
    }
    for (const r of rings) {
      if (!r.alive) continue;
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) { r.alive = false; r.m.visible = false; continue; }
      r.m.scale.setScalar(0.5 + k * r.size);
      r.m.material.opacity = 1 - k;
    }
    if (cam) group.visible = true;
  },
};
