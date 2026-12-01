// Static geometry batcher: everything that never moves is merged into a few
// big vertex-colored meshes (huge draw-call savings => runs on low-end laptops).
import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();

// Shared unit primitives
export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  sphereLo: new THREE.SphereGeometry(1, 8, 6),
  ico: new THREE.IcosahedronGeometry(1, 0),
  ico1: new THREE.IcosahedronGeometry(1, 1),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cylLo: new THREE.CylinderGeometry(1, 1, 1, 7),
  cone: new THREE.ConeGeometry(1, 1, 12),
  coneLo: new THREE.ConeGeometry(1, 1, 6),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  torus: new THREE.TorusGeometry(1, 0.25, 8, 20),
  plane: new THREE.PlaneGeometry(1, 1),
};
// Triangular prism (for roofs): unit box bounds, apex ridge along X at top
{
  let g = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI / 2);
  g.rotateZ(Math.PI / 2);
  g = g.toNonIndexed();
  g.translate(0, -0.25, 0);
  g.scale(1, 1 / 1.5, 1 / 1.7320508);
  g.computeVertexNormals();
  GEO.prism = g;
}

export function col(hex) { return _c.set(hex).clone(); }

export class Batch {
  constructor() { this.parts = []; this.count = 0; }

  // Add any geometry with transform. opts: { ao: 0..1, flat }
  add(geo, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, opts = {}) {
    _e.set(rx, ry, rz, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    this.addMatrix(geo, _m, color, opts);
  }

  addMatrix(geo, matrix, color, opts = {}) {
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const idx = geo.index;
    const count = idx ? idx.count : pos.count;
    const P = new Float32Array(count * 3), Nn = new Float32Array(count * 3), C = new Float32Array(count * 3);
    _nm.getNormalMatrix(matrix);
    const c = col(color);
    const ao = opts.ao === undefined ? 0.28 : opts.ao;
    // y-range in local space for fake AO
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) { const yy = pos.getY(i); if (yy < minY) minY = yy; if (yy > maxY) maxY = yy; }
    const span = maxY - minY || 1;
    const grad = opts.grad || 0; // extra top highlight
    for (let i = 0; i < count; i++) {
      const vi = idx ? idx.getX(i) : i;
      const ly = pos.getY(vi);
      _v.set(pos.getX(vi), ly, pos.getZ(vi)).applyMatrix4(matrix);
      P[i * 3] = _v.x; P[i * 3 + 1] = _v.y; P[i * 3 + 2] = _v.z;
      _n.set(nor.getX(vi), nor.getY(vi), nor.getZ(vi)).applyMatrix3(_nm).normalize();
      Nn[i * 3] = _n.x; Nn[i * 3 + 1] = _n.y; Nn[i * 3 + 2] = _n.z;
      const t = (ly - minY) / span;
      const k = (1 - ao) + ao * Math.min(1, t * 1.6) + grad * t;
      C[i * 3] = c.r * k; C[i * 3 + 1] = c.g * k; C[i * 3 + 2] = c.b * k;
    }
    this.parts.push({ P, N: Nn, C, cx: matrix.elements[12], cz: matrix.elements[14] });
    this.count += count;
  }

  box(x, y, z, w, h, d, color, ry = 0, opts) { this.add(GEO.box, x, y, z, w, h, d, color, 0, ry, 0, opts); }
  // box sitting on y (bottom at y)
  boxB(x, y, z, w, h, d, color, ry = 0, opts) { this.add(GEO.box, x, y + h / 2, z, w, h, d, color, 0, ry, 0, opts); }
  cyl(x, y, z, r, h, color, opts, lo) { this.add(lo ? GEO.cylLo : GEO.cyl, x, y + h / 2, z, r, h, r, color, 0, 0, 0, opts); }
  cylT(x, y, z, rTop, rBot, h, color, seg = 14) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    this.add(g, x, y + h / 2, z, 1, 1, 1, color);
    g.dispose();
  }
  sphere(x, y, z, r, color, sy = 1, opts, lo) { this.add(lo ? GEO.sphereLo : GEO.sphere, x, y, z, r, r * sy, r, color, 0, 0, 0, opts || { ao: 0.15 }); }
  cone(x, y, z, r, h, color, ry = 0, lo) { this.add(lo ? GEO.coneLo : GEO.cone, x, y + h / 2, z, r, h, r, color, 0, ry, 0, { ao: 0.2 }); }
  prism(x, y, z, w, h, d, color, ry = 0) { this.add(GEO.prism, x, y + h / 2, z, w, h, d, color, 0, ry, 0, { ao: 0.1 }); }

  // chunk > 0 splits the batch into spatial tiles so frustum culling
  // (camera and shadow camera) can skip far-away parts of the town.
  build(material, chunk = 0) {
    if (!chunk) return this.buildParts(this.parts, material);
    const groups = new Map();
    for (const p of this.parts) {
      const k = Math.floor(p.cx / chunk) + ',' + Math.floor(p.cz / chunk);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(p);
    }
    const g = new THREE.Group();
    for (const parts of groups.values()) g.add(this.buildParts(parts, material));
    this.parts = [];
    return g;
  }

  buildParts(parts, material) {
    let total = 0;
    for (const p of parts) total += p.P.length;
    const P = new Float32Array(total), Nn = new Float32Array(total), C = new Float32Array(total);
    let o = 0;
    for (const p of parts) { P.set(p.P, o); Nn.set(p.N, o); C.set(p.C, o); o += p.P.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    const mesh = new THREE.Mesh(g, material);
    if (parts === this.parts) this.parts = [];
    return mesh;
  }
}

// Shared material for all baked static geometry
export function staticMaterial(opts = {}) {
  return new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });
}

// Canvas text texture for signs
export function textTexture(text, { w = 512, h = 128, bg = '#ffffff', fg = '#2b2350', font = 64, stroke = null, border = null, radius = 28, sub = null } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (bg) {
    x.fillStyle = bg;
    roundRect(x, 4, 4, w - 8, h - 8, radius); x.fill();
    if (border) { x.lineWidth = 8; x.strokeStyle = border; roundRect(x, 6, 6, w - 12, h - 12, radius); x.stroke(); }
  }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `700 ${font}px Fredoka, "Trebuchet MS", sans-serif`;
  // shrink to fit the sign
  while (font > 16 && x.measureText(text).width > w * 0.86) { font -= 3; x.font = `700 ${font}px Fredoka, "Trebuchet MS", sans-serif`; }
  const ty = sub ? h * 0.4 : h / 2 + 4;
  if (stroke) { x.lineWidth = font * 0.18; x.strokeStyle = stroke; x.lineJoin = 'round'; x.strokeText(text, w / 2, ty); }
  x.fillStyle = fg; x.fillText(text, w / 2, ty);
  if (sub) { x.font = `600 ${font * 0.42}px Fredoka, sans-serif`; x.fillText(sub, w / 2, h * 0.78); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function roundRect(x, X, Y, W, H, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + W, Y, X + W, Y + H, r);
  x.arcTo(X + W, Y + H, X, Y + H, r);
  x.arcTo(X, Y + H, X, Y, r);
  x.arcTo(X, Y, X + W, Y, r);
  x.closePath();
}

// Billboard-ish sign mesh
export function signMesh(text, w, h, opts = {}) {
  const tex = textTexture(text, { w: 512, h: Math.round(512 * h / w), ...opts });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  return m;
}

// Soft round sprite texture (glows, particles)
let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}
