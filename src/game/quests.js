// Daily login streak, daily quests, onboarding chain and the lucky wheel logic.
import { G, on, emit } from './ctx.js';
import { DAILY_POOL, DAILY_BONUS, ONBOARD, LOGIN_REWARDS, WHEEL_PRIZES } from '../data/quests.js';
import { dayKey, daysBetween, mulberry32 } from '../util.js';
import { grantReward, addCoins, addGems, checkAchievements } from './progress.js';
import { sfx } from '../audio.js';
import { setGuide } from './guide.js';
import { spawnTask } from './tasks.js';

const WHEEL_COOLDOWN = 3 * 3600 * 1000;

// Update the login streak for today (also when the game stays open past midnight).
export function touchLogin() {
  const s = G.state;
  const today = dayKey();
  if (s.daily.loginDay !== today) {
    const gap = s.daily.loginDay ? daysBetween(s.daily.loginDay, today) : 1;
    s.daily.streak = gap === 1 ? s.daily.streak + 1 : 1;
    s.daily.loginDay = today;
    s.stats.bestStreak = Math.max(s.stats.bestStreak || 0, s.daily.streak);
  }
}

export function initQuests() {
  touchLogin();
  rollDailyQuests();
  // hook events -> quest progress
  const bump = (ev, n = 1) => {
    if (G.state.daily.questDay !== dayKey()) rollDailyQuests();
    let changed = false;
    for (const q of G.state.daily.quests) {
      const def = DAILY_POOL.find((d) => d.id === q.id);
      if (!def || def.ev !== ev || q.done) continue;
      q.prog = Math.min(q.n, q.prog + n);
      if (q.prog >= q.n) { q.done = true; G.ui && G.ui.toast(`✅ Quest complete: ${q.text}`, { color: '#3fd17a', sub: 'Claim your reward in Quests' }); sfx('coins'); }
      changed = true;
    }
    if (changed) { G.ui && G.ui.refreshQuests(); G.ui && G.ui.refreshBadges(); }
  };
  on('task', () => bump('task'));
  on('task_camping', () => bump('task_camping'));
  on('task_beach', () => bump('task_beach'));
  on('feed', () => bump('feed'));
  on('fetch', () => bump('fetch'));
  on('walk', (m) => bump('walk', m));
  on('hatch', () => bump('hatch'));
  on('ageup', () => bump('ageup'));
  on('earn', (n) => bump('earn', n));
  on('spin', () => bump('spin'));
  on('gift', () => bump('gift'));
  on('buy', () => bump('buy'));
  on('petpat', () => bump('petpat'));

  // onboarding chain
  on('task', () => onboardCheck('task'));
  on('hatch', () => onboardCheck('hatch'));
  on('feed', () => onboardCheck('feed'));
  on('petpat', () => onboardCheck('pat'));
  on('visit', (z) => onboardCheck('visit', z));
  on('spin', () => onboardCheck('spin'));
  on('ageup', () => onboardCheck('ageup'));
  on('firsthatch', () => onboardCheck('firsthatch'));
}

export function rollDailyQuests() {
  const s = G.state;
  const today = dayKey();
  if (s.daily.questDay === today && s.daily.quests.length) return;
  const rng = mulberry32(parseInt(today.replace(/-/g, ''), 10) + (s.created % 1000));
  const pool = DAILY_POOL.slice();
  const quests = [];
  while (quests.length < 3 && pool.length) {
    const i = Math.floor(rng() * pool.length);
    const d = pool.splice(i, 1)[0];
    const n = d.n[Math.floor(rng() * d.n.length)];
    quests.push({ id: d.id, n, prog: 0, done: false, claimed: false, text: d.text.replace('{n}', n), coins: d.coins, gems: d.gems });
  }
  s.daily.questDay = today;
  s.daily.quests = quests;
  s.daily.bonusClaimed = false;
}

export function claimQuest(i) {
  const q = G.state.daily.quests[i];
  if (!q || !q.done || q.claimed) return;
  q.claimed = true;
  grantReward({ coins: q.coins, gems: q.gems });
  sfx('coins');
  G.ui && G.ui.refreshBadges();
}
export function claimDailyBonus() {
  const s = G.state;
  if (s.daily.bonusClaimed || !s.daily.quests.every((q) => q.claimed)) return false;
  s.daily.bonusClaimed = true;
  grantReward(DAILY_BONUS);
  sfx('levelup');
  G.fx.confetti(G.player.pos, 60);
  G.ui && G.ui.refreshBadges();
  return true;
}

// --- login calendar
export function loginClaimable() { return G.state.daily.claimedDay !== dayKey(); }
export function loginDayIndex() { touchLogin(); return (Math.max(1, G.state.daily.streak) - 1) % 7; }
export function claimLogin(double = false) {
  const s = G.state;
  touchLogin();
  if (!loginClaimable()) return null;
  s.daily.claimedDay = dayKey();
  const r = LOGIN_REWARDS[loginDayIndex()];
  const mult = double ? 2 : 1;
  const bundle = { ...r };
  if (bundle.coins) bundle.coins *= mult;
  if (bundle.gems) bundle.gems *= mult;
  if (bundle.n) bundle.n *= mult;
  const text = grantReward(bundle);
  if (double && r.egg) grantReward({ egg: r.egg });
  sfx('levelup');
  G.fx.confetti(G.player.pos, 50);
  checkAchievements();
  G.ui && G.ui.refreshBadges();
  return text;
}

