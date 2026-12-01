// Pet species, eggs, rarities and growth constants.
// Every pet model is generated procedurally from these parameters.

export const RARITY = {
  C: { key: 'C', name: 'Common', color: '#9aa7ba', value: 1, order: 0 },
  U: { key: 'U', name: 'Uncommon', color: '#4ccd5a', value: 2, order: 1 },
  R: { key: 'R', name: 'Rare', color: '#3b9dff', value: 5, order: 2 },
  V: { key: 'V', name: 'Ultra-Rare', color: '#b45cff', value: 12, order: 3 },
  L: { key: 'L', name: 'Legendary', color: '#ffad1f', value: 35, order: 4 },
};
export const RARITY_ORDER = ['C', 'U', 'R', 'V', 'L'];

export const AGES = ['Baby', 'Little', 'Junior', 'Teen', 'Grown', 'Majestic'];
export const AGE_TASKS = [3, 5, 7, 9, 12];          // tasks needed to reach the next stage
export const GLOW_NAMES = ['', 'Glow', 'Prism'];
export const AGE_SCALE = [0.7, 0.78, 0.86, 0.94, 1.02, 1.1];
export const AGE_HEAD = [1.3, 1.22, 1.14, 1.07, 1.02, 1.0];

export function tasksForStage(sp, stage) {
  const r = SPECIES[sp] ? SPECIES[sp].r : 'C';
  const mult = r === 'L' ? 1.25 : r === 'V' ? 1.12 : 1;
  return Math.round(AGE_TASKS[stage] * mult);
}

// t: template (quad | bird | blob)
// b body, l light/belly, a accent, n nose, g glow color
// ears, tail, snout: shape keys understood by models/pet.js
// x: extra features
const S = (id, name, egg, r, t, c, o = {}) => ({ id, name, egg, r, t, ...c, ...o });

