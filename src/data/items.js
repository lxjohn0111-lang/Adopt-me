// Shop catalogs: consumables, toys, potions, gear, hats, furniture & house tiers.

export const ITEMS = {
  // food (Hungry)
  kibble:   { id: 'kibble', name: 'Pet Kibble', icon: '🥣', cat: 'food', price: 10, cur: 'coins', use: 'hungry', desc: 'Crunchy and dependable.' },
  apple:    { id: 'apple', name: 'Crunchy Apple', icon: '🍎', cat: 'food', price: 18, cur: 'coins', use: 'hungry', desc: 'Fresh from the orchard.' },
  cookie:   { id: 'cookie', name: 'Paw Cookie', icon: '🍪', cat: 'food', price: 30, cur: 'coins', use: 'hungry', bonus: 1.5, desc: '+50% growth from this task.' },
  cake:     { id: 'cake', name: 'Party Cake', icon: '🍰', cat: 'food', price: 90, cur: 'coins', use: 'hungry', bonus: 2, desc: 'Double growth from this task!' },
  // drink (Thirsty)
  water:    { id: 'water', name: 'Water Bottle', icon: '💧', cat: 'food', price: 8, cur: 'coins', use: 'thirsty', desc: 'Simple and refreshing.' },
  milk:     { id: 'milk', name: 'Milk', icon: '🥛', cat: 'food', price: 16, cur: 'coins', use: 'thirsty', desc: 'Good for growing bones.' },
  juice:    { id: 'juice', name: 'Berry Juice', icon: '🧃', cat: 'food', price: 30, cur: 'coins', use: 'thirsty', bonus: 1.5, desc: '+50% growth from this task.' },
  boba:     { id: 'boba', name: 'Bubble Tea', icon: '🧋', cat: 'food', price: 90, cur: 'coins', use: 'thirsty', bonus: 2, desc: 'Double growth from this task!' },
  // toys (fetch) — reusable
  ball:     { id: 'ball', name: 'Squeaky Ball', icon: '🎾', cat: 'toy', price: 60, cur: 'coins', reusable: true, throwDist: 14, desc: 'Throw it and watch them zoom!' },
  bone:     { id: 'bone', name: 'Chew Bone', icon: '🦴', cat: 'toy', price: 120, cur: 'coins', reusable: true, throwDist: 16, desc: 'A classic fetch toy.' },
  frisbee:  { id: 'frisbee', name: 'Sky Disc', icon: '🥏', cat: 'toy', price: 260, cur: 'coins', reusable: true, throwDist: 24, desc: 'Flies extra far!' },
  // potions
  grow:     { id: 'grow', name: 'Grow Potion', icon: '🧪', cat: 'potion', price: 20, cur: 'gems', desc: 'Instantly grows a pet one age stage.' },
  ride:     { id: 'ride', name: 'Saddle Potion', icon: '🐎', cat: 'potion', price: 35, cur: 'gems', desc: 'Makes a pet rideable. Zoom around town!' },
  fly:      { id: 'fly', name: 'Wing Potion', icon: '🪽', cat: 'potion', price: 50, cur: 'gems', desc: 'Your pet can fly — take to the skies!' },
  lucky:    { id: 'lucky', name: 'Lucky Clover', icon: '🍀', cat: 'potion', price: 15, cur: 'gems', desc: 'Your next hatched egg has doubled Rare+ odds.' },
  // gear
  skateboard: { id: 'skateboard', name: 'Skateboard', icon: '🛹', cat: 'gear', price: 600, cur: 'coins', speed: 1.4, desc: '40% faster movement.' },
  scooter:  { id: 'scooter', name: 'Scooter', icon: '🛴', cat: 'gear', price: 1800, cur: 'coins', speed: 1.65, desc: '65% faster movement.' },
  hoverboard: { id: 'hoverboard', name: 'Hoverboard', icon: '🌠', cat: 'gear', price: 45, cur: 'gems', speed: 2.0, desc: 'Float in style. Double speed!' },
};

export const MARKET_ORDER = ['kibble', 'apple', 'cookie', 'cake', 'water', 'milk', 'juice', 'boba', 'ball', 'bone', 'frisbee', 'grow', 'ride', 'fly', 'lucky', 'skateboard', 'scooter', 'hoverboard'];

