// Proximity prompts ("Press E to ...") for shops, traders, doors and machines.
import { G } from './ctx.js';
import { takeAction } from './input.js';
import { emit } from './ctx.js';
import { sfx } from '../audio.js';

let world = [];
export function initInteract() {
  const Z = G.world.zones;
  const add = (zid, label, icon, use, r) => { const z = Z[zid]; if (z) world.push({ get x() { return Z[zid].x; }, get z() { return Z[zid].z; }, r: r || z.r || 4, label, icon, use }); };
  add('hatchery', 'Buy Eggs', '🥚', () => G.ui.open('eggs'));
  add('market', 'Shop at Pet Mart', '🛒', () => G.ui.open('market'));
  add('furniture', 'Shop Furniture', '🛋️', () => G.ui.open('furniture'));
  add('hats', 'Hats & Style', '🎩', () => G.ui.open('hats'), 5);
  add('wheel', 'Spin the Lucky Wheel', '🎡', () => G.ui.open('wheel'));
  add('grotto', 'Glow Fusion', '✨', () => G.ui.open('grotto'));
  add('home', 'Enter your House', '🏠', () => G.house.enter(), 3.8);
  ['Tilly', 'Sam', 'Dot'].forEach((n, i) => add('trader' + i, `Trade with ${n}`, '🤝', () => G.ui.open('trade', i)));
  world.push({ x: 10, z: 12, r: 3.5, label: 'Daily Quests Board', icon: '📋', use: () => G.ui.open('quests') });
}

export function updateInteract() {
  const p = G.player.pos;
  let best = null, bd = 1e9;
  if (G.inHouse) {
    const e = G.house.exitPos;
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d < 2.6 && !G.buildMode) best = { label: 'Leave House', icon: '🚪', use: () => G.house.exit() };
  } else {
    for (const it of world) {
      const d = Math.hypot(p.x - it.x, p.z - it.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
  }
  G.prompt = best;
  if (takeAction('interact') && best && !G.modalCount && !G.cinematic) {
    sfx('click');
    best.use();
    if (best.label === 'Buy Eggs') emit('visit', 'hatchery');
  }
}