export const SPECIES_LIST = [
  // ---------------- Sprout Egg
  S('puppy', 'Puppy', 'sprout', 'C', 'quad', { b: '#e0a86a', l: '#fbe6cc', a: '#8a5a32', n: '#2b1d14', g: '#4fe3ff' }, { ears: 'floppy', tail: 'wag', snout: 'dog' }),
  S('kitten', 'Kitten', 'sprout', 'C', 'quad', { b: '#a3abb5', l: '#f1f3f5', a: '#626a74', n: '#ff8fa8', g: '#ff73e6' }, { ears: 'cat', tail: 'long', snout: 'cat', x: ['stripes', 'whiskers'] }),
  S('bunny', 'Bunny', 'sprout', 'U', 'quad', { b: '#f7f1ea', l: '#ffffff', a: '#ffb6cb', n: '#ff8fa8', g: '#ff8ad8' }, { ears: 'bunny', tail: 'puff', snout: 'cat', size: 0.88 }),
  S('chick', 'Chick', 'sprout', 'U', 'bird', { b: '#ffe14d', l: '#fff4b0', a: '#ff9a1f', n: '#ff9a1f', g: '#fff25a' }, { tail: 'feather', x: ['crest'], size: 0.82 }),
  S('hamster', 'Hamster', 'sprout', 'U', 'blob', { b: '#f2b36b', l: '#fff1de', a: '#d98c4a', n: '#ff8fa8', g: '#ffd05a' }, { ears: 'round', x: ['bigcheeks'], size: 0.8 }),
  S('fox', 'Fox', 'sprout', 'R', 'quad', { b: '#ff8a3d', l: '#fff3e6', a: '#3b2a22', n: '#2b1d14', g: '#ff5f3d' }, { ears: 'pointy', tail: 'fluffy', snout: 'long', x: ['socks'] }),
  S('piglet', 'Piglet', 'sprout', 'R', 'quad', { b: '#ffb3c2', l: '#ffd4de', a: '#ff8aa3', n: '#e0607e', g: '#ff6fb0' }, { ears: 'small', tail: 'curly', snout: 'pig' }),
  S('raccoon', 'Raccoon', 'sprout', 'V', 'quad', { b: '#8e8f99', l: '#dcdce2', a: '#3a3a46', n: '#1d1a24', g: '#6dffb0' }, { ears: 'round', tail: 'ringed', snout: 'long', x: ['mask', 'socks'] }),
  S('redpanda', 'Red Panda', 'sprout', 'V', 'quad', { b: '#d9572b', l: '#f7e7d6', a: '#3b2016', n: '#1d1410', g: '#ffb347' }, { ears: 'round', tail: 'ringed', snout: 'bear', x: ['socks', 'facemask'] }),
  S('cloudlamb', 'Cloud Lamb', 'sprout', 'L', 'quad', { b: '#ffffff', l: '#ffffff', a: '#bfe3ff', n: '#ff9fb8', g: '#9fe6ff' }, { ears: 'floppy', tail: 'puff', snout: 'cat', x: ['fluff', 'halo'] }),

  // ---------------- Meadow Egg
  S('mouse', 'Mouse', 'meadow', 'C', 'quad', { b: '#c7b9ad', l: '#f3ebe4', a: '#ffb3c2', n: '#ff8fa8', g: '#ffe36b' }, { ears: 'mouse', tail: 'thin', snout: 'cat', size: 0.72, x: ['whiskers'] }),
  S('duckling', 'Duckling', 'meadow', 'C', 'bird', { b: '#ffe36e', l: '#fff6c2', a: '#ff9b21', n: '#ff9b21', g: '#fff36b' }, { tail: 'feather', beak: 'duck', size: 0.85 }),
  S('frog', 'Frog', 'meadow', 'U', 'blob', { b: '#6fd36a', l: '#dcf7ad', a: '#3d9c44', n: '#2b4a2b', g: '#c4ff4a' }, { x: ['frogeyes', 'spots'], size: 0.85 }),
  S('hedgehog', 'Hedgehog', 'meadow', 'U', 'blob', { b: '#a8805c', l: '#f6dcc0', a: '#6e4f36', n: '#1d1410', g: '#ffb35a' }, { ears: 'round', x: ['spines'], size: 0.82 }),
  S('fawn', 'Fawn', 'meadow', 'R', 'quad', { b: '#c98a4b', l: '#fff0dc', a: '#ffffff', n: '#2b1d14', g: '#ffd36b' }, { ears: 'bigpointy', tail: 'stub', snout: 'long', x: ['spots'] }),
  S('owl', 'Owl', 'meadow', 'R', 'bird', { b: '#9b7653', l: '#ead6b8', a: '#ffb02e', n: '#ffb02e', g: '#b7ff5a' }, { tail: 'feather', x: ['tufts', 'owleyes'] }),
  S('wolf', 'Wolf', 'meadow', 'V', 'quad', { b: '#7c8796', l: '#e2e8ef', a: '#4b5361', n: '#1d1a24', g: '#5fb1ff' }, { ears: 'pointy', tail: 'fluffy', snout: 'long', size: 1.1 }),
  S('koala', 'Koala', 'meadow', 'V', 'quad', { b: '#9ea4ab', l: '#eceef0', a: '#ffffff', n: '#2e2a33', g: '#9cff8a' }, { ears: 'fluffyround', tail: 'stub', snout: 'koala' }),
  S('unicorn', 'Petal Unicorn', 'meadow', 'L', 'quad', { b: '#fff7fb', l: '#ffffff', a: '#ff8fd0', n: '#ffb3d0', g: '#ff6fe8' }, { ears: 'pointy', tail: 'mane', snout: 'long', x: ['horn', 'mane'], size: 1.08 }),

  // ---------------- Ocean Egg
  S('penguin', 'Penguin', 'ocean', 'C', 'bird', { b: '#2d3240', l: '#ffffff', a: '#ffb02e', n: '#ffb02e', g: '#5fe3ff' }, { tail: 'stub', x: ['flippers'] }),
  S('seal', 'Seal Pup', 'ocean', 'C', 'blob', { b: '#b8c4cf', l: '#eaf0f5', a: '#8796a3', n: '#2a2f38', g: '#7fe3ff' }, { x: ['flippers', 'whiskers'], size: 0.9 }),
  S('otter', 'Otter', 'ocean', 'U', 'quad', { b: '#8b5e3c', l: '#dcbb96', a: '#5c3c25', n: '#2a1d14', g: '#ffb35a' }, { ears: 'small', tail: 'thick', snout: 'bear', x: ['whiskers'] }),
  S('turtle', 'Turtle', 'ocean', 'U', 'quad', { b: '#8bd36b', l: '#d9f5b8', a: '#4f9a3c', n: '#2a3d22', g: '#56ffa0' }, { ears: 'none', tail: 'stub', snout: 'flat', x: ['shell'], size: 0.9 }),
  S('axolotl', 'Axolotl', 'ocean', 'R', 'quad', { b: '#ffb3d1', l: '#ffd9e8', a: '#ff5c9d', n: '#d44a7d', g: '#ff5cf0' }, { ears: 'none', tail: 'fin', snout: 'flat', x: ['gills'] }),
  S('puffin', 'Puffin', 'ocean', 'R', 'bird', { b: '#262a33', l: '#ffffff', a: '#ff6a2b', n: '#ff6a2b', g: '#ff8f4a' }, { tail: 'feather', beak: 'big' }),
  S('jelly', 'Jellyfish', 'ocean', 'V', 'blob', { b: '#c9a6ff', l: '#efe2ff', a: '#ff9ce6', n: '#8b6bd6', g: '#e07dff' }, { x: ['tentacles', 'glass'], hover: true }),
  S('orca', 'Orca', 'ocean', 'V', 'blob', { b: '#1f2430', l: '#ffffff', a: '#1f2430', n: '#11141b', g: '#5fd9ff' }, { x: ['backfin', 'flippers', 'tailfin'], size: 1.05 }),
  S('tidedragon', 'Tide Dragon', 'ocean', 'L', 'quad', { b: '#3fb6e8', l: '#c8f1ff', a: '#1d6fb0', n: '#12466f', g: '#3dfff2' }, { ears: 'fins', tail: 'dragon', snout: 'long', x: ['horns', 'spikes', 'batwings'], size: 1.12 }),

  // ---------------- Jungle Egg
  S('monkey', 'Monkey', 'jungle', 'C', 'quad', { b: '#8a5a36', l: '#f0cfa5', a: '#f0cfa5', n: '#3a2518', g: '#ffcf4a' }, { ears: 'side', tail: 'thin', snout: 'flat', x: ['facemask'] }),
  S('gecko', 'Gecko', 'jungle', 'C', 'quad', { b: '#9be15d', l: '#e5ffb8', a: '#ff9f43', n: '#3d6b1f', g: '#d4ff4a' }, { ears: 'none', tail: 'thin', snout: 'flat', x: ['spots'], size: 0.78 }),
  S('toucan', 'Toucan', 'jungle', 'U', 'bird', { b: '#1e1e28', l: '#fff2b3', a: '#ff8a00', n: '#ff8a00', g: '#ffb52e' }, { tail: 'feather', beak: 'toucan' }),
  S('sloth', 'Sloth', 'jungle', 'U', 'quad', { b: '#a88b6e', l: '#efe3d3', a: '#5e4632', n: '#2a1d14', g: '#b8ff8a' }, { ears: 'none', tail: 'stub', snout: 'flat', x: ['slothmask'] }),
  S('tiger', 'Tiger Cub', 'jungle', 'R', 'quad', { b: '#ff9b2f', l: '#fff3e2', a: '#2a1d18', n: '#ff8fa8', g: '#ff7a2f' }, { ears: 'round', tail: 'long', snout: 'cat', x: ['stripes', 'whiskers'] }),
  S('chameleon', 'Chameleon', 'jungle', 'R', 'quad', { b: '#3ccf8e', l: '#c2ffe0', a: '#ffd23f', n: '#1f6b47', g: '#4affc9' }, { ears: 'none', tail: 'curl', snout: 'flat', x: ['crest', 'colorshift'], size: 0.85 }),
  S('panther', 'Panther', 'jungle', 'V', 'quad', { b: '#2a2735', l: '#3d384b', a: '#1a1822', n: '#141219', g: '#c36bff' }, { ears: 'round', tail: 'long', snout: 'cat', eyes: '#ffd84a', size: 1.08 }),
  S('peacock', 'Peacock', 'jungle', 'V', 'bird', { b: '#2a7de1', l: '#34c7a8', a: '#ffd23f', n: '#3a3a3a', g: '#3affd8' }, { tail: 'fan', x: ['crest'] }),
  S('sunlion', 'Sun Lion', 'jungle', 'L', 'quad', { b: '#ffc94a', l: '#fff1c9', a: '#ff7b1c', n: '#6b3a1c', g: '#ffd23f' }, { ears: 'round', tail: 'tuft', snout: 'bear', x: ['bigmane', 'sunhalo'], size: 1.15 }),

  // ---------------- Frost Egg
  S('snowbunny', 'Snow Bunny', 'frost', 'C', 'quad', { b: '#ffffff', l: '#ffffff', a: '#a8dcff', n: '#ff9fb8', g: '#8fe0ff' }, { ears: 'bunny', tail: 'puff', snout: 'cat', size: 0.86 }),
  S('husky', 'Husky Pup', 'frost', 'C', 'quad', { b: '#7f8fa3', l: '#ffffff', a: '#ffffff', n: '#1d1a24', g: '#57c8ff' }, { ears: 'pointy', tail: 'fluffy', snout: 'dog', x: ['facemask'] }),
  S('arcticfox', 'Arctic Fox', 'frost', 'U', 'quad', { b: '#f4f9ff', l: '#ffffff', a: '#bfe9ff', n: '#2a2f38', g: '#7ff0ff' }, { ears: 'pointy', tail: 'fluffy', snout: 'long' }),
  S('snowowl', 'Snowy Owl', 'frost', 'U', 'bird', { b: '#f7f9fc', l: '#ffffff', a: '#ffcc4a', n: '#ffcc4a', g: '#b3f0ff' }, { tail: 'feather', x: ['tufts', 'darkspots'] }),
  S('polarbear', 'Polar Bear', 'frost', 'R', 'quad', { b: '#f4f8fb', l: '#ffffff', a: '#dfe7ee', n: '#1d1a24', g: '#7fc8ff' }, { ears: 'round', tail: 'stub', snout: 'bear', size: 1.15 }),
  S('reindeer', 'Reindeer', 'frost', 'R', 'quad', { b: '#9c6b45', l: '#f2dcc2', a: '#6b4528', n: '#ff3b3b', g: '#ff5a5a' }, { ears: 'pointy', tail: 'stub', snout: 'long', x: ['antlers', 'glownose'] }),
  S('snowleopard', 'Snow Leopard', 'frost', 'V', 'quad', { b: '#e9eef2', l: '#ffffff', a: '#5b6470', n: '#ff8fa8', g: '#a6c8ff' }, { ears: 'round', tail: 'fluffylong', snout: 'cat', x: ['spots', 'whiskers'] }),
  S('yeti', 'Yeti', 'frost', 'V', 'blob', { b: '#f4fbff', l: '#9fd3ff', a: '#7fb8e8', n: '#3b5f85', g: '#6fe8ff' }, { x: ['fluff', 'horns', 'yetiface'], size: 1.1 }),
  S('auroradragon', 'Aurora Dragon', 'frost', 'L', 'quad', { b: '#bfe9ff', l: '#ffffff', a: '#7a8cff', n: '#4a5bc8', g: '#7dffd6' }, { ears: 'fins', tail: 'dragon', snout: 'long', x: ['horns', 'spikes', 'batwings', 'aurora'], size: 1.12 }),

  // ---------------- Mythic Egg
  S('mossling', 'Mossling', 'mythic', 'C', 'blob', { b: '#7cc86a', l: '#c9f0a8', a: '#ff8fb8', n: '#3d6b2b', g: '#a8ff5a' }, { x: ['leaf'], size: 0.8 }),
  S('wisp', 'Wisp', 'mythic', 'C', 'blob', { b: '#9fe6ff', l: '#e6faff', a: '#5fd0ff', n: '#3b8fb8', g: '#5fe3ff' }, { x: ['flametop', 'glass'], hover: true, size: 0.8 }),
  S('slime', 'Jelly Slime', 'mythic', 'U', 'blob', { b: '#ff7fb8', l: '#ffc2dc', a: '#ff4f98', n: '#b8336b', g: '#ff5ab4' }, { x: ['glass', 'core'], size: 0.9 }),
  S('batling', 'Batling', 'mythic', 'U', 'quad', { b: '#6d4c8f', l: '#b59bd1', a: '#3e2a55', n: '#ff8fb8', g: '#d66bff' }, { ears: 'bigpointy', tail: 'stub', snout: 'cat', x: ['batwings'], size: 0.8 }),
  S('pegasus', 'Pegasus', 'mythic', 'R', 'quad', { b: '#ffffff', l: '#ffffff', a: '#8fd3ff', n: '#c8a8b8', g: '#7fe0ff' }, { ears: 'pointy', tail: 'mane', snout: 'long', x: ['wings', 'mane'], size: 1.08 }),
  S('kirin', 'Kirin', 'mythic', 'R', 'quad', { b: '#9fe8c9', l: '#e6fff4', a: '#ffcf4a', n: '#3d8f6b', g: '#5fffc0' }, { ears: 'pointy', tail: 'mane', snout: 'long', x: ['horn', 'mane', 'spots'] }),
  S('kitsune', 'Kitsune', 'mythic', 'V', 'quad', { b: '#fff8f2', l: '#ffffff', a: '#ff5f8f', n: '#2b1d14', g: '#ff4f8f' }, { ears: 'pointy', tail: 'tri', snout: 'long', x: ['facemarks'] }),
  S('griffin', 'Griffin', 'mythic', 'V', 'quad', { b: '#d9a44f', l: '#ffffff', a: '#ffcf3a', n: '#ffcf3a', g: '#ffe04a' }, { ears: 'tufts', tail: 'tuft', snout: 'beak', x: ['wings', 'whitehead'], size: 1.1 }),
  S('phoenix', 'Phoenix', 'mythic', 'L', 'bird', { b: '#ff5a2b', l: '#ffd23f', a: '#ffef6b', n: '#ffb02e', g: '#ff9b2f' }, { tail: 'flame', x: ['flamecrest'], size: 1.1 }),

  // ---------------- Cosmic Egg (gems)
  S('starcat', 'Star Cat', 'cosmic', 'R', 'quad', { b: '#2c2a6b', l: '#4a47a8', a: '#ffe66b', n: '#ffb3d0', g: '#ffe66b' }, { ears: 'cat', tail: 'long', snout: 'cat', x: ['stars', 'whiskers'] }),
  S('moonbunny', 'Moon Bunny', 'cosmic', 'R', 'quad', { b: '#e3e0ff', l: '#ffffff', a: '#a99bff', n: '#ff9fc8', g: '#c2b5ff' }, { ears: 'bunny', tail: 'puff', snout: 'cat', x: ['crescent'], size: 0.9 }),
  S('nebulafox', 'Nebula Fox', 'cosmic', 'V', 'quad', { b: '#7b4dff', l: '#ff9de2', a: '#2b1a66', n: '#1d1440', g: '#ff6be6' }, { ears: 'pointy', tail: 'fluffy', snout: 'long', x: ['stars', 'socks'] }),
  S('cometowl', 'Comet Owl', 'cosmic', 'V', 'bird', { b: '#3a3f8f', l: '#9fc4ff', a: '#7fe0ff', n: '#ffcf4a', g: '#5fd0ff' }, { tail: 'cometflame', x: ['tufts', 'stars'] }),
  S('galaxydragon', 'Galaxy Dragon', 'cosmic', 'L', 'quad', { b: '#251a54', l: '#7d5cff', a: '#ff6fd8', n: '#120c2e', g: '#ff6fd8' }, { ears: 'fins', tail: 'dragon', snout: 'long', x: ['horns', 'spikes', 'batwings', 'stars'], size: 1.15 }),
  S('starwhale', 'Star Whale', 'cosmic', 'L', 'blob', { b: '#4b3fb8', l: '#b8c8ff', a: '#ffe66b', n: '#241c66', g: '#9f8bff' }, { x: ['stars', 'flippers', 'tailfin'], hover: true, size: 1.2 }),
];