export const HATS = {
  cap:       { id: 'cap', name: 'Sporty Cap', price: 120, cur: 'coins', color: '#ff5a5a' },
  beanie:    { id: 'beanie', name: 'Cozy Beanie', price: 150, cur: 'coins', color: '#4aa8ff' },
  flower:    { id: 'flower', name: 'Flower Crown', price: 220, cur: 'coins', color: '#ff8fd0' },
  party:     { id: 'party', name: 'Party Hat', price: 180, cur: 'coins', color: '#ffcf3a' },
  bow:       { id: 'bow', name: 'Big Bow', price: 160, cur: 'coins', color: '#ff5fa8' },
  bunnyears: { id: 'bunnyears', name: 'Bunny Ears', price: 300, cur: 'coins', color: '#ffffff' },
  chef:      { id: 'chef', name: 'Chef Hat', price: 260, cur: 'coins', color: '#ffffff' },
  tophat:    { id: 'tophat', name: 'Top Hat', price: 420, cur: 'coins', color: '#2b2535' },
  cowboy:    { id: 'cowboy', name: 'Ranch Hat', price: 380, cur: 'coins', color: '#b07a45' },
  pirate:    { id: 'pirate', name: 'Pirate Hat', price: 520, cur: 'coins', color: '#2b2535' },
  wizard:    { id: 'wizard', name: 'Wizard Hat', price: 650, cur: 'coins', color: '#6b4cff' },
  santa:     { id: 'santa', name: 'Festive Hat', price: 250, cur: 'coins', color: '#e8333b' },
  headphones:{ id: 'headphones', name: 'Headphones', price: 480, cur: 'coins', color: '#3ad1a0' },
  crown:     { id: 'crown', name: 'Royal Crown', price: 40, cur: 'gems', color: '#ffcf3a' },
  halo:      { id: 'halo', name: 'Angel Halo', price: 55, cur: 'gems', color: '#fff3a0' },
  sprout:    { id: 'sprout', name: 'Head Sprout', price: 90, cur: 'coins', color: '#5fcf5a' },
};
export const HAT_ORDER = Object.keys(HATS);

// Furniture: w,d = footprint in 1m grid cells. use = task it satisfies.
export const FURNITURE = {
  bed:        { id: 'bed', name: 'Cozy Bed', icon: '🛏️', price: 250, w: 2, d: 3, use: 'sleepy', cat: 'func' },
  petbed:     { id: 'petbed', name: 'Pet Cushion', icon: '🧺', price: 150, w: 1, d: 1, use: 'sleepy', cat: 'func' },
  canopy:     { id: 'canopy', name: 'Royal Bed', icon: '👑', price: 1600, w: 3, d: 3, use: 'sleepy', cat: 'func', bonus: 1.5 },
  bath:       { id: 'bath', name: 'Bathtub', icon: '🛁', price: 300, w: 2, d: 1, use: 'dirty', cat: 'func' },
  shower:     { id: 'shower', name: 'Rain Shower', icon: '🚿', price: 520, w: 1, d: 1, use: 'dirty', cat: 'func' },
  foodbowl:   { id: 'foodbowl', name: 'Food Bowl', icon: '🥣', price: 80, w: 1, d: 1, use: 'hungry', cat: 'func' },
  waterbowl:  { id: 'waterbowl', name: 'Water Bowl', icon: '💧', price: 80, w: 1, d: 1, use: 'thirsty', cat: 'func' },
  fridge:     { id: 'fridge', name: 'Snack Fridge', icon: '🧊', price: 700, w: 1, d: 1, use: 'hungry,thirsty', cat: 'func' },
  toybox:     { id: 'toybox', name: 'Toy Chest', icon: '🧸', price: 380, w: 1, d: 1, use: 'bored', cat: 'func' },
  ballpit:    { id: 'ballpit', name: 'Ball Pit', icon: '🟣', price: 950, w: 2, d: 2, use: 'bored', cat: 'func' },
  sofa:       { id: 'sofa', name: 'Comfy Sofa', icon: '🛋️', price: 320, w: 3, d: 1, cat: 'decor' },
  armchair:   { id: 'armchair', name: 'Armchair', icon: '💺', price: 180, w: 1, d: 1, cat: 'decor' },
  table:      { id: 'table', name: 'Round Table', icon: '🪵', price: 140, w: 2, d: 2, cat: 'decor' },
  chair:      { id: 'chair', name: 'Wooden Chair', icon: '🪑', price: 60, w: 1, d: 1, cat: 'decor' },
  lamp:       { id: 'lamp', name: 'Floor Lamp', icon: '💡', price: 90, w: 1, d: 1, cat: 'decor' },
  plant:      { id: 'plant', name: 'Potted Plant', icon: '🪴', price: 50, w: 1, d: 1, cat: 'decor' },
  bigplant:   { id: 'bigplant', name: 'Tall Palm', icon: '🌴', price: 130, w: 1, d: 1, cat: 'decor' },
  rug:        { id: 'rug', name: 'Round Rug', icon: '🟠', price: 80, w: 3, d: 3, cat: 'decor', flat: true },
  bookshelf:  { id: 'bookshelf', name: 'Bookshelf', icon: '📚', price: 220, w: 2, d: 1, cat: 'decor' },
  tv:         { id: 'tv', name: 'Big TV', icon: '📺', price: 480, w: 2, d: 1, cat: 'decor' },
  piano:      { id: 'piano', name: 'Piano', icon: '🎹', price: 1200, w: 2, d: 1, cat: 'decor' },
  fishtank:   { id: 'fishtank', name: 'Fish Tank', icon: '🐠', price: 650, w: 2, d: 1, cat: 'decor' },
  fireplace:  { id: 'fireplace', name: 'Fireplace', icon: '🔥', price: 850, w: 2, d: 1, cat: 'decor' },
  beanbag:    { id: 'beanbag', name: 'Bean Bag', icon: '🟡', price: 140, w: 1, d: 1, cat: 'decor' },
  arcade:     { id: 'arcade', name: 'Arcade Machine', icon: '🕹️', price: 1100, w: 1, d: 1, cat: 'decor' },
  cattree:    { id: 'cattree', name: 'Climbing Tree', icon: '🐈', price: 280, w: 1, d: 1, cat: 'decor' },
  dresser:    { id: 'dresser', name: 'Dresser', icon: '🗄️', price: 200, w: 2, d: 1, cat: 'decor' },
  desk:       { id: 'desk', name: 'Desk', icon: '🖥️', price: 340, w: 2, d: 1, cat: 'decor' },
  xmastree:   { id: 'xmastree', name: 'Festive Tree', icon: '🎄', price: 500, w: 2, d: 2, cat: 'decor' },
  telescope:  { id: 'telescope', name: 'Telescope', icon: '🔭', price: 750, w: 1, d: 1, cat: 'decor' },
  plushie:    { id: 'plushie', name: 'Giant Plushie', icon: '🧸', price: 160, w: 1, d: 1, cat: 'decor' },
  starlamp:   { id: 'starlamp', name: 'Star Lamp', icon: '⭐', price: 25, cur: 'gems', w: 1, d: 1, cat: 'decor' },
  trophy:     { id: 'trophy', name: 'Gold Trophy', icon: '🏆', price: 30, cur: 'gems', w: 1, d: 1, cat: 'decor' },
};
export const FURN_ORDER = Object.keys(FURNITURE);

