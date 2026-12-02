// Player house: exterior in the neighborhood, dollhouse-view interior and build mode.
import * as THREE from 'three';
import { G, emit } from './ctx.js';
import { Batch, staticMaterial, signMesh } from '../gfx/builder.js';
import { local } from '../world/buildings.js';
import * as Props from '../world/props.js';
import { buildFurniture } from '../models/furniture.js';
import { FURNITURE, WALLPAPERS, FLOORS, HOUSE_TIERS } from '../data/items.js';
import { uid, clamp, esc } from '../util.js';
import { sfx } from '../audio.js';
import { sdk } from '../sdk.js';
import { input } from './input.js';

const IX = 0, IZ = 3000; // interior origin (far away from the island)
const WALL_H = 5;

export class House {
  constructor(scene) {
    this.scene = scene;
    this.floorY = 0;
    this.ext = null;
    this.extObb = null;
    this.interior = new THREE.Group();
    this.interior.visible = false;
    scene.add(this.interior);
    this.furnGroup = new THREE.Group();
    this.interior.add(this.furnGroup);
    this.walls = [];
    this.items = new Map(); // uid -> mesh
    this.ghost = null;
    this.ghostId = null;
    this.ghostRot = 0;
    this.moving = null;
    this.ray = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.buildExterior();
    this.buildInterior();
    G.house = this;
  }

  get tier() { return HOUSE_TIERS[G.state.house.tier] || HOUSE_TIERS[0]; }

  // ------------------------------------------------ exterior
  buildExterior() {
    const slot = G.world.homeSlot;
    if (this.ext) { G.scene.remove(this.ext); this.ext.geometry.dispose(); }
    if (this.extObb) G.world.removeObb(this.extObb);
    if (this.extSign) G.world.dynamic.remove(this.extSign);
    const sizes = [{ w: 12, d: 10, h: 5, rh: 3.6 }, { w: 16, d: 12, h: 6.5, rh: 4.2 }, { w: 22, d: 15, h: 8, rh: 5 }];
    const S = sizes[G.state.house.tier] || sizes[0];
    const batch = new Batch();
    const W = { main: batch, glass: batch, flat: batch, glow: batch, dynamic: G.world.dynamic, h: G.world.heightAt, obb: () => {}, circle: () => {} };
    const L = local(W, slot.x, slot.z, slot.ry);
    L.box(0, -0.3, 0, S.w + 1.2, 0.5, S.d + 1.2, '#d8d2c8');
    L.box(0, 0, 0, S.w, S.h, S.d, '#fff4dc');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.box(sx * S.w / 2, 0, sz * S.d / 2, 0.6, S.h + 0.1, 0.6, '#ffffff');
    L.prism(0, S.h, 0, S.w + 1.6, S.rh, S.d + 1.6, '#5a8dee');
    L.box(S.w * 0.3, S.h + 0.5, -S.d * 0.2, 1.2, S.rh, 1.2, '#c0675a');
    L.box(0, 0, S.d / 2 + 0.06, 2.4, 3.4, 0.15, '#ff8a3d');
    L.box(0, 3.4, S.d / 2 + 0.06, 2.9, 0.3, 0.2, '#ffffff');
    L.sphere(0.8, 1.6, S.d / 2 + 0.2, 0.12, '#ffd23f');
    L.box(0, -0.25, S.d / 2 + 1.3, 4.4, 0.4, 2.4, '#c99a6b');
    const nWin = S.w > 14 ? 2 : 1;
    for (const sx of [-1, 1]) for (let k = 0; k < nWin; k++) {
      const lx = sx * (S.w * 0.22 + k * 4.2);
      L.box(lx, 1.2, S.d / 2 + 0.06, 2.2, 2.0, 0.12, '#a8d8ff');
      L.box(lx, 1.05, S.d / 2 + 0.3, 2.4, 0.15, 0.4, '#ffffff');
      L.box(lx, 0.7, S.d / 2 + 0.35, 2.2, 0.35, 0.4, '#8a5a3a');
      for (let f = 0; f < 4; f++) L.sphere(lx - 0.8 + f * 0.55, 1.0, S.d / 2 + 0.4, 0.17, ['#ff6fae', '#ffd23f', '#ffffff', '#b88bff'][f]);
      if (G.state.house.tier >= 1) L.box(lx, S.h * 0.62, S.d / 2 + 0.06, 2.0, 1.6, 0.12, '#a8d8ff');
    }
    this.ext = batch.build(staticMaterial());
    this.ext.castShadow = true; this.ext.receiveShadow = true;
    G.scene.add(this.ext);
    const [cx, cz] = [slot.x, slot.z];
    this.extObb = G.world.addObb({ x: cx, z: cz, hw: S.w / 2 + 0.4, hd: S.d / 2 + 0.4, ry: slot.ry, top: S.h + S.rh, bottom: -5 });
    const sign = signMesh(`${G.state.name}'s House`, 5.5, 1.1, { bg: '#ff8a3d', fg: '#ffffff', font: 64, border: '#ffffff' });
    const sp = L.world(0, S.h - 0.9, S.d / 2 + 0.12);
    sign.position.copy(sp); sign.rotation.y = slot.ry;
    G.world.dynamic.add(sign);
    this.extSign = sign;
    this.doorPos = L.world(0, 0, S.d / 2 + 2.2);
    G.world.zones.home = { id: 'home', x: this.doorPos.x, z: this.doorPos.z, r: 3.5, name: 'Your House', icon: '🏠' };
  }

