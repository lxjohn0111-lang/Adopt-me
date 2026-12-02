// Global game context + a tiny event bus. Every system reads/writes through G
// so modules stay decoupled without heavy plumbing.

export const G = {
  scene: null,
  camera: null,
  renderer: null,
  state: null,        // persistent save data
  world: null,        // town (colliders, zones, heightAt...)
  player: null,       // player controller
  pets: [],           // live PetEntity objects for equipped pets/eggs
  ui: null,
  fx: null,
  time: 0,
  dt: 0,
  inHouse: false,
  buildMode: false,
  modalCount: 0,
  cinematic: false,
  adPlaying: false,
  sessionStart: performance.now(),
  quality: 'high',
  dayT: 0.32,         // 0..1 time of day (0.25 sunrise, 0.5 noon, 0.75 sunset)
  night: 0,           // 0 day .. 1 night
  interactables: [],  // {pos, r, label, icon, use(), cond()}
  pendingReveal: new Set(), // pet uids whose hatch reveal hasn't played yet
};

const listeners = {};
export function on(evt, fn) {
  (listeners[evt] = listeners[evt] || []).push(fn);
  return () => { listeners[evt] = listeners[evt].filter((f) => f !== fn); };
}
export function emit(evt, data) {
  const ls = listeners[evt];
  if (ls) for (const fn of ls.slice()) {
    try { fn(data); } catch (e) { console.error('event handler error', evt, e); }
  }
}

export function inputBlocked() {
  return G.modalCount > 0 || G.cinematic || G.adPlaying;
}
