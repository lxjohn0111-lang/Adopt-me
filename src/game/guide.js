// Glowing breadcrumb path + destination beacon that guides players to task spots.
import * as THREE from 'three';
import { G } from './ctx.js';

const MAX = 140;
let mesh, beacon, beam, arrow, target = null, path = [], repath = 0, label = '';
const dummy = new THREE.Object3D();

export function initGuide(scene) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.25); shape.lineTo(0, 0.25); shape.lineTo(0.5, -0.25); shape.lineTo(0.3, -0.25); shape.lineTo(0, 0.02); shape.lineTo(-0.3, -0.25);
  const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false });
  mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  scene.add(mesh);

  beacon = new THREE.Group();
  beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#7dffd6', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 20;
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7dffd6', transparent: true, opacity: 0.8, depthWrite: false }));
  ring.position.y = 0.2;
  const ag = new THREE.ConeGeometry(0.8, 1.4, 4);
  arrow = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: '#ffe14d' }));
  arrow.rotation.x = Math.PI;
  beacon.add(beam, ring, arrow);
  beacon.visible = false;
  scene.add(beacon);
}

export function setGuide(t, text = '') {
  // t: {x,z} world target or null
  target = t ? { x: t.x, z: t.z } : null;
  label = text;
  repath = 0;
  if (!target) { mesh.count = 0; beacon.visible = false; path = []; }
}
export function guideTarget() { return target; }
export function guideLabel() { return label; }

export function updateGuide(dt, t) {
  if (!target || !G.player) { mesh.count = 0; beacon.visible = false; return; }
  const p = G.player.pos;
  if (G.inHouse) { mesh.count = 0; beacon.visible = false; return; }
  const dist = Math.hypot(target.x - p.x, target.z - p.z);
  repath -= dt;
  if (repath <= 0) {
    repath = 0.8;
    path = G.world.findPath(p.x, p.z, target.x, target.z);
    path.unshift({ x: p.x, z: p.z });
  } else if (path.length) { path[0] = { x: p.x, z: p.z }; }
  // place chevrons every 1.8m along the path, scrolling forward
  const step = 1.8, offset = (t * 2.2) % step;
  let n = 0, carried = offset;
  for (let i = 0; i < path.length - 1 && n < MAX; i++) {
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ang = Math.atan2(b.x - a.x, b.z - a.z);
    let d = carried;
    while (d < len && n < MAX) {
      const x = a.x + ((b.x - a.x) * d) / len, z = a.z + ((b.z - a.z) * d) / len;
      const fromP = Math.hypot(x - p.x, z - p.z);
      if (fromP > 1.5) {
        const y = G.world.groundAt(x, z, 50) + 0.14;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, ang + Math.PI, 0);
        const s = fromP > 60 ? 0 : 1 - Math.max(0, fromP - 45) / 15;
        dummy.scale.setScalar(Math.max(0.01, s));
        dummy.updateMatrix();
        mesh.setMatrixAt(n++, dummy.matrix);
      }
      d += step;
    }
    carried = d - len;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.material.color.setHSL(0.45 + Math.sin(t * 2) * 0.05, 1, 0.75);
  beacon.visible = true;
  const gy = G.world.groundAt(target.x, target.z, 50);
  beacon.position.set(target.x, gy, target.z);
  arrow.position.y = 6 + Math.sin(t * 4) * 0.6;
  arrow.rotation.y = t * 2;
  beam.material.opacity = dist < 8 ? 0.06 : 0.18;
}