export const SPECIES = Object.fromEntries(SPECIES_LIST.map((s) => [s.id, s]));

export const EGGS = {
  sprout: { id: 'sprout', name: 'Sprout Egg', price: 150, cur: 'coins', lvl: 1, tasks: 3, c1: '#c6ee9e', c2: '#78c552', pattern: 'spots', odds: { C: 46, U: 30, R: 15, V: 7, L: 2 }, blurb: 'A leafy egg full of classic critters.' },
  meadow: { id: 'meadow', name: 'Meadow Egg', price: 450, cur: 'coins', lvl: 2, tasks: 3, c1: '#ffe98f', c2: '#ff9ec7', pattern: 'flowers', odds: { C: 45, U: 30, R: 15, V: 7.5, L: 2.5 }, blurb: 'Smells like flowers and sunshine.' },
  ocean: { id: 'ocean', name: 'Ocean Egg', price: 800, cur: 'coins', lvl: 4, tasks: 4, c1: '#8adcff', c2: '#2f7fe0', pattern: 'waves', odds: { C: 45, U: 30, R: 15, V: 7.5, L: 2.5 }, blurb: 'You can hear waves inside!' },
  jungle: { id: 'jungle', name: 'Jungle Egg', price: 1200, cur: 'coins', lvl: 6, tasks: 4, c1: '#86e07b', c2: '#2e8b57', pattern: 'stripes', odds: { C: 45, U: 30, R: 15, V: 7.5, L: 2.5 }, blurb: 'Wild, warm and a little noisy.' },
  frost: { id: 'frost', name: 'Frost Egg', price: 1800, cur: 'coins', lvl: 7, tasks: 4, c1: '#eef8ff', c2: '#8fd3ff', pattern: 'snow', odds: { C: 44, U: 30, R: 15, V: 8, L: 3 }, blurb: 'Chilly to the touch. Something fluffy waits.' },
  mythic: { id: 'mythic', name: 'Mythic Egg', price: 3000, cur: 'coins', lvl: 9, tasks: 5, c1: '#ffd6f6', c2: '#a77bff', pattern: 'stars', odds: { C: 42, U: 30, R: 16, V: 9, L: 3 }, blurb: 'Legends say magic creatures hatch from it.' },
  cosmic: { id: 'cosmic', name: 'Cosmic Egg', price: 60, cur: 'gems', lvl: 3, tasks: 4, c1: '#2a1f5c', c2: '#8a6bff', pattern: 'galaxy', odds: { R: 58, V: 32, L: 10 }, blurb: 'Guaranteed Rare or better. Out of this world!' },
};
export const EGG_ORDER = ['sprout', 'meadow', 'ocean', 'jungle', 'frost', 'mythic', 'cosmic'];

