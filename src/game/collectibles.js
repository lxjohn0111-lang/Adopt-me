// Hidden Star Shards, timed Gift Drops and Sky Rings (for flying pets).
import * as THREE from 'three';
import { G, emit } from './ctx.js';
import { heightAt } from '../world/terrain.js';
import { glowTexture } from '../gfx/builder.js';
import { addCoins, addGems, giveItem, addEgg, checkAchievements } from './progress.js';
import { ITEMS } from '../data/items.js';
import { sfx } from '../audio.js';
import { setGuide, guideTarget } from './guide.js';
import { pick, rand } from '../util.js';

// [x, z, mode]  mode: g = ground, r = rooftop/top surface, number = absolute height
const SHARDS = [
  [34, 161, 'g'], [-14, 141, 'g'], [112, -13, 'g'], [70, -112, 'g'], [-98, 76, 'g'], [60, 82, 'g'], [-147, 0, 'g'],
  [-134, -33, 'g'], [-58, -118, 'g'], [128, 52, 'g'], [-128, 70, 'g'], [40, -120, 'g'], [-22, 102, 'g'], [92, 62, 'g'],
  [-100, -92, 'g'], [100, -62, 'g'], [-40, -96, 'g'], [22, -98, 'g'], [140, -22, 'g'], [-148, 42, 'g'], [4, 152, 'g'],
  [-70, -70, 'g'], [0, -66, 'r'], [0, 0, 8], [-12, -12, 11.5], [-82, -19, 'r'], [0, 60, 30], [-20.7, -49.9, 'r'], [90, 20, 22], [-60, 40, 26],
];

