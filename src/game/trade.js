// NPC trading: three traders with rotating stock and different "personalities".
import { G, emit } from './ctx.js';
import { SPECIES_LIST, petValue } from '../data/pets.js';
import { newPetRecord, discover, checkAchievements } from './progress.js';
import { mulberry32 } from '../util.js';

const REFRESH = 15 * 60 * 1000;
export const TRADER_MOOD = [
  { greed: 0.88, line: "I'm feeling generous today!" },
  { greed: 1.0, line: 'Fair trades only, friend.' },
  { greed: 1.15, line: "I drive a hard bargain... but I've got the rare stuff." },
];

function genStock(seed, i) {
  const rng = mulberry32(seed + i * 977);
  const w = i === 2 ? { C: 5, U: 20, R: 35, V: 26, L: 14 } : { C: 18, U: 30, R: 28, V: 16, L: 8 };
  const out = [];
  for (let k = 0; k < 3; k++) {
    let total = 0; for (const r in w) total += w[r];
    let x = rng() * total, rar = 'C';
    for (const r in w) { x -= w[r]; if (x <= 0) { rar = r; break; } }
    const pool = SPECIES_LIST.filter((s) => s.r === rar);
    const sp = pool[Math.floor(rng() * pool.length)];
    out.push({ ...newPetRecord(sp.id), age: Math.floor(rng() * 6), glow: rng() < 0.07 ? 1 : 0, ride: rng() < 0.1, fly: rng() < 0.08 });
  }
  return out;
}

export function ensureTraders(force = false) {
  const t = G.state.trade;
  if (force || !t.traders.length || Date.now() > t.refreshAt) {
    const seed = Math.floor(Date.now() / 1000);
    t.traders = [0, 1, 2].map((i) => genStock(seed, i));
    t.refreshAt = Date.now() + REFRESH;
  }
  if (G.npcs) t.traders.forEach((stock, i) => G.npcs.setTraderDisplay(i, stock[0] || null));
  return t.traders;
}

export function evaluate(traderIdx, wantUid, giveUids) {
  const stock = G.state.trade.traders[traderIdx] || [];
  const want = stock.find((p) => p.uid === wantUid);
  if (!want) return { ok: false, ratio: 0, wantV: 0, giveV: 0 };
  const wantV = petValue(want) * TRADER_MOOD[traderIdx].greed;
  const giveV = giveUids.map((u) => G.state.pets.find((p) => p.uid === u)).filter(Boolean).reduce((a, p) => a + petValue(p), 0);
  return { ok: giveV >= wantV, ratio: wantV ? giveV / wantV : 0, wantV, giveV };
}

export function doTrade(traderIdx, wantUid, giveUids) {
  const ev = evaluate(traderIdx, wantUid, giveUids);
  if (!ev.ok) return false;
  const s = G.state;
  const stock = s.trade.traders[traderIdx];
  const want = stock.find((p) => p.uid === wantUid);
  const gives = giveUids.map((u) => s.pets.find((p) => p.uid === u)).filter(Boolean);
  // remove given pets
  s.pets = s.pets.filter((p) => !giveUids.includes(p.uid));
  s.equipped = s.equipped.filter((u) => !giveUids.includes(u));
  // trader keeps your pets in their stock (so you can even buy them back)
  stock.splice(stock.indexOf(want), 1, ...gives.slice(0, 1));
  s.pets.push(want);
  s.stats.trades++;
  discover(want.sp, want.glow);
  emit('trade');
  checkAchievements();
  G.rebuildPets();
  ensureTraders();
  return want;
}
