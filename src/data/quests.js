// Daily quests, onboarding chain, achievements, login calendar, wheel prizes, level unlocks.
import { SPECIES_LIST } from './pets.js';

export const DAILY_POOL = [
  { id: 'tasks', ev: 'task', text: 'Complete {n} pet tasks', n: [8, 12, 15], coins: 220, gems: 3 },
  { id: 'feed', ev: 'feed', text: 'Feed or water your pets {n} times', n: [3, 5], coins: 150, gems: 2 },
  { id: 'fetch', ev: 'fetch', text: 'Play fetch {n} times', n: [4, 6], coins: 150, gems: 2 },
  { id: 'walk', ev: 'walk', text: 'Walk {n}m with your pets', n: [400, 700], coins: 160, gems: 2 },
  { id: 'hatch', ev: 'hatch', text: 'Hatch {n} egg', n: [1], coins: 250, gems: 3 },
  { id: 'ageup', ev: 'ageup', text: 'Grow pets up {n} times', n: [2, 3], coins: 260, gems: 3 },
  { id: 'earn', ev: 'earn', text: 'Earn {n} coins', n: [600, 1000], coins: 200, gems: 2 },
  { id: 'spin', ev: 'spin', text: 'Spin the Lucky Wheel', n: [1], coins: 120, gems: 2 },
  { id: 'gift', ev: 'gift', text: 'Find {n} Gift Drop', n: [1, 2], coins: 180, gems: 3 },
  { id: 'camp', ev: 'task_camping', text: 'Go camping with pets {n} times', n: [2], coins: 180, gems: 2 },
  { id: 'beach', ev: 'task_beach', text: 'Take pets to the beach {n} times', n: [2], coins: 180, gems: 2 },
  { id: 'buy', ev: 'buy', text: 'Buy {n} items from shops', n: [3], coins: 140, gems: 2 },
  { id: 'pet', ev: 'petpat', text: 'Give your pets {n} head pats', n: [5, 8], coins: 120, gems: 2 },
];

export const DAILY_BONUS = { coins: 500, gems: 10 };

// Onboarding chain – each step shows in the tracker with a guide arrow.
export const ONBOARD = [
  { id: 'egg1', text: 'Your egg is thirsty! Bring it to the Fountain 💧', target: 'fountain', coins: 30 },
  { id: 'egg2', text: 'Your egg wants to play! Visit the Playground 🎈', target: 'playground', coins: 40 },
  { id: 'feed', text: 'Your new pet is hungry! Tap the 🥣 task to feed it', target: null, coins: 50 },
  { id: 'pat', text: 'Click/tap your pet to give it a head pat 💕', target: null, coins: 30 },
  { id: 'hatchery', text: 'Visit the Hatchery to get another egg 🥚', target: 'hatchery', coins: 100 },
  { id: 'home', text: 'Check out your own house 🏠', target: 'home', coins: 100 },
  { id: 'wheel', text: 'Spin the Lucky Wheel in the Plaza 🎡', target: 'wheel', coins: 80 },
  { id: 'grow', text: 'Grow your pet to Little (complete its tasks) ⭐', target: null, coins: 150, gems: 5 },
];

