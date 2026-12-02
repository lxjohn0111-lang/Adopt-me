// A live pet (or egg) following the player around the world.
import * as THREE from 'three';
import { G, emit } from './ctx.js';
import { buildPet, animatePet } from '../models/pet.js';
import { buildEgg, animateEgg } from '../models/egg.js';
import { buildToy } from './player.js';
import { damp, angleDamp, rand } from '../util.js';
import { sfx } from '../audio.js';
import { WATER_Y, heightAt } from '../world/terrain.js';

export class PetEntity {
  constructor(rec, slot) {
    this.rec = rec;
    this.slot = slot;
    this.isEgg = !!rec.egg;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.tasks = [];
    this.nextTask = this.isEgg ? 3 : 6 + slot * 4;
    this.busy = null;          // { anim, t, dur, x, z, onDone }
    this.happyT = 0;
    this.wanderT = 0;
    this.wander = { x: 0, z: 0 };
    this.fetch = null;         // { phase, toy, target }
    this.riding = false;
    this.popT = 0;
    this.stuckT = 0;
    this.build();
    if (G.player) this.teleportNear(G.player.pos);
  }

  build() {
    if (this.model) G.scene.remove(this.model);
    this.model = this.isEgg ? buildEgg(this.rec.egg) : buildPet(this.rec);
    this.model.userData.entity = this;
    G.scene.add(this.model);
    this.model.position.copy(this.pos);
  }

  rebuild(celebrate) {
    this.build();
    if (celebrate) {
      this.popT = 0.6;
      G.fx.burst(this.pos, 'sparkle', 24, { spread: 1.5, color: '#ffe066' });
      G.fx.confetti(this.pos, 40);
      G.fx.ring(this.pos, '#ffd23f', 6);
    }
    if (this.riding) this.applyRideScale();
  }

  seatHeight() {
    const sp = this.model.userData.sp;
    if (!sp) return 1.2;
    return sp.t === 'blob' ? 1.45 : sp.t === 'bird' ? 1.4 : 1.3;
  }
  applyRideScale() {
    const bs = this.model.userData.baseScale || 1;
    this.model.scale.setScalar(this.riding ? 1.75 / bs : 1);
  }
  setRiding(on) {
    this.riding = on;
    this.applyRideScale();
  }

  teleportNear(p) {
    const a = Math.random() * Math.PI * 2;
    this.pos.set(p.x + Math.cos(a) * 2, p.y, p.z + Math.sin(a) * 2);
    if (!G.inHouse && G.world) this.pos.y = G.world.groundAt(this.pos.x, this.pos.z, p.y + 1);
    this.vel.set(0, 0, 0);
    if (this.model) this.model.position.copy(this.pos);
  }

  pat() {
    this.happyT = 1.3;
    sfx('pat');
    G.fx.burst(this.pos, 'hearts', 6);
    G.state.stats.pats++;
    emit('petpat', this);
  }

  doBusy(anim, dur, x, z, onDone) {
    this.busy = { anim, t: 0, dur, x, z, onDone };
  }

