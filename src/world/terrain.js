// Island terrain: height function, vertex-colored ground mesh, shoreline mask.
import * as THREE from 'three';
import { fbm, noise2, clamp, smooth } from '../util.js';

export const WATER_Y = -0.6;
export const ISLAND_R = 158;

const HILLS = [
  { x: 82, z: -104, r: 26, h: 7 },     // Glow Grotto hill
  { x: -58, z: -118, r: 22, h: 6 },    // north-west lookout
  { x: 128, z: 52, r: 18, h: 4 },      // east knoll
  { x: -128, z: 70, r: 20, h: 5 },     // west hill by the farm
  { x: 40, z: -120, r: 14, h: 3 },
];

// flat pads that override hills (roads/buildings live here)
export function coastR(x, z) {
  const th = Math.atan2(z, x);
  return ISLAND_R + 9 * Math.sin(3 * th + 0.7) + 5 * Math.sin(5 * th + 2.1) + 3 * Math.sin(9 * th + 0.3);
}

export function sandWidth(x, z) {
  const th = Math.atan2(z, x);
  const south = Math.max(0, Math.cos(th - Math.PI / 2));
  return 10 + 22 * Math.pow(south, 3);
}

export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const R = coastR(x, z);
  let h = 0;
  for (const hl of HILLS) {
    const dd = Math.hypot(x - hl.x, z - hl.z);
    if (dd < hl.r) h += hl.h * smooth(1 - dd / hl.r);
  }
  const sw = sandWidth(x, z);
  if (d > R - sw) {
    const t = clamp((d - (R - sw)) / sw, 0, 1);
    h = h * (1 - t) - 0.35 * t;
  }
  if (d > R) h = -0.35 - (d - R) * 0.22 - Math.max(0, d - R - 12) * 0.25;
  return Math.max(h, -9);
}

// 0 = grass, 1 = sand
export function sandAt(x, z) {
  const d = Math.hypot(x, z);
  const R = coastR(x, z);
  const sw = sandWidth(x, z);
  return clamp((d - (R - sw) + 2) / 4, 0, 1);
}

export function buildTerrain(paintFn) {
  const size = 420, seg = 210;
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassA = new THREE.Color('#7ed957'), grassB = new THREE.Color('#5fc24a'), grassC = new THREE.Color('#9be36a');
  const sand = new THREE.Color('#f5dfa0'), wetSand = new THREE.Color('#d9bb7a'), under = new THREE.Color('#c9a96a');
  const dirt = new THREE.Color('#c9a26b');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const n = fbm(x * 0.04, z * 0.04, 3);
    const n2 = noise2(x * 0.18, z * 0.18);
    c.copy(grassA).lerp(grassB, clamp(n * 1.6 - 0.3, 0, 1)).lerp(grassC, clamp((n2 - 0.6) * 2, 0, 1) * 0.6);
    // hills get a lighter, warmer top
    if (h > 0.5) c.lerp(new THREE.Color('#a6e070'), clamp(h / 8, 0, 0.5));
    const s = sandAt(x, z);
    if (s > 0) c.lerp(sand, s);
    if (h < WATER_Y + 0.5) c.lerp(wetSand, clamp((WATER_Y + 0.5 - h) / 0.6, 0, 1));
    if (h < WATER_Y - 0.8) c.lerp(under, 0.7);
    if (paintFn) paintFn(x, z, c, dirt);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

// Small texture of how shallow the water is (for turquoise shallows + foam)
export function shoreMaskTexture() {
  const N = 256, span = 440;
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) - 0.5) * span, z = (j / (N - 1) - 0.5) * span;
    const h = heightAt(x, z);
    const depth = WATER_Y - h; // positive under water
    const v = clamp(1 - depth / 5, 0, 1);
    const k = (j * N + i) * 4;
    data[k] = Math.round(v * 255); data[k + 1] = 0; data[k + 2] = 0; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return { tex: t, span };
}