export function speciesOfEgg(egg) {
  return SPECIES_LIST.filter((s) => s.egg === egg);
}

// Rough trade value of a pet record
export function petValue(p) {
  const s = SPECIES[p.sp];
  if (!s) return 1;
  let v = RARITY[s.r].value;
  const eggBonus = { sprout: 1, meadow: 1.1, ocean: 1.2, jungle: 1.25, frost: 1.4, mythic: 1.5, cosmic: 1.8 }[s.egg] || 1;
  v *= eggBonus;
  v *= [1, 4.2, 17][p.glow || 0];
  v *= 1 + (p.age || 0) * 0.04;
  if (p.ride) v *= 1.15;
  if (p.fly) v *= 1.3;
  return Math.round(v * 10) / 10;
}

export function petDisplayName(p) {
  const s = SPECIES[p.sp];
  return p.name || (s ? s.name : 'Pet');
}

export function petTitle(p) {
  const s = SPECIES[p.sp];
  const parts = [];
  if (p.glow) parts.push(GLOW_NAMES[p.glow]);
  if (p.fly && p.ride) parts.push('Fly Ride');
  else if (p.fly) parts.push('Fly');
  else if (p.ride) parts.push('Ride');
  parts.push(s ? s.name : 'Pet');
  return parts.join(' ');
}

// One egg per day gets doubled Legendary odds ("Lucky Egg") — a reason to come back daily.
export function featuredEgg() {
  const d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const list = ['sprout', 'meadow', 'ocean', 'jungle', 'frost', 'mythic'];
  return list[d % list.length];
}
