// Second small WebGL renderer used for pet portraits (UI thumbnails) and the hatch cinematic.
import * as THREE from 'three';
import { buildPet, animatePet } from '../models/pet.js';
import { buildEgg } from '../models/egg.js';
import { buildFurniture } from '../models/furniture.js';
import { buildHat } from '../models/hats.js';

// Two separate renderers: one for UI portraits, one for the hatch cinematic.
// Sharing one used to let a portrait render resize the cinematic canvas or
// capture the hatching pet inside a cached thumbnail.
function makeCtx(preserve) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: preserve });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#b0a8d0', 1.4));
  const d = new THREE.DirectionalLight('#ffffff', 2.0);
  d.position.set(2, 4, 3);
  scene.add(d);
  const r = new THREE.DirectionalLight('#bfe0ff', 0.8);
  r.position.set(-3, 2, -2);
  scene.add(r);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  return { renderer, scene, camera };
}
let thumbCtx = null, cineCtx = null;
let renderer, scene, camera;
const cache = new Map();
export function fxRenderer() {
  if (!thumbCtx) { thumbCtx = makeCtx(true); ({ renderer, scene, camera } = thumbCtx); }
  return thumbCtx;
}
export function cineRenderer() {
  if (!cineCtx) cineCtx = makeCtx(false);
  return cineCtx;
}

const box = new THREE.Box3(), size = new THREE.Vector3(), center = new THREE.Vector3();
function frame(obj, pad = 1.25, yaw = 0.55) {
  obj.rotation.y = yaw;
  obj.updateMatrixWorld(true);
  box.setFromObject(obj);
  box.getSize(size); box.getCenter(center);
  const r = Math.max(size.x, size.y, size.z) * 0.5 * pad;
  const dist = r / Math.sin((camera.fov * Math.PI) / 360);
  camera.position.set(center.x, center.y + r * 0.35, center.z + dist);
  camera.lookAt(center);
}

function snap(key, obj, sz = 160, pad, yaw) {
  if (cache.has(key)) return cache.get(key);
  fxRenderer();
  renderer.setSize(sz, sz, false);
  scene.add(obj);
  frame(obj, pad, yaw);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(obj);
  cache.set(key, url);
  return url;
}

export function petThumb(rec) {
  const key = `p:${rec.sp}:${rec.glow || 0}:${rec.age || 0}:${rec.fly ? 1 : 0}:${rec.acc || ''}`;
  if (cache.has(key)) return cache.get(key);
  const m = buildPet({ ...rec, age: Math.max(rec.age || 0, 2) }, { noAura: true });
  animatePet(m, 0.01, { speed: 0, state: 'idle' });
  return snap(key, m, 160, 1.15);
}
export function speciesThumb(sp) { return petThumb({ sp, age: 3, glow: 0 }); }
export function eggThumb(id) {
  const key = 'e:' + id;
  if (cache.has(key)) return cache.get(key);
  return snap(key, buildEgg(id), 128, 1.2, 0.3);
}
export function furnThumb(id) {
  const key = 'f:' + id;
  if (cache.has(key)) return cache.get(key);
  return snap(key, buildFurniture(id), 128, 1.15, 0.6);
}
export function hatThumb(id) {
  const key = 'h:' + id;
  if (cache.has(key)) return cache.get(key);
  const g = buildHat(id);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: '#ffd9b8', roughness: 0.7 }));
  const w = new THREE.Group(); w.add(head, g);
  return snap(key, w, 128, 1.05, 0.4);
}
