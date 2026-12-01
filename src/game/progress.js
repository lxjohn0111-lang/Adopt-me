// Economy, XP/levels, pet growth, discovery and achievements.
import { G, emit } from './ctx.js';
import { sfx } from '../audio.js';
import { sdk } from '../sdk.js';
import { SPECIES, SPECIES_LIST, AGES, tasksForStage, EGGS, petDisplayName } from '../data/pets.js';
import { ITEMS } from '../data/items.js';
import { ACHIEVEMENTS, LEVEL_UNLOCKS, xpForLevel, petSlots } from '../data/quests.js';
import { uid } from '../util.js';

export function coinBoostActive() { return G.state.boosts.coin2x > Date.now(); }

export function addCoins(n, src = {}) {
  const s = G.state;
  let amt = Math.round(n);
  if (src.boostable && coinBoostActive()) amt *= 2;
  s.coins += amt;
  s.stats.coinsEarned += amt;
  emit('earn', amt);
  if (src.pos && G.ui) G.ui.coinFly(src.pos, 'coins', amt);
  else if (G.ui) G.ui.refreshHUD();
  checkAchievements();
  return amt;
}

export function addGems(n, src = {}) {
  G.state.gems += n;
  if (src.pos && G.ui) G.ui.coinFly(src.pos, 'gems', n);
  else if (G.ui) G.ui.refreshHUD();
}

export function canAfford(cur, n) { return (cur === 'gems' ? G.state.gems : G.state.coins) >= n; }
export function spend(cur, n) {
  const s = G.state;
  if (cur === 'gems') { if (s.gems < n) return false; s.gems -= n; }
  else { if (s.coins < n) return false; s.coins -= n; }
  G.ui && G.ui.refreshHUD();
  return true;
}

export function addXP(n) {
  const s = G.state;
  s.xp += Math.round(n);
  let leveled = false;
  while (s.xp >= xpForLevel(s.level)) {
    s.xp -= xpForLevel(s.level);
    s.level++;
    leveled = true;
    const coins = 100 + s.level * 40, gems = 5;
    s.coins += coins; s.gems += gems;
    const unlock = LEVEL_UNLOCKS[s.level];
    G.ui && G.ui.levelUp(s.level, coins, gems, unlock);
    sfx('levelup');
    sdk.happytime();
    if (G.player) { G.fx.confetti(G.player.pos, 80); G.fx.ring(G.player.pos, '#ffd23f', 10); }
    emit('levelup', s.level);
  }
  if (leveled) {
    // new pet slots may have opened
    G.state.slots = petSlots(s.level);
  }
  G.ui && G.ui.refreshHUD();
}

export function findRec(id) {
  return G.state.pets.find((p) => p.uid === id) || G.state.eggs.find((e) => e.uid === id) || null;
}
export function isEggRec(r) { return !!(r && r.egg); }

export function newPetRecord(sp, extra = {}) {
  return { uid: uid(), sp, name: '', age: 0, xp: 0, glow: 0, ride: false, fly: false, acc: null, born: Date.now(), ...extra };
}

export function addEgg(eggId) {
  const e = { uid: uid(), egg: eggId, prog: 0, need: EGGS[eggId].tasks };
  G.state.eggs.push(e);
  return e;
}

export function giveItem(id, n = 1) {
  G.state.items[id] = (G.state.items[id] || 0) + n;
}

export function discover(sp, glow = 0) {
  const d = G.state.discovered;
  if (!d[sp]) d[sp] = { n: 0, glow: 0, first: Date.now() };
  d[sp].n++;
  d[sp].glow = Math.max(d[sp].glow, glow);
  G.state.stats.species = Object.keys(d).length;
  checkAchievements();
}

// Grow a pet by `points` task-units. Handles age-ups + celebrations.
export function growPet(rec, points, ent) {
  if (!rec || rec.egg) return;
  if (rec.age >= AGES.length - 1) { rec.xp = 0; return; }
  rec.xp += points;
  let up = false;
  while (rec.age < AGES.length - 1 && rec.xp >= tasksForStage(rec.sp, rec.age)) {
    rec.xp -= tasksForStage(rec.sp, rec.age);
    rec.age++;
    up = true;
    G.state.stats.ageups++;
    emit('ageup', rec);
    if (rec.age === AGES.length - 1) { G.state.stats.majestic++; rec.xp = 0; }
  }
  if (up) {
    sfx('ageup');
    addXP(15);
    if (ent) ent.rebuild(true);
    G.ui && G.ui.bigToast(`${petDisplayName(rec)} grew up!`, `Now ${AGES[rec.age]} ✨`, '#ffd23f');
    checkAchievements();
  }
  G.ui && G.ui.refreshPets();
}

// Generic reward bundle: {coins, gems, item, n, egg}
export function grantReward(r, pos) {
  const out = [];
  if (r.coins) { addCoins(r.coins, { pos }); out.push(`🪙 ${r.coins}`); }
  if (r.gems) { addGems(r.gems, { pos }); out.push(`💎 ${r.gems}`); }
  if (r.item) { giveItem(r.item, r.n || 1); out.push(`${ITEMS[r.item].icon} ${ITEMS[r.item].name}${(r.n || 1) > 1 ? ' x' + r.n : ''}`); }
  if (r.egg) { addEgg(r.egg); out.push(`🥚 ${EGGS[r.egg].name}`); }
  G.ui && G.ui.refreshHUD();
  return out.join('  ');
}

export function achievementProgress(a) {
  const s = G.state.stats;
  return Math.min(a.n, s[a.stat] || 0);
}
export function checkAchievements() {
  const st = G.state;
  if (!st) return;
  st.stats.species = Object.keys(st.discovered).length;
  st.stats.shards = st.shards.length;
  for (const a of ACHIEVEMENTS) {
    if (st.achievements[a.id]) continue;
    if ((st.stats[a.stat] || 0) >= a.n) {
      st.achievements[a.id] = 'done';
      G.ui && G.ui.toast(`🏆 Achievement: ${a.name}`, { sub: `Claim ${a.gems} 💎 in Quests`, color: '#ffd23f' });
      G.ui && G.ui.refreshBadges();
    }
  }
}
export function claimAchievement(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || G.state.achievements[id] !== 'done') return false;
  G.state.achievements[id] = 'claimed';
  addGems(a.gems);
  sfx('coins');
  G.ui && G.ui.refreshBadges();
  return true;
}

export function speciesCount() { return SPECIES_LIST.length; }
export { SPECIES };