export const WALLPAPERS = [
  { id: 'w0', name: 'Cream', color: '#f7ecd8', price: 0 },
  { id: 'w1', name: 'Mint', color: '#bff0dc', price: 100 },
  { id: 'w2', name: 'Sky', color: '#bfe3ff', price: 100 },
  { id: 'w3', name: 'Blush', color: '#ffd3e2', price: 100 },
  { id: 'w4', name: 'Lilac', color: '#dccfff', price: 100 },
  { id: 'w5', name: 'Lemon', color: '#fff1a8', price: 100 },
  { id: 'w6', name: 'Peach', color: '#ffd2b0', price: 100 },
  { id: 'w7', name: 'Night', color: '#3a3f6b', price: 150 },
];
export const FLOORS = [
  { id: 'f0', name: 'Oak', color: '#c98f5c', price: 0 },
  { id: 'f1', name: 'Birch', color: '#e8c99a', price: 100 },
  { id: 'f2', name: 'Walnut', color: '#7a4f31', price: 120 },
  { id: 'f3', name: 'Tile', color: '#e8eef2', price: 100 },
  { id: 'f4', name: 'Carpet', color: '#8fb8ff', price: 120 },
  { id: 'f5', name: 'Rose', color: '#f2a5c0', price: 120 },
  { id: 'f6', name: 'Moss', color: '#8fcf7a', price: 120 },
];

export const HOUSE_TIERS = [
  { id: 0, name: 'Cozy Cottage', w: 14, d: 12, price: 0 },
  { id: 1, name: 'Family House', w: 20, d: 16, price: 6000 },
  { id: 2, name: 'Grand Mansion', w: 28, d: 22, price: 30000 },
];

export const STARTER_FURNITURE = [
  { id: 'bed', x: -4.5, z: -3.5, r: 0 },
  { id: 'bath', x: 4.5, z: -4.5, r: 0 },
  { id: 'foodbowl', x: 2.5, z: 1.5, r: 0 },
  { id: 'waterbowl', x: 3.5, z: 1.5, r: 0 },
  { id: 'rug', x: -1.5, z: 0.5, r: 0 },
  { id: 'plant', x: -6.5, z: 4.5, r: 0 },
];
