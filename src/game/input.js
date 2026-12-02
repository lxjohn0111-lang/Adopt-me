// Keyboard / mouse / touch input. Exposes a movement vector, camera deltas and actions.
import { G, inputBlocked } from './ctx.js';
import { isTouch } from '../util.js';

const keys = new Set();
export const input = {
  move: { x: 0, z: 0 },
  camDX: 0, camDY: 0, zoom: 0,
  jumpHeld: false,
  actions: new Set(),
  touch: isTouch(),
  joy: { active: false, x: 0, z: 0 },
  descendHeld: false,
  pointerDownAt: null,
  clickHandlers: [],
};

const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    // stop the CrazyGames page from scrolling (menus keep normal keyboard scrolling)
    if (GAME_KEYS.has(e.code) && !(G.modalCount > 0 && e.code.startsWith('Arrow'))) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Space') input.actions.add('jump');
      if (e.code === 'KeyE' || e.code === 'Enter') input.actions.add('interact');
      if (e.code === 'KeyQ') input.actions.add('throw');
      if (e.code === 'KeyF') input.actions.add('gear');
      if (e.code === 'KeyR') input.actions.add('rotate');
      if (e.code === 'KeyB') input.actions.add('bag');
      if (e.code === 'KeyM') input.actions.add('map');
      if (e.code === 'Escape') input.actions.add('escape');
      if (e.code === 'KeyG') input.actions.add('ride');
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // ---- mouse/touch camera drag on the canvas
  let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0, moved = 0, dragId = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && input.joy.active && e.pointerId === input.joy.id) return;
    dragging = true; dragId = e.pointerId; moved = 0;
    lastX = downX = e.clientX; lastY = downY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== dragId) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6) { input.camDX += dx; input.camDY += dy; }
  });
  const end = (e) => {
    if (!dragging || e.pointerId !== dragId) return;
    dragging = false;
    if (moved <= 6) for (const h of input.clickHandlers) h(e.clientX, e.clientY, e);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); input.zoom += Math.sign(e.deltaY); }, { passive: false });

  // pinch zoom
  const touches = new Map();
  let pinch = 0;
  canvas.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) touches.set(t.identifier, t); }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) touches.set(t.identifier, t);
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) input.zoom += (pinch - d) * 0.02;
      pinch = d;
    }
  }, { passive: true });
  canvas.addEventListener('touchend', (e) => { for (const t of e.changedTouches) touches.delete(t.identifier); if (touches.size < 2) pinch = 0; }, { passive: true });
}

// virtual joystick (mobile)
export function initJoystick(el, knob) {
  let id = null, cx = 0, cy = 0;
  const R = 46;
  el.addEventListener('pointerdown', (e) => {
    id = e.pointerId; input.joy.active = true; input.joy.id = id;
    const r = el.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    el.setPointerCapture(id);
    upd(e);
  });
  const upd = (e) => {
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.joy.x = dx / R; input.joy.z = dy / R;
  };
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) upd(e); });
  const stop = (e) => {
    if (e.pointerId !== id) return;
    id = null; input.joy.active = false; input.joy.x = input.joy.z = 0;
    knob.style.transform = 'translate(0px,0px)';
  };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
}

export function pollInput() {
  let x = 0, z = 0;
  if (!inputBlocked()) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (input.joy.active) { x += input.joy.x; z += input.joy.z; }
  }
  const l = Math.hypot(x, z);
  if (l > 1) { x /= l; z /= l; }
  input.move.x = x; input.move.z = z;
  input.jumpHeld = !inputBlocked() && (keys.has('Space') || input.touchJump);
  input.descendHeld = !inputBlocked() && (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC') || input.touchDown);
}

export function takeAction(name) {
  if (input.actions.has(name)) { input.actions.delete(name); return true; }
  return false;
}
export function clearActions() { input.actions.clear(); input.camDX = input.camDY = 0; input.zoom = 0; }
export { G };