  feed(item) {
    // show a little treat in front of the pet that shrinks as it eats
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: item.use === 'thirsty' ? '#7fd8ff' : '#c98a4b' }));
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.15, 14), new THREE.MeshStandardMaterial({ color: item.use === 'thirsty' ? '#3aa7ff' : '#ff6b5a' }));
    const g = new THREE.Group(); g.add(bowl, m); m.position.y = 0.12;
    const fx = this.pos.x + Math.sin(this.yaw) * 0.8, fz = this.pos.z + Math.cos(this.yaw) * 0.8;
    g.position.set(fx, this.pos.y, fz);
    G.scene.add(g);
    sfx(item.use === 'thirsty' ? 'drink' : 'eat');
    this.doBusy('eat', 2.2, null, null, () => { G.scene.remove(g); });
    this.busy.prop = g;
  }

  cancelFetch() {
    if (this.fetch) { G.scene.remove(this.fetch.toy); this.fetch = null; }
  }

  // Stop whatever the pet is doing (used when riding, unequipping, teleporting).
  // A meal in progress finishes instantly so its task still completes.
  clearActivities() {
    this.cancelFetch();
    const b = this.busy;
    this.busy = null;
    if (b && b.prop) G.scene.remove(b.prop);
    if (b && b.onDone) { try { b.onDone(); } catch (e) { console.error(e); } }
  }

  startFetch(toyPos, toyId) {
    if (this.fetch || this.riding || this.hatched) return;
    const toy = buildToy(toyId);
    toy.position.copy(toyPos);
    G.scene.add(toy);
    this.fetch = { phase: 'run', toy, target: toyPos.clone(), t: 0 };
  }

  update(dt) {
    const pl = G.player;
    if (!pl) return;
    const m = this.model;
    let speed = 0, state = 'idle', fly = false;
    this.popT = Math.max(0, this.popT - dt);
    this.happyT = Math.max(0, this.happyT - dt);

    if (this.riding) {
      this.pos.copy(pl.pos);
      this.yaw = pl.yaw;
      speed = pl.speedNow / 9;
      fly = pl.flying;
    } else if (this.busy) {
      const b = this.busy;
      b.t += dt;
      if (b.x !== null && b.x !== undefined) {
        const dx = b.x - this.pos.x, dz = b.z - this.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.2) { this.pos.x += (dx / d) * Math.min(d, 6 * dt); this.pos.z += (dz / d) * Math.min(d, 6 * dt); speed = 0.6; this.yaw = angleDamp(this.yaw, Math.atan2(dx, dz), 10, dt); }
      }
      state = b.anim;
      if (b.prop && b.prop.children[1]) b.prop.children[1].scale.setScalar(Math.max(0.01, 1 - b.t / b.dur));
      if (b.anim === 'sleep' && Math.random() < dt * 1.5) G.fx.burst(this.pos, 'zzz', 1);
      if (b.anim === 'bath' && Math.random() < dt * 8) G.fx.burst(this.pos, 'bubbles', 1);
      if (b.t >= b.dur) { const fn = b.onDone; this.busy = null; if (fn) fn(); this.happyT = 1; }
      if (b.anim === 'bath') state = 'happy';
    } else if (this.fetch) {
      const f = this.fetch;
      f.t += dt;
      const tgt = f.phase === 'run' ? f.target : pl.pos;
      const dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz);
      const sp = 14;
      if (d > 0.7) {
        this.vel.x = damp(this.vel.x, (dx / d) * sp, 8, dt);
        this.vel.z = damp(this.vel.z, (dz / d) * sp, 8, dt);
        this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
        if (G.inHouse) G.house.resolve(this.pos, 0.4); else G.world.resolve(this.pos, 0.4, 1);
        this.yaw = angleDamp(this.yaw, Math.atan2(dx, dz), 12, dt);
        speed = 1.4;
      }
      if (f.phase === 'run' && (d < 0.9 || f.t > 6)) {
        f.phase = 'return'; f.t = 0;
        sfx('squeak');
      }
      if (f.phase === 'return') {
        // carry toy in mouth
        f.toy.position.set(this.pos.x + Math.sin(this.yaw) * 0.5, this.pos.y + 0.7, this.pos.z + Math.cos(this.yaw) * 0.5);
        if (d < 2.2 || f.t > 8) {
          G.scene.remove(f.toy);
          this.fetch = null;
          this.happyT = 1.2;
          G.fx.burst(this.pos, 'hearts', 5);
          emit('fetch', this);
          G.state.stats.fetches++;
        }
      }
    } else {
      // follow the player, staying behind at a slot offset
      const back = 2.4 + this.slot * 1.2, side = (this.slot % 2 ? -1 : 1) * (1.4 + this.slot * 0.4);
      const by = pl.yaw;
      let tx = pl.pos.x - Math.sin(by) * back + Math.cos(by) * side;
      let tz = pl.pos.z - Math.cos(by) * back - Math.sin(by) * side;
      const playerIdle = pl.speedNow < 0.5;
      if (playerIdle) {
        this.wanderT -= dt;
        if (this.wanderT <= 0) { this.wanderT = rand(3, 7); const a = Math.random() * Math.PI * 2, r = rand(0, 2.2); this.wander = { x: Math.cos(a) * r, z: Math.sin(a) * r }; }
        tx += this.wander.x; tz += this.wander.z;
      }
      const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
      if (d > (G.inHouse ? 25 : 45)) this.teleportNear(pl.pos);
      const maxSp = Math.max(9.5, pl.speedNow * 1.12) * (d > 8 ? 1.25 : 1);
      const want = d > 0.6 ? Math.min(maxSp, d * 3.2) : 0;
      const ux = d > 0.001 ? dx / d : 0, uz = d > 0.001 ? dz / d : 0;
      this.vel.x = damp(this.vel.x, ux * want, 7, dt);
      this.vel.z = damp(this.vel.z, uz * want, 7, dt);
      const ox = this.pos.x, oz = this.pos.z;
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      if (G.inHouse) G.house.resolve(this.pos, 0.4);
      else {
        G.world.resolve(this.pos, 0.4, 1);
        if (heightAt(this.pos.x, this.pos.z) < WATER_Y - 1.4) { this.pos.x = ox; this.pos.z = oz; }
      }
      const hs = Math.hypot(this.vel.x, this.vel.z);
      speed = hs / 9;
      const realMoved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
      if (hs > 2 && realMoved < hs * dt * 0.3 && d > 6) { this.stuckT += dt; if (this.stuckT > 1.5) { this.teleportNear(pl.pos); this.stuckT = 0; } } else this.stuckT = 0;
      if (hs > 0.4) this.yaw = angleDamp(this.yaw, Math.atan2(this.vel.x, this.vel.z), 9, dt);
      else if (playerIdle && d < 4) {
        // face the player when idle
        this.yaw = angleDamp(this.yaw, Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z), 3, dt);
        if (!this.isEgg && pl.speedNow < 0.1) this.idleT = (this.idleT || 0) + dt; else this.idleT = 0;
        if (this.idleT > 8) state = 'sit';
      } else this.idleT = 0;
    }
    if (!this.riding) {
      const g = G.inHouse ? G.house.floorY : G.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.8);
      this.pos.y = damp(this.pos.y, g, 20, dt);
      if (Math.abs(this.pos.y - g) > 3) this.pos.y = g;
    }
    if (this.happyT > 0 && state === 'idle') state = 'happy';
    if (!this.isEgg && this.rec.fly && pl.flying && this.riding) fly = true;

    m.position.copy(this.pos);
    m.rotation.y = this.yaw;
    if (this.popT > 0 && !this.riding) {
      const k = this.popT / 0.6;
      m.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.35);
    } else if (!this.riding) m.scale.setScalar(1);
    if (this.isEgg) animateEgg(m, dt, { speed, wobble: this.tasks.length ? 0.15 : 0 });
    else animatePet(m, dt, { speed, state, fly, jump: this.riding && !pl.onGround });
  }

  dispose() {
    G.scene.remove(this.model);
    this.cancelFetch();
    if (this.busy && this.busy.prop) G.scene.remove(this.busy.prop);
    this.busy = null;
  }
}
