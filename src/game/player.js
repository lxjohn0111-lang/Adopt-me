// Player controller: movement, jumping, riding/flying, gear, third-person camera.
import * as THREE from 'three';
import { G, inputBlocked } from './ctx.js';
import { input, takeAction } from './input.js';
import { buildAvatar, animateAvatar, setAvatarHat } from '../models/avatar.js';
import { ITEMS } from '../data/items.js';
import { WATER_Y, heightAt } from '../world/terrain.js';
import { clamp, damp, angleDamp, lerp } from '../util.js';
import { sfx } from '../audio.js';
import { emit } from './ctx.js';

const GRAV = -32, JUMP_V = 11.5, BASE_SPEED = 9.5;

function buildBoard(id) {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  if (id === 'skateboard') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 1.6), M('#ff6fae')); deck.position.y = 0.18; g.add(deck);
    for (const z of [-0.55, 0.55]) for (const x of [-0.22, 0.22]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), M('#ffd23f')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.08, z); g.add(w); }
  } else if (id === 'scooter') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 1.4), M('#3aa7ff')); deck.position.y = 0.18; g.add(deck);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), M('#d8dde8')); pole.position.set(0, 0.8, 0.62); g.add(pole);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), M('#2b2535')); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.45, 0.62); g.add(bar);
    for (const z of [-0.6, 0.62]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), M('#2b2535')); w.rotation.z = Math.PI / 2; w.position.set(0, 0.12, z); g.add(w); }
  } else {
    const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.0, 6, 12), M('#b46bff', { emissive: '#6b2bff', emissiveIntensity: 0.4 }));
    deck.rotation.x = Math.PI / 2; deck.scale.set(1, 1, 0.22); deck.position.y = 0.3; g.add(deck);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ color: '#7dffd6', transparent: true, opacity: 0.5 }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; glow.scale.set(1, 1.8, 1); g.add(glow);
    g.userData.hover = true;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function buildToy(id) {
  const g = new THREE.Group();
  if (id === 'ball') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: '#c6f53d', roughness: 0.6 })); g.add(m); }
  else if (id === 'bone') {
    const M = new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.6 });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), M); c.rotation.z = Math.PI / 2; g.add(c);
    for (const x of [-0.27, 0.27]) for (const y of [-0.07, 0.07]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M); s.position.set(x, y, 0); g.add(s); }
  } else { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 20), new THREE.MeshStandardMaterial({ color: '#ff5a5a', roughness: 0.5 })); g.add(m); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export { buildToy };

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.pos = new THREE.Vector3(0, 0, 13);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI;
    this.onGround = true;
    this.flying = false;
    this.mount = null;           // PetEntity being ridden
    this.camYaw = 0;
    this.camPitch = 0.38;
    this.camDist = 13;
    this.camTarget = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 8, 28);
    this.speedNow = 0;
    this.dustT = 0;
    this.lastWater = false;
    this.walked = 0;
    this.throwAnim = 0;
    this.rebuild();
  }

  rebuild() {
    if (this.model) this.scene.remove(this.model);
    const s = G.state;
    this.model = buildAvatar({ ...s.avatar, hat: s.hats.player });
    this.scene.add(this.model);
    this.setGear(s.activeGear);
    this.setHeldToy(s.heldToy);
  }
  setHat(id) { setAvatarHat(this.model, id); }

  setGear(id) {
    if (this.board) { this.model.remove(this.board); this.board = null; }
    G.state.activeGear = id || null;
    if (id && !this.mount) {
      this.board = buildBoard(id);
      this.model.add(this.board);
    }
  }
  setHeldToy(id) {
    const P = this.model.userData.P;
    if (this.toyModel) { this.toyModel.parent && this.toyModel.parent.remove(this.toyModel); this.toyModel = null; }
    G.state.heldToy = id || null;
    if (id) { this.toyModel = buildToy(id); P.hand.add(this.toyModel); }
  }

  get speedMult() {
    if (this.mount) return this.flying ? 2.1 : 1.6;
    const g = G.state.activeGear;
    return g ? ITEMS[g].speed : 1;
  }

  teleport(x, z, y) {
    this.pos.set(x, y !== undefined ? y : G.world.groundAt(x, z, 100), z);
    this.vel.set(0, 0, 0);
    this.camTarget.set(this.pos.x, this.pos.y + 2.2, this.pos.z);
    this.snapCam = true;
    for (const p of G.pets) p.teleportNear(this.pos);
  }

  update(dt) {
    const blocked = inputBlocked();
    const mv = input.move;
    const fwdX = -Math.sin(this.camYaw), fwdZ = -Math.cos(this.camYaw);
    const rgtX = Math.cos(this.camYaw), rgtZ = -Math.sin(this.camYaw);
    let wx = rgtX * mv.x + fwdX * -mv.z, wz = rgtZ * mv.x + fwdZ * -mv.z;
    const wl = Math.hypot(wx, wz);
    const inWater = !this.flying && !G.inHouse && heightAt(this.pos.x, this.pos.z) < WATER_Y - 0.15 && this.pos.y < WATER_Y + 0.3;
    let speed = BASE_SPEED * this.speedMult * (inWater ? 0.6 : 1);
    if (wl > 0.01) { wx /= Math.max(1, wl); wz /= Math.max(1, wl); }
    const accel = this.onGround || this.flying ? 12 : 5;
    this.vel.x = damp(this.vel.x, wx * speed, accel, dt);
    this.vel.z = damp(this.vel.z, wz * speed, accel, dt);

    const flyPet = this.mount && this.mount.rec.fly && !G.inHouse; // no flying through the roof
    if (G.inHouse && this.flying) this.flying = false;
    if (!blocked && takeAction('jump')) {
      if (flyPet && !this.flying) { this.flying = true; this.vel.y = 8; sfx('whoosh'); G.state.stats.flights++; emit('fly'); }
      else if (this.onGround && !this.flying) { this.vel.y = JUMP_V; this.onGround = false; sfx('jump'); }
    }
    if (this.flying) {
      let vy = 0;
      if (input.jumpHeld) vy = 10;
      else if (input.descendHeld) vy = -10;
      this.vel.y = damp(this.vel.y, vy, 6, dt);
    } else {
      this.vel.y += GRAV * dt;
    }

    const prevX = this.pos.x, prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;
    if (this.flying && this.pos.y > 95) { this.pos.y = 95; this.vel.y = Math.min(0, this.vel.y); }

    const radius = this.mount ? 0.9 : 0.55;
    if (G.inHouse) G.house.resolve(this.pos, radius);
    else {
      G.world.resolve(this.pos, radius, 2.2);
      // deep water and world edge
      const dEdge = Math.hypot(this.pos.x, this.pos.z);
      if (!this.flying && heightAt(this.pos.x, this.pos.z) < WATER_Y - 1.4) { this.pos.x = prevX; this.pos.z = prevZ; }
      if (dEdge > 205) { this.pos.x *= 205 / dEdge; this.pos.z *= 205 / dEdge; }
    }
    const ground = G.inHouse ? G.house.floorY : G.world.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y <= ground) {
      if (!this.onGround && this.vel.y < -6) { sfx('land'); G.fx.burst(this.pos, 'dust', 6); }
      this.pos.y = ground;
      this.vel.y = Math.max(0, this.vel.y);
      this.onGround = true;
      if (this.flying && this.vel.y <= 0 && input.descendHeld) this.flying = false;
      if (this.flying && !input.jumpHeld && this.vel.y <= 0.1) this.flying = false;
    } else if (this.onGround && this.pos.y - ground < 0.45 && this.vel.y <= 0 && !this.flying) {
      this.pos.y = ground; // stick to slopes / steps down
    } else {
      this.onGround = false;
    }
    if (inWater) this.pos.y = Math.max(this.pos.y, heightAt(this.pos.x, this.pos.z));

    // facing
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.speedNow = hs;
    if (hs > 0.5) this.yaw = angleDamp(this.yaw, Math.atan2(this.vel.x, this.vel.z), 12, dt);

    // walked distance (for walk tasks / quests)
    const moved = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
    if (moved > 0 && moved < 3 && G.pets.length) {
      this.walked += moved;
      if (this.walked >= 10) { emit('walk', Math.floor(this.walked)); G.state.stats.walked += Math.floor(this.walked); this.walked -= Math.floor(this.walked); }
    }

    // fx: dust and splashes
    this.dustT -= dt;
    if (this.onGround && hs > 6 && this.dustT <= 0 && G.quality !== 'low' && !this.mount) {
      this.dustT = 0.22;
      G.fx.burst(this.pos, inWater ? 'splash' : 'dust', inWater ? 3 : 1);
    }
    if (inWater && !this.lastWater) { sfx('splash'); G.fx.burst(this.pos, 'splash', 12); }
    this.lastWater = inWater;

    // model
    const m = this.model;
    m.position.copy(this.pos);
    m.rotation.y = this.yaw;
    let state = 'idle', yOff = 0;
    if (this.mount) {
      state = 'sit';
      yOff = this.mount.seatHeight();
      m.position.y += yOff;
    } else if (this.board) {
      state = 'board';
      yOff = this.board.userData.hover ? 0.45 + Math.sin(performance.now() / 300) * 0.06 : 0.24;
      this.model.userData.P.body.position.y = yOff;
    }
    if (this.throwAnim > 0) { this.throwAnim -= dt; state = 'throw'; }
    animateAvatar(m, dt, { speed: hs / BASE_SPEED, air: !this.onGround && !this.mount && !this.flying, state, holding: !!this.toyModel });
    if (this.board && state === 'board') this.model.userData.P.body.position.y = yOff;
    m.visible = true;
  }

  updateCamera(dt) {
    const cam = G.camera;
    const sens = (G.state.settings.sens || 1) * 0.0055;
    if (!inputBlocked()) {
      this.camYaw -= input.camDX * sens;
      this.camPitch = clamp(this.camPitch + input.camDY * sens * 0.8, -0.15, 1.25);
      this.camDist = clamp(this.camDist + input.zoom * 1.6, G.inHouse ? 6 : 5, G.inHouse ? 22 : 34);
    }
    input.camDX = input.camDY = 0; input.zoom = 0;
    const tgtY = this.pos.y + (this.mount ? 2.2 + this.mount.seatHeight() * 0.5 : 2.0);
    const k = this.snapCam ? 1 : 1 - Math.exp(-14 * dt);
    this.camTarget.x = lerp(this.camTarget.x, this.pos.x, k);
    this.camTarget.y = lerp(this.camTarget.y, tgtY, 1 - Math.exp(-8 * dt));
    this.camTarget.z = lerp(this.camTarget.z, this.pos.z, k);
    if (this.snapCam) this.camTarget.y = tgtY;
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    let dist = this.camDist;
    const dx = Math.sin(this.camYaw) * cp, dy = sp, dz = Math.cos(this.camYaw) * cp;
    let wx = this.camTarget.x + dx * dist, wy = this.camTarget.y + dy * dist, wz = this.camTarget.z + dz * dist;
    if (!G.inHouse) {
      const f = G.world.raycast(this.camTarget.x, this.camTarget.y, this.camTarget.z, wx, wy, wz);
      if (f < 1) dist = Math.max(2.5, dist * f - 0.6);
      wx = this.camTarget.x + dx * dist; wy = this.camTarget.y + dy * dist; wz = this.camTarget.z + dz * dist;
      const gy = G.world.groundAt(wx, wz, wy) + 0.6;
      if (wy < gy) wy = gy;
      const wl = WATER_Y + 0.5;
      if (wy < wl) wy = wl;
    }
    if (this.snapCam) { this.camPos.set(wx, wy, wz); this.snapCam = false; }
    else {
      const kk = 1 - Math.exp(-18 * dt);
      this.camPos.x = lerp(this.camPos.x, wx, kk); this.camPos.y = lerp(this.camPos.y, wy, kk); this.camPos.z = lerp(this.camPos.z, wz, kk);
    }
    cam.position.copy(this.camPos);
    cam.lookAt(this.camTarget);
  }
}