export const ACHIEVEMENTS = [
  { id: 'hatch1', name: 'First Hatch', desc: 'Hatch your first egg', stat: 'hatched', n: 1, gems: 5 },
  { id: 'hatch10', name: 'Egg Enthusiast', desc: 'Hatch 10 eggs', stat: 'hatched', n: 10, gems: 15 },
  { id: 'hatch50', name: 'Hatch Master', desc: 'Hatch 50 eggs', stat: 'hatched', n: 50, gems: 40 },
  { id: 'tasks25', name: 'Caring Owner', desc: 'Complete 25 pet tasks', stat: 'tasks', n: 25, gems: 5 },
  { id: 'tasks100', name: 'Super Sitter', desc: 'Complete 100 pet tasks', stat: 'tasks', n: 100, gems: 15 },
  { id: 'tasks500', name: 'Pet Whisperer', desc: 'Complete 500 pet tasks', stat: 'tasks', n: 500, gems: 50 },
  { id: 'grown', name: 'All Grown Up', desc: 'Raise a pet to Majestic', stat: 'majestic', n: 1, gems: 15 },
  { id: 'glow', name: 'Let It Glow', desc: 'Fuse your first Glow pet', stat: 'fused', n: 1, gems: 25 },
  { id: 'prism', name: 'Prismatic', desc: 'Create a Prism pet', stat: 'prism', n: 1, gems: 80 },
  { id: 'legend', name: 'Living Legend', desc: 'Hatch a Legendary pet', stat: 'legendary', n: 1, gems: 25 },
  { id: 'species10', name: 'Collector', desc: 'Discover 10 species', stat: 'species', n: 10, gems: 10 },
  { id: 'species30', name: 'Zoologist', desc: 'Discover 30 species', stat: 'species', n: 30, gems: 30 },
  { id: 'species60', name: 'Completionist', desc: 'Discover every species', stat: 'species', n: SPECIES_LIST.length, gems: 150 },
  { id: 'shards10', name: 'Star Seeker', desc: 'Find 10 Star Shards', stat: 'shards', n: 10, gems: 10 },
  { id: 'shards30', name: 'Starcatcher', desc: 'Find all 30 Star Shards', stat: 'shards', n: 30, gems: 50 },
  { id: 'rich', name: 'Piggy Bank', desc: 'Earn 10,000 coins total', stat: 'coinsEarned', n: 10000, gems: 15 },
  { id: 'rich2', name: 'Tycoon', desc: 'Earn 100,000 coins total', stat: 'coinsEarned', n: 100000, gems: 50 },
  { id: 'trade5', name: 'Deal Maker', desc: 'Complete 5 trades', stat: 'trades', n: 5, gems: 10 },
  { id: 'decor10', name: 'Interior Designer', desc: 'Place 10 furniture items', stat: 'placed', n: 10, gems: 10 },
  { id: 'streak7', name: 'Loyal Friend', desc: 'Reach a 7-day login streak', stat: 'bestStreak', n: 7, gems: 30 },
  { id: 'fly', name: 'Sky High', desc: 'Fly on a pet', stat: 'flights', n: 1, gems: 10 },
  { id: 'rings', name: 'Ring Racer', desc: 'Fly through 50 sky rings', stat: 'rings', n: 50, gems: 20 },
  { id: 'gifts', name: 'Lucky Finder', desc: 'Open 10 Gift Drops', stat: 'gifts', n: 10, gems: 10 },
  { id: 'pats', name: 'Head Pats', desc: 'Give 100 head pats', stat: 'pats', n: 100, gems: 10 },
];

export const LOGIN_REWARDS = [
  { coins: 150, label: '150' },
  { gems: 5, label: '5' },
  { coins: 350, label: '350' },
  { item: 'cake', n: 2, label: 'Cake x2' },
  { egg: 'meadow', label: 'Meadow Egg' },
  { gems: 20, label: '20' },
  { egg: 'cosmic', label: 'Cosmic Egg', big: true },
];

export const WHEEL_PRIZES = [
  { label: '75', coins: 75, color: '#ffcf3a', w: 22 },
  { label: '5', gems: 5, color: '#5fd0ff', w: 14 },
  { label: '200', coins: 200, color: '#ff8a3d', w: 18 },
  { label: 'Egg', egg: 'sprout', color: '#8fe07a', w: 12 },
  { label: '500', coins: 500, color: '#ff6fae', w: 9 },
  { label: '15', gems: 15, color: '#a77bff', w: 6 },
  { label: 'Cake', item: 'cake', n: 1, color: '#ffd3a8', w: 14 },
  { label: 'Wings', item: 'fly', n: 1, color: '#3ad1a0', w: 1.5, jackpot: true },
];

export const LEVEL_UNLOCKS = {
  2: 'Meadow Egg unlocked!',
  3: 'Cosmic Egg & Trade Plaza unlocked!',
  4: 'Ocean Egg unlocked!',
  5: 'Second pet slot unlocked! 🐾🐾',
  6: 'Jungle Egg unlocked!',
  7: 'Frost Egg unlocked!',
  9: 'Mythic Egg unlocked!',
  12: 'Third pet slot unlocked! 🐾🐾🐾',
};

export function xpForLevel(lv) { return Math.round(80 + lv * 55 + lv * lv * 6); }
export function petSlots(lv) { return lv >= 12 ? 3 : lv >= 5 ? 2 : 1; }
