// Persistent player state. Stored through the CrazyGames Data module
// (cloud-synced for logged-in players) with a localStorage fallback.
import { sdk } from './sdk.js';
import { uid, dayKey } from './util.js';
import { STARTER_FURNITURE } from './data/items.js';

const KEY = 'pawtopia_save_v1';
const NAMES_A = ['Sunny', 'Mochi', 'Pip', 'Coco', 'Biscuit', 'Maple', 'Pebble', 'Nova', 'Jelly', 'Clover', 'Peach', 'Sprout', 'Bubbles', 'Ziggy'];
const NAMES_B = ['Paws', 'Star', 'Bean', 'Puff', 'Hop', 'Boots', 'Muffin', 'Whisk', 'Dash', 'Fluff'];

export function defaultState() {
  const starterEgg = { uid: uid(), egg: 'sprout', prog: 0, need: 2, starter: true };
  return {
    v: 1,
    name: NAMES_A[Math.floor(Math.random() * NAMES_A.length)] + NAMES_B[Math.floor(Math.random() * NAMES_B.length)] + Math.floor(Math.random() * 90 + 10),
    coins: 200,
    gems: 10,
    level: 1,
    xp: 0,
    created: Date.now(),
    lastSeen: Date.now(),
    playTime: 0,
    pets: [],
    eggs: [starterEgg],
    equipped: [starterEgg.uid],
    items: { kibble: 3, water: 3, ball: 1 },
    gear: {},
    activeGear: null,
    heldToy: null,
    hats: { owned: [], player: null },
    avatar: { skin: '#ffd9b8', hair: 'short', hairColor: '#5a3a22', shirt: '#3aa7ff', pants: '#3d4a6b' },
    furniture: { bed: 0, bath: 0 },
    house: {
      tier: 0, wall: 'w0', floor: 'f0', wallsOwned: ['w0'], floorsOwned: ['f0'],
      placed: STARTER_FURNITURE.map((f) => ({ ...f, uid: uid() })),
    },
    stats: {
      tasks: 0, hatched: 0, coinsEarned: 0, trades: 0, fused: 0, prism: 0, walked: 0, shards: 0, ageups: 0,
      spins: 0, gifts: 0, feeds: 0, legendary: 0, majestic: 0, species: 0, placed: 0, bestStreak: 0,
      flights: 0, rings: 0, pats: 0, fetches: 0,
    },
    discovered: {},
    shards: [],
    achievements: {},
    daily: { loginDay: '', streak: 0, claimedDay: '', questDay: '', quests: [], bonusClaimed: false },
    wheel: { next: 0, adSpins: 0, adDay: '' },
    boosts: { coin2x: 0 },
    luckyNext: false,
    onboard: 0,
    trade: { refreshAt: 0, traders: [] },
    settings: { music: 0.5, sfx: 0.8, quality: 'auto', sens: 1 },
    ads: { day: '', gems: 0 },
    visited: {},
    firstHatch: false,
  };
}

// Fill missing keys after loading an older save
function migrate(s) {
  const d = defaultState();
  for (const k in d) {
    if (s[k] === undefined) s[k] = d[k];
    else if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && s[k] && typeof s[k] === 'object') {
      for (const k2 in d[k]) if (s[k][k2] === undefined) s[k][k2] = d[k][k2];
    }
  }
  return s;
}

export async function loadState(hot) {
  // state handed back by the artifact host after a live republish
  if (hot && hot.v) return { state: migrate(JSON.parse(JSON.stringify(hot))), fresh: false };
  try {
    const raw = await sdk.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.v) return { state: migrate(parsed), fresh: false };
    }
  } catch (e) { console.warn('save load failed', e); }
  return { state: defaultState(), fresh: true };
}

let lastJson = '';
export function saveState(state) {
  try {
    state.lastSeen = Date.now();
    const json = JSON.stringify(state);
    if (json === lastJson) return;
    lastJson = json;
    sdk.setItem(KEY, json);
  } catch (e) { console.warn('save failed', e); }
}

export function wipeState() {
  sdk.removeItem(KEY);
}

export { dayKey };