// --- wheel
export function wheelReady() { return Date.now() >= (G.state.wheel.next || 0); }
export function wheelAdSpinsLeft() {
  const w = G.state.wheel;
  if (w.adDay !== dayKey()) { w.adDay = dayKey(); w.adSpins = 0; }
  return Math.max(0, 5 - w.adSpins);
}
export function spinWheel(viaAd) {
  const w = G.state.wheel;
  if (viaAd) { wheelAdSpinsLeft(); w.adSpins++; }
  else w.next = Date.now() + WHEEL_COOLDOWN;
  let total = 0;
  for (const p of WHEEL_PRIZES) total += p.w;
  let r = Math.random() * total, idx = 0;
  for (let i = 0; i < WHEEL_PRIZES.length; i++) { r -= WHEEL_PRIZES[i].w; if (r <= 0) { idx = i; break; } }
  G.state.stats.spins++;
  emit('spin');
  return idx;
}
export function grantWheel(idx) {
  const p = WHEEL_PRIZES[idx];
  return grantReward(p);
}

// --- onboarding
export function onboardStep() { return ONBOARD[G.state.onboard] || null; }
const FEED_STEP = ONBOARD.findIndex((o) => o.id === 'feed');
function skipToFeed() {
  G.state.onboard = Math.max(G.state.onboard, FEED_STEP);
  G.onboardHold = false;
}
export function onboardStart() {
  const s = G.state;
  if (G.cinematic) { setTimeout(onboardStart, 700); return; }
  G.onboardHold = false;
  if (s.onboard >= ONBOARD.length) { G.ui && G.ui.refreshQuests(); return; }
  let step = ONBOARD[s.onboard];
  // First two steps: the starter egg gets scripted tasks.
  if (step.id === 'egg1' || step.id === 'egg2') {
    const rec = s.eggs.find((e) => e.starter);
    if (!rec) { skipToFeed(); step = ONBOARD[s.onboard]; } // already hatched (e.g. "Hatch now")
    else if (!s.equipped.includes(rec.uid) && !G.equip(rec.uid)) { skipToFeed(); step = ONBOARD[s.onboard]; }
  }
  const egg = G.pets.find((p) => p.isEgg && p.rec.starter && !p.hatched);
  if (step.id === 'egg1' && egg) { G.onboardHold = true; if (!egg.tasks.length) spawnTask(egg, 'thirsty'); }
  if (step.id === 'egg2' && egg) { G.onboardHold = true; if (!egg.tasks.some((t) => t.type === 'bored')) spawnTask(egg, 'bored'); }
  if (step.id === 'feed') {
    const pet = G.pets.find((p) => !p.isEgg);
    if (pet && !pet.tasks.some((t) => t.type === 'hungry')) { spawnTask(pet, 'hungry'); }
    G.onboardHold = false;
    if (!(G.state.items.kibble > 0)) G.state.items.kibble = 2;
  }
  if (step.target && G.world.zones[step.target]) setGuide(G.world.zones[step.target], G.world.zones[step.target].name);
  G.ui && G.ui.refreshQuests();
}
function advance() {
  const s = G.state;
  const step = ONBOARD[s.onboard];
  if (!step) return;
  s.onboard++;
  grantReward({ coins: step.coins, gems: step.gems });
  sfx('coins');
  setGuide(null);
  G.ui && G.ui.onboardDone(step);
  if (s.onboard >= ONBOARD.length) { G.onboardHold = false; G.ui && G.ui.bigToast('Tutorial complete!', 'Daily quests unlocked — have fun! 🎉', '#3fd17a'); }
  setTimeout(onboardStart, 900);
  G.save();
}
function onboardCheck(ev, arg) {
  const step = onboardStep();
  if (!step) return;
  switch (step.id) {
    case 'egg1':
      if (ev === 'hatch') { skipToFeed(); setGuide(null); G.ui && G.ui.refreshQuests(); setTimeout(onboardStart, 900); }
      else if (ev === 'task') advance();
      break;
    case 'egg2': if (ev === 'firsthatch' || ev === 'hatch') advance(); break;
    case 'feed': if (ev === 'feed') advance(); break;
    case 'pat': if (ev === 'pat') advance(); break;
    case 'hatchery': if (ev === 'visit' && arg === 'hatchery') advance(); break;
    case 'home': if (ev === 'visit' && arg === 'home') advance(); break;
    case 'wheel': if (ev === 'spin') advance(); break;
    case 'grow': if (ev === 'ageup') advance(); break;
    default: break;
  }
}
// zone visits (called from the main loop when the player enters a zone)
const visited = new Set();
export function checkVisits() {
  const p = G.player.pos;
  if (G.inHouse) return;
  for (const id in G.world.zones) {
    const z = G.world.zones[id];
    const inside = Math.hypot(p.x - z.x, p.z - z.z) < (z.r || 4) + 1.5;
    if (inside && !visited.has(id)) { visited.add(id); emit('visit', id); G.state.visited[id] = true; }
    else if (!inside && visited.has(id) && Math.hypot(p.x - z.x, p.z - z.z) > (z.r || 4) + 8) visited.delete(id);
  }
}
export { addCoins, addGems };