export class Collectibles {
  constructor(scene) {
    this.scene = scene;
    const geo = new THREE.OctahedronGeometry(0.55, 0);
    this.shardMat = new THREE.MeshBasicMaterial({ color: '#ffe66b' });
    const coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const spriteMat = new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe066', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.shards = [];
    SHARDS.forEach(([x, z, mode], i) => {
      const id = 's' + i;
      if (G.state.shards.includes(id)) return;
      let y;
      if (typeof mode === 'number') y = mode;
      else if (mode === 'r') y = G.world.groundAt(x, z, 300) + 1.3;
      else y = Math.max(heightAt(x, z), -0.4) + 1.3;
      const g = new THREE.Group();
      const m = new THREE.Mesh(geo, this.shardMat);
      m.scale.set(0.8, 1.2, 0.8);
      const c = new THREE.Mesh(geo, coreMat); c.scale.setScalar(0.35);
      const s = new THREE.Sprite(spriteMat); s.scale.setScalar(3.2);
      g.add(m, c, s);
      g.position.set(x, y, z);
      scene.add(g);
      this.shards.push({ id, g, m, y, x, z });
    });

    // gift drops
    this.gift = null;
    this.giftTimer = 45;
    // sky rings for fliers
    this.rings = [];
    const rg = new THREE.TorusGeometry(3.2, 0.35, 10, 32);
    const rm = new THREE.MeshBasicMaterial({ color: '#7dffd6', transparent: true, opacity: 0.85 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 70 + Math.sin(a * 3) * 25;
      const m = new THREE.Mesh(rg, rm.clone());
      m.position.set(Math.cos(a) * r, 30 + Math.sin(a * 2) * 12, Math.sin(a) * r);
      m.lookAt(Math.cos(a + 0.2) * r, m.position.y, Math.sin(a + 0.2) * r);
      scene.add(m);
      this.rings.push({ m, cd: 0, a });
    }
    G.collect = this;
  }

  spawnGift(near) {
    if (this.gift) this.removeGift();
    const zids = ['fountain', 'playground', 'beach', 'camp', 'farm', 'pond', 'trade', 'grotto', 'school', 'pizza', 'lighthouse'];
    const zid = near || pick(zids);
    const z = G.world.zones[zid];
    if (!z) return;
    let x = z.x, zz = z.z;
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2, r = rand(4, 10);
      x = z.x + Math.cos(a) * r; zz = z.z + Math.sin(a) * r;
      const p = { x, y: 0, z: zz };
      G.world.resolve(p, 1, 2);
      x = p.x; zz = p.z;
      if (heightAt(x, zz) > -0.4) break;
    }
    const g = new THREE.Group();
    const cols = ['#ff5a5a', '#3aa7ff', '#b46bff', '#3fd17a'];
    const c = pick(cols);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    box.position.y = 0.6;
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.25, 0.3), new THREE.MeshStandardMaterial({ color: '#ffd23f' }));
    rib1.position.y = 0.6;
    const rib2 = rib1.clone(); rib2.rotation.y = Math.PI / 2;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.3, 1.55), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    lid.position.y = 1.3;
    const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 16), new THREE.MeshStandardMaterial({ color: '#ffd23f' }));
    bow1.position.set(-0.25, 1.65, 0); bow1.rotation.y = Math.PI / 2;
    const bow2 = bow1.clone(); bow2.position.x = 0.25;
    const inner = new THREE.Group(); inner.add(box, rib1, rib2, lid, bow1, bow2);
    inner.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 15;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe066', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(5); glow.position.y = 1;
    g.add(inner, beam, glow);
    g.position.set(x, G.world.groundAt(x, zz, 5), zz);
    this.scene.add(g);
    this.gift = { g, inner, x, z: zz, life: 180, zone: z };
    G.ui && G.ui.toast(`🎁 A Gift Drop landed near ${z.name}!`, { color: '#ffd23f', sub: 'Tap to get directions', onClick: () => G.ui.navigateTo({ x, z: zz }, 'Gift Drop') });
    sfx('gift');
  }
  removeGift() {
    if (!this.gift) return;
    const gt = guideTarget();
    if (gt && Math.abs(gt.x - this.gift.x) < 0.01 && Math.abs(gt.z - this.gift.z) < 0.01) setGuide(null);
    this.scene.remove(this.gift.g);
    this.gift = null;
  }
  openGift() {
    const gp = new THREE.Vector3(this.gift.x, this.gift.g.position.y + 1, this.gift.z);
    this.removeGift();
    sfx('gift');
    G.fx.confetti(gp, 50);
    G.fx.burst(gp, 'stars', 12);
    G.state.stats.gifts++;
    emit('gift');
    const r = Math.random();
    let msg;
    if (r < 0.45) { const n = Math.round(rand(60, 220)); addCoins(n, { pos: gp }); msg = `🪙 ${n} coins`; }
    else if (r < 0.7) { const n = Math.round(rand(3, 6)); addGems(n, { pos: gp }); msg = `💎 ${n} gems`; }
    else if (r < 0.9) { const it = pick(['cookie', 'juice', 'cake', 'boba', 'apple', 'milk']); giveItem(it, 2); msg = `${ITEMS[it].icon} ${ITEMS[it].name} x2`; }
    else if (r < 0.97) { addEgg('sprout'); msg = '🥚 Sprout Egg!'; }
    else { giveItem('lucky', 1); msg = '🍀 Lucky Clover!'; }
    G.ui && G.ui.bigToast('Gift opened!', msg, '#ffd23f');
    checkAchievements();
    G.save();
  }

  update(dt, t) {
    const p = G.player.pos;
    for (const s of this.shards) {
      if (s.done) continue;
      s.m.rotation.y = t * 2;
      s.g.position.y = s.y + Math.sin(t * 2 + s.x) * 0.25;
      if (!G.inHouse && Math.hypot(p.x - s.x, p.z - s.z) < 1.8 && Math.abs(p.y + 1 - s.g.position.y) < 2.4) {
        s.done = true;
        this.scene.remove(s.g);
        G.state.shards.push(s.id);
        G.state.stats.shards = G.state.shards.length;
        addGems(5, { pos: s.g.position.clone() });
        sfx('gift');
        G.fx.burst(s.g.position, 'stars', 14);
        G.fx.ring(p, '#ffe066', 6);
        G.ui && G.ui.bigToast('Star Shard found!', `${G.state.shards.length} / ${SHARDS.length}  •  +5 💎`, '#ffe066');
        emit('shard');
        checkAchievements();
        G.save();
      }
    }
    // gift drops
    if (!G.inHouse) {
      this.giftTimer -= dt;
      if (this.giftTimer <= 0 && !this.gift) { this.giftTimer = rand(150, 230); this.spawnGift(); }
    }
    if (this.gift) {
      const g = this.gift;
      g.life -= dt;
      g.inner.rotation.y = t * 1.2;
      g.inner.position.y = Math.abs(Math.sin(t * 3)) * 0.3;
      if (g.life <= 0) this.removeGift();
      else if (!G.inHouse && Math.hypot(p.x - g.x, p.z - g.z) < 2.4) this.openGift();
    }
    // sky rings
    for (const r of this.rings) {
      r.cd = Math.max(0, r.cd - dt);
      r.m.material.opacity = r.cd > 0 ? 0.15 : 0.55 + Math.sin(t * 3 + r.a * 5) * 0.25;
      r.m.rotation.z = t * 0.5;
      if (r.cd <= 0 && G.player.flying) {
        const d = r.m.position.distanceTo(p.clone().setY(p.y + 1));
        if (d < 4) {
          r.cd = 45;
          addCoins(20, { pos: r.m.position.clone(), boostable: true });
          G.state.stats.rings++;
          sfx('ring');
          G.fx.burst(r.m.position, 'sparkle', 16, { color: '#7dffd6', spread: 3 });
          checkAchievements();
        }
      }
    }
  }
  get shardTotal() { return SHARDS.length; }
}