  // ------------------------------------------------ interior
  buildInterior() {
    const g = this.interior;
    // keep the furniture group and any build-mode helpers alive across rebuilds
    for (const c of [...g.children]) if (c !== this.furnGroup && c !== this.ghost && c !== this.grid) g.remove(c);
    this.walls = [];
    const T = this.tier, w = T.w, d = T.d;
    const floorC = (FLOORS.find((f) => f.id === G.state.house.floor) || FLOORS[0]).color;
    const wallC = (WALLPAPERS.find((f) => f.id === G.state.house.wall) || WALLPAPERS[0]).color;
    // grass yard around so the outside isn't a void
    const yard = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#7ed957' }));
    yard.position.set(IX, -0.31, IZ); yard.receiveShadow = true;
    g.add(yard);
    // a little garden around the house so the view isn't empty
    if (!this.yardMesh) {
      const yb = new Batch(), yf = new Batch();
      const YW = { main: yb, flat: yf, glow: yb, glass: yb, h: () => -0.3, circle: () => {}, canopy: null, box: () => {}, lights: [] };
      const rnd = Math.random;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + rnd() * 0.15, r = 24 + rnd() * 14;
        const x = IX + Math.cos(a) * r, z = IZ + Math.sin(a) * r;
        if (i % 3 === 0) Props.treePine(YW, x, z, 0.9 + rnd() * 0.5);
        else if (i % 5 === 0) Props.treeBlossom(YW, x, z, 0.9 + rnd() * 0.4);
        else Props.treeRound(YW, x, z, 0.9 + rnd() * 0.5);
      }
      for (let i = 0; i < 40; i++) {
        const a = rnd() * Math.PI * 2, r = 17 + rnd() * 8;
        const x = IX + Math.cos(a) * r, z = IZ + Math.sin(a) * r;
        if (i % 2) Props.flowers(YW, x, z, 4, 1); else Props.bush(YW, x, z, 0.6 + rnd() * 0.4);
      }
      const fr = 19;
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2;
        Props.fenceLine(YW, IX + Math.cos(a0) * fr, IZ + Math.sin(a0) * fr, IX + Math.cos(a1) * fr, IZ + Math.sin(a1) * fr, '#ffffff');
      }
      const g1 = yb.build(staticMaterial()), g2 = yf.build(staticMaterial({ flatShading: true }));
      g1.castShadow = g2.castShadow = true;
      this.yardMesh = new THREE.Group(); this.yardMesh.add(g1, g2);
    }
    g.add(this.yardMesh);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 0.6, d + 2), new THREE.MeshLambertMaterial({ color: '#d8d2c8' }));
    base.position.set(IX, -0.31, IZ); base.receiveShadow = true;
    g.add(base);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), new THREE.MeshStandardMaterial({ color: floorC, roughness: 0.8 }));
    floor.position.set(IX, -0.1, IZ); floor.receiveShadow = true;
    g.add(floor);
    this.floorMesh = floor;
    // floor boards
    for (let i = -w / 2 + 1; i < w / 2; i += 1) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, d), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.06 }));
      line.position.set(IX + i, 0.005, IZ); g.add(line);
    }
    const mk = (x, z, ww, dd, nx, nz, door) => {
      const mat = new THREE.MeshStandardMaterial({ color: wallC, roughness: 0.9, transparent: true, opacity: 1 });
      const grp = new THREE.Group();
      if (door) {
        const side = (ww - 3) / 2;
        for (const s of [-1, 1]) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(side, WALL_H, dd), mat);
          m.position.set(x + s * (1.5 + side / 2), WALL_H / 2, z); grp.add(m);
        }
        const top = new THREE.Mesh(new THREE.BoxGeometry(3, WALL_H - 3.4, dd), mat);
        top.position.set(x, 3.4 + (WALL_H - 3.4) / 2, z); grp.add(top);
        const dm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.3, 0.1), new THREE.MeshStandardMaterial({ color: '#ff8a3d', roughness: 0.6 }));
        dm.position.set(x, 1.65, z); grp.add(dm);
        this.doorMesh = dm;
      } else {
        const m = new THREE.Mesh(new THREE.BoxGeometry(ww, WALL_H, dd), mat);
        m.position.set(x, WALL_H / 2, z); grp.add(m);
        // windows
        const len = Math.max(ww, dd);
        const nwin = Math.floor(len / 6);
        for (let k = 0; k < nwin; k++) {
          const off = -len / 2 + (k + 0.5) * (len / nwin);
          const wm = new THREE.Mesh(new THREE.BoxGeometry(ww > dd ? 1.8 : 0.5, 1.6, ww > dd ? 0.5 : 1.8), new THREE.MeshStandardMaterial({ color: '#bfe8ff', emissive: '#7fc8ff', emissiveIntensity: 0.3, transparent: true, opacity: 1 }));
          wm.position.set(x + (ww > dd ? off : 0), 2.6, z + (ww > dd ? 0 : off));
          grp.add(wm);
        }
      }
      // baseboard trim
      const tr = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.02, 0.3, dd + 0.02), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true }));
      tr.position.set(x, 0.15, z); grp.add(tr);
      grp.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = true; } });
      grp.userData.n = new THREE.Vector2(nx, nz);
      grp.userData.c = new THREE.Vector2(x, z);
      g.add(grp);
      this.walls.push(grp);
    };
    mk(IX, IZ - d / 2 - 0.2, w + 0.8, 0.4, 0, -1);
    mk(IX, IZ + d / 2 + 0.2, w + 0.8, 0.4, 0, 1, true);
    mk(IX - w / 2 - 0.2, IZ, 0.4, d, -1, 0);
    mk(IX + w / 2 + 0.2, IZ, 0.4, d, 1, 0);
    this.exitPos = new THREE.Vector3(IX, 0, IZ + d / 2 - 1.2);
    this.spawnPos = new THREE.Vector3(IX, 0, IZ + d / 2 - 2.5);
    this.rebuildFurniture();
  }

  footprint(id, r) {
    const f = FURNITURE[id];
    return r % 2 ? { w: f.d, d: f.w } : { w: f.w, d: f.d };
  }
  snap(id, x, z, r) {
    const fp = this.footprint(id, r);
    const sx = fp.w % 2 ? Math.floor(x) + 0.5 : Math.round(x);
    const sz = fp.d % 2 ? Math.floor(z) + 0.5 : Math.round(z);
    const T = this.tier;
    return {
      x: clamp(sx, -T.w / 2 + fp.w / 2, T.w / 2 - fp.w / 2),
      z: clamp(sz, -T.d / 2 + fp.d / 2, T.d / 2 - fp.d / 2),
    };
  }
  overlaps(id, x, z, r, ignoreUid) {
    const f = FURNITURE[id];
    if (f.flat) return false;
    const a = this.footprint(id, r);
    // keep the doorway clear
    if (Math.abs(x) < 1.5 + a.w / 2 && z + a.d / 2 > this.tier.d / 2 - 2) return true;
    for (const p of G.state.house.placed) {
      if (p.uid === ignoreUid || FURNITURE[p.id].flat) continue;
      const b = this.footprint(p.id, p.r);
      if (Math.abs(x - p.x) < (a.w + b.w) / 2 - 0.01 && Math.abs(z - p.z) < (a.d + b.d) / 2 - 0.01) return true;
    }
    return false;
  }

  rebuildFurniture() {
    for (const m of this.items.values()) this.furnGroup.remove(m);
    this.items.clear();
    // normalize saved positions (also fixes starter layout to the grid)
    for (const p of G.state.house.placed) {
      if (!FURNITURE[p.id]) continue;
      const s = this.snap(p.id, p.x, p.z, p.r || 0);
      p.x = s.x; p.z = s.z; p.r = p.r || 0;
      if (!p.uid) p.uid = uid();
      this.addMesh(p);
    }
  }
  addMesh(p) {
    const m = buildFurniture(p.id);
    m.position.set(IX + p.x, 0, IZ + p.z);
    m.rotation.y = (p.r || 0) * Math.PI / 2;
    m.userData.uid = p.uid;
    this.furnGroup.add(m);
    this.items.set(p.uid, m);
  }

  // functional furniture lookup (for tasks)
  findUse(use, pos, r) {
    let best = null, bd = r;
    for (const p of G.state.house.placed) {
      const f = FURNITURE[p.id];
      if (!f.use || !f.use.split(',').includes(use)) continue;
      const x = IX + p.x, z = IZ + p.z;
      const fp = this.footprint(p.id, p.r);
      const d = Math.max(0, Math.hypot(pos.x - x, pos.z - z) - Math.max(fp.w, fp.d) / 2);
      if (d < bd) { bd = d; best = { x, z, p }; }
    }
    return best;
  }
  usesPresent(use) { return G.state.house.placed.some((p) => (FURNITURE[p.id].use || '').split(',').includes(use)); }

  resolve(pos, r) {
    const T = this.tier;
    const lx = pos.x - IX, lz = pos.z - IZ;
    const inDoor = Math.abs(lx) < 1.3 && lz > T.d / 2 - 1;
    pos.x = IX + clamp(lx, -T.w / 2 + r, T.w / 2 - r);
    pos.z = IZ + clamp(lz, -T.d / 2 + r, T.d / 2 - (inDoor ? 0.2 : r));
    for (const p of G.state.house.placed) {
      const f = FURNITURE[p.id];
      if (f.flat || p.id === 'petbed' || p.id === 'foodbowl' || p.id === 'waterbowl') continue;
      const fp = this.footprint(p.id, p.r);
      const cx = IX + p.x, cz = IZ + p.z;
      const hx = fp.w / 2 + r - 0.15, hz = fp.d / 2 + r - 0.15;
      const dx = pos.x - cx, dz = pos.z - cz;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const px = hx - Math.abs(dx), pz = hz - Math.abs(dz);
        if (px < pz) pos.x = cx + Math.sign(dx || 1) * hx; else pos.z = cz + Math.sign(dz || 1) * hz;
      }
    }
  }

  // ------------------------------------------------ enter / exit
  enter(skipAd) {
    if (G.inHouse) return;
    if (!skipAd) sdk.midgame();
    if (G.player.mount && G.player.mount.rec.fly) G.player.flying = false;
    G.inHouse = true;
    this.interior.visible = true;
    G.player.teleport(this.spawnPos.x, this.spawnPos.z, 0);
    G.player.camDist = 16 + G.state.house.tier * 3;
    G.player.camPitch = 0.75;
    G.player.camYaw = 0;
    sfx('whoosh');
    emit('visit', 'home');
    G.ui && G.ui.onEnterHouse(true);
  }
  exit() {
    if (G.buildMode) this.exitBuild();
    G.inHouse = false;
    this.interior.visible = false;
    G.player.teleport(this.doorPos.x, this.doorPos.z);
    G.player.camYaw = 0;
    G.player.camPitch = 0.38;
    G.player.camDist = 15;
    sfx('whoosh');
    G.ui && G.ui.onEnterHouse(false);
  }

  update(dt) {
    if (!G.inHouse) return;
    // dollhouse wall fading
    const cam = G.camera.position;
    for (const w of this.walls) {
      const n = w.userData.n, c = w.userData.c;
      const facing = (cam.x - c.x) * n.x + (cam.z - c.y) * n.y > 0;
      const target = facing ? 0.12 : 1;
      w.traverse((o) => {
        if (!o.isMesh) return;
        o.material.opacity += (target - o.material.opacity) * Math.min(1, dt * 8);
        o.material.depthWrite = o.material.opacity > 0.9;
        o.castShadow = o.material.opacity > 0.5;
      });
    }
  }

  // ------------------------------------------------ build mode
  enterBuild() {
    G.buildMode = true;
    G.player.camPitch = 1.05;
    G.player.camDist = 20 + G.state.house.tier * 5;
    this.grid = new THREE.GridHelper(Math.max(this.tier.w, this.tier.d), Math.max(this.tier.w, this.tier.d), '#ffffff', '#ffffff');
    this.grid.material.transparent = true; this.grid.material.opacity = 0.25;
    this.grid.position.set(IX, 0.02, IZ);
    this.interior.add(this.grid);
    if (!this._bound) {
      this._bound = true;
      const canvas = G.renderer.domElement;
      canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
      input.clickHandlers.push((x, y) => { if (G.buildMode) this.onClick(x, y); });
    }
  }
  exitBuild() {
    G.buildMode = false;
    this.cancelGhost();
    if (this.grid) { this.interior.remove(this.grid); this.grid = null; }
    G.player.camPitch = 0.75;
    G.player.camDist = 16 + G.state.house.tier * 3;
    G.save();
  }
  selectGhost(id) {
    this.cancelGhost();
    this.ghostId = id;
    this.ghostRot = 0;
    this.ghost = buildFurniture(id);
    this.ghost.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.7; o.material.emissive = new THREE.Color('#3fd17a'); o.material.emissiveIntensity = 0.4; } });
    this.interior.add(this.ghost);
    this.ghost.position.set(IX, 0, IZ);
    this.ghostPos = { x: 0, z: 0 };
    this.updateGhost(0, 0);
  }
  cancelGhost() {
    if (this.ghost) this.interior.remove(this.ghost);
    if (this.moving) { this.addMesh(this.moving); G.state.house.placed.push(this.moving); this.moving = null; }
    this.ghost = null; this.ghostId = null;
    G.ui && G.ui.refreshBuild && G.ui.refreshBuild();
  }
  rotateGhost() {
    if (!this.ghost) return;
    this.ghostRot = (this.ghostRot + 1) % 4;
    this.ghost.rotation.y = this.ghostRot * Math.PI / 2;
    this.updateGhost(this.ghostPos.x, this.ghostPos.z);
    sfx('click');
  }
  pickFloor(cx, cy) {
    const r = G.renderer.domElement.getBoundingClientRect();
    this.mouse.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.mouse, G.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x - IX, z: hit.z - IZ };
  }
  updateGhost(x, z) {
    if (!this.ghost) return;
    const s = this.snap(this.ghostId, x, z, this.ghostRot);
    this.ghostPos = s;
    this.ghost.position.set(IX + s.x, 0.02, IZ + s.z);
    const bad = this.overlaps(this.ghostId, s.x, s.z, this.ghostRot, this.moving && this.moving.uid);
    this.ghostValid = !bad;
    this.ghost.traverse((o) => { if (o.isMesh && o.material.emissive) o.material.emissive.set(bad ? '#ff3b3b' : '#3fd17a'); });
  }
  onPointerMove(e) {
    if (!G.buildMode || !this.ghost) return;
    const p = this.pickFloor(e.clientX, e.clientY);
    if (p) this.updateGhost(p.x, p.z);
  }
  onClick(cx, cy) {
    const p = this.pickFloor(cx, cy);
    if (this.ghost) {
      if (p) this.updateGhost(p.x, p.z);
      if (!this.ghostValid) { sfx('error'); G.ui.toast('Not enough space there!', { color: '#ff6b6b' }); return; }
      const id = this.ghostId;
      if (this.moving) {
        const rec = this.moving;
        rec.x = this.ghostPos.x; rec.z = this.ghostPos.z; rec.r = this.ghostRot;
        this.moving = null;
        G.state.house.placed.push(rec);
        this.addMesh(rec);
        this.interior.remove(this.ghost); this.ghost = null; this.ghostId = null;
      } else {
        if (!(G.state.furniture[id] > 0)) { sfx('error'); return; }
        G.state.furniture[id]--;
        const rec = { uid: uid(), id, x: this.ghostPos.x, z: this.ghostPos.z, r: this.ghostRot };
        G.state.house.placed.push(rec);
        this.addMesh(rec);
        G.state.stats.placed++;
        emit('place');
        if (!(G.state.furniture[id] > 0)) { this.interior.remove(this.ghost); this.ghost = null; this.ghostId = null; }
      }
      sfx('pop');
      G.fx.burst({ x: IX + this.ghostPos.x, y: 0, z: IZ + this.ghostPos.z }, 'sparkle', 10, { color: '#ffe066' });
      G.ui.refreshBuild();
      return;
    }
    // pick existing furniture to move
    if (!p) return;
    let hit = null;
    for (const rec of G.state.house.placed) {
      const fp = this.footprint(rec.id, rec.r);
      if (Math.abs(p.x - rec.x) <= fp.w / 2 && Math.abs(p.z - rec.z) <= fp.d / 2) { if (!hit || !FURNITURE[rec.id].flat) hit = rec; }
    }
    if (hit) {
      G.state.house.placed = G.state.house.placed.filter((r) => r !== hit);
      const m = this.items.get(hit.uid);
      if (m) this.furnGroup.remove(m);
      this.items.delete(hit.uid);
      this.selectGhost(hit.id);
      this.moving = hit;
      this.ghostRot = hit.r; this.ghost.rotation.y = hit.r * Math.PI / 2;
      this.updateGhost(hit.x, hit.z);
      sfx('click');
      G.ui.refreshBuild();
    }
  }
  storeMoving() {
    if (!this.moving) return;
    G.state.furniture[this.moving.id] = (G.state.furniture[this.moving.id] || 0) + 1;
    this.moving = null;
    this.interior.remove(this.ghost); this.ghost = null; this.ghostId = null;
    sfx('close');
    G.ui.refreshBuild();
  }
  setWall(id) { G.state.house.wall = id; this.buildInterior(); }
  setFloor(id) { G.state.house.floor = id; this.buildInterior(); }
  upgrade(tier) {
    G.state.house.tier = tier;
    // re-center furniture inside new bounds
    this.buildInterior();
    this.buildExterior();
    if (this.grid) {
      // resize the build grid to the new floor
      this.interior.remove(this.grid);
      const n = Math.max(this.tier.w, this.tier.d);
      this.grid = new THREE.GridHelper(n, n, '#ffffff', '#ffffff');
      this.grid.material.transparent = true; this.grid.material.opacity = 0.25;
      this.grid.position.set(IX, 0.02, IZ);
      this.interior.add(this.grid);
    }
    if (G.inHouse) G.player.teleport(this.spawnPos.x, this.spawnPos.z, 0);
  }
}
export { esc };
