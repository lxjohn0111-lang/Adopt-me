// UI building blocks: SVG icons, modal panels with tabs, toasts and splash text.
import { G } from '../game/ctx.js';
import { sdk } from '../sdk.js';
import { sfx } from '../audio.js';
import { fmt, esc } from '../util.js';

export const ICON = {
  coin: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#ffc61a" stroke="#2b2350" stroke-width="2.5"/><circle cx="16" cy="16" r="10" fill="#ffe066"/><g fill="#e09a00"><ellipse cx="16" cy="19" rx="4.2" ry="3.4"/><circle cx="11.3" cy="13.8" r="1.9"/><circle cx="14.4" cy="11.2" r="1.9"/><circle cx="17.8" cy="11.2" r="1.9"/><circle cx="20.8" cy="13.8" r="1.9"/></g></svg>`,
  gem: `<svg viewBox="0 0 32 32"><path d="M8 5h16l6 8-14 15L2 13z" fill="#5fd0ff" stroke="#2b2350" stroke-width="2.5" stroke-linejoin="round"/><path d="M2 13h28M12 5l-3 8 7 15 7-15-3-8" fill="none" stroke="#2b8fd6" stroke-width="1.6"/><path d="M9 13l3-8h8l3 8z" fill="#a8ecff"/></svg>`,
  bag: `<svg viewBox="0 0 32 32"><rect x="6" y="9" width="20" height="19" rx="6" fill="#ff8a3d" stroke="#2b2350" stroke-width="2.5"/><path d="M11 9V7a5 5 0 0 1 10 0v2" fill="none" stroke="#2b2350" stroke-width="2.5"/><rect x="10" y="16" width="12" height="7" rx="2.5" fill="#ffc28f" stroke="#2b2350" stroke-width="2"/></svg>`,
  paw: `<svg viewBox="0 0 32 32"><g fill="#ff6fae" stroke="#2b2350" stroke-width="2.2"><ellipse cx="16" cy="21" rx="7" ry="6"/><ellipse cx="7.5" cy="14" rx="3" ry="3.6"/><ellipse cx="12.5" cy="8.5" rx="3" ry="3.6"/><ellipse cx="19.5" cy="8.5" rx="3" ry="3.6"/><ellipse cx="24.5" cy="14" rx="3" ry="3.6"/></g></svg>`,
  map: `<svg viewBox="0 0 32 32"><path d="M3 7l8-3 10 3 8-3v21l-8 3-10-3-8 3z" fill="#7ed957" stroke="#2b2350" stroke-width="2.5" stroke-linejoin="round"/><path d="M11 4v21M21 7v21" stroke="#2b2350" stroke-width="2"/><circle cx="16" cy="14" r="3" fill="#ff5a5a" stroke="#2b2350" stroke-width="1.8"/></svg>`,
  book: `<svg viewBox="0 0 32 32"><path d="M4 6c5-2 9-1 12 2 3-3 7-4 12-2v20c-5-2-9-1-12 2-3-3-7-4-12-2z" fill="#9b6bff" stroke="#2b2350" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 8v20" stroke="#2b2350" stroke-width="2"/><path d="M7 11c3-1 5-.5 6 .5M7 15c3-1 5-.5 6 .5M19 11.5c1-1 3-1.5 6-.5" stroke="#fff" stroke-width="1.6" fill="none"/></svg>`,
  quest: `<svg viewBox="0 0 32 32"><path d="M16 2l4.3 8.8 9.7 1.4-7 6.8 1.7 9.6L16 24l-8.7 4.6L9 19 2 12.2l9.7-1.4z" fill="#ffcf3a" stroke="#2b2350" stroke-width="2.5" stroke-linejoin="round"/><path d="M11 16l3.5 3.5L21 13" fill="none" stroke="#2b2350" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cal: `<svg viewBox="0 0 32 32"><rect x="4" y="6" width="24" height="22" rx="5" fill="#fff" stroke="#2b2350" stroke-width="2.5"/><path d="M4 13h24" stroke="#2b2350" stroke-width="2.5"/><rect x="4" y="6" width="24" height="7" rx="4" fill="#ff5a5a" stroke="#2b2350" stroke-width="2.5"/><path d="M10 3v6M22 3v6" stroke="#2b2350" stroke-width="2.5" stroke-linecap="round"/><path d="M12 20l3 3 6-6" stroke="#3fd17a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
  wheel: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#fff" stroke="#2b2350" stroke-width="2.5"/><path d="M16 16V3a13 13 0 0 1 11.3 6.5z" fill="#ff6fae"/><path d="M16 16l11.3-6.5a13 13 0 0 1 0 13z" fill="#ffcf3a"/><path d="M16 16l11.3 6.5A13 13 0 0 1 16 29z" fill="#3aa7ff"/><path d="M16 16v13a13 13 0 0 1-11.3-6.5z" fill="#3fd17a"/><path d="M16 16L4.7 22.5a13 13 0 0 1 0-13z" fill="#9b6bff"/><path d="M16 16L4.7 9.5A13 13 0 0 1 16 3z" fill="#ff8a3d"/><circle cx="16" cy="16" r="13" fill="none" stroke="#2b2350" stroke-width="2.5"/><circle cx="16" cy="16" r="3.5" fill="#fff" stroke="#2b2350" stroke-width="2"/></svg>`,
  gear: `<svg viewBox="0 0 32 32"><path d="M13.5 3h5l.8 3.6 2.6 1.1 3.1-2 3.5 3.5-2 3.1 1.1 2.6 3.6.8v5l-3.6.8-1.1 2.6 2 3.1-3.5 3.5-3.1-2-2.6 1.1-.8 3.6h-5l-.8-3.6-2.6-1.1-3.1 2-3.5-3.5 2-3.1-1.1-2.6L3 18.5v-5l3.6-.8 1.1-2.6-2-3.1 3.5-3.5 3.1 2 2.6-1.1z" fill="#a9b0c4" stroke="#2b2350" stroke-width="2.2" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.5" fill="#fff" stroke="#2b2350" stroke-width="2.2"/></svg>`,
  sound: `<svg viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="#3aa7ff" stroke="#2b2350" stroke-width="2.5" stroke-linejoin="round"/><path d="M21 11c2 2 2 8 0 10M24.5 8c4 4 4 12 0 16" fill="none" stroke="#2b2350" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  mute: `<svg viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="#a9b0c4" stroke="#2b2350" stroke-width="2.5" stroke-linejoin="round"/><path d="M21 12l7 8M28 12l-7 8" stroke="#ff5a5a" stroke-width="3" stroke-linecap="round"/></svg>`,
  home: `<svg viewBox="0 0 32 32"><path d="M4 15L16 4l12 11" fill="none" stroke="#2b2350" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 13v15h18V13L16 5z" fill="#ffcf3a" stroke="#2b2350" stroke-width="2.5" stroke-linejoin="round"/><rect x="13" y="19" width="6" height="9" rx="1.5" fill="#ff8a3d" stroke="#2b2350" stroke-width="2"/></svg>`,
  egg: `<svg viewBox="0 0 32 32"><path d="M16 3c6 0 10 9 10 15a10 10 0 0 1-20 0C6 12 10 3 16 3z" fill="#c6ee9e" stroke="#2b2350" stroke-width="2.5"/><circle cx="12" cy="14" r="2.2" fill="#78c552"/><circle cx="19" cy="20" r="2.6" fill="#78c552"/><circle cx="18" cy="10" r="1.6" fill="#78c552"/></svg>`,
  hammer: `<svg viewBox="0 0 32 32"><rect x="14" y="12" width="5" height="17" rx="2" transform="rotate(-35 16 20)" fill="#c98a4b" stroke="#2b2350" stroke-width="2.2"/><rect x="8" y="4" width="16" height="8" rx="2.5" transform="rotate(-35 16 8)" fill="#a9b0c4" stroke="#2b2350" stroke-width="2.4"/></svg>`,
  ad: `<svg viewBox="0 0 32 32"><rect x="3" y="7" width="26" height="18" rx="5" fill="#9b6bff" stroke="#2b2350" stroke-width="2.4"/><path d="M13 11.5v9l8-4.5z" fill="#fff"/></svg>`,
};
export const coin = (n) => `<span class="price">${ICON.coin}${fmt(n)}</span>`;
export const gem = (n) => `<span class="price">${ICON.gem}${fmt(n)}</span>`;
export const price = (n, cur) => (cur === 'gems' ? gem(n) : coin(n));

const stack = [];
export function openModal(o) {
  const ui = document.getElementById('ui');
  const el = document.createElement('div');
  el.className = 'modal';
  const m = {
    el, o, tab: o.tab || (o.tabs ? o.tabs[0].id : null), data: o.data || {},
    refresh() {
      const body = el.querySelector('.pbody');
      const st = body ? body.scrollTop : 0;
      el.innerHTML = `
        <div class="panel ${o.size || ''}" style="--hc:${o.color || 'var(--blue)'}">
          <div class="phead"><h2>${o.title}</h2>
            ${o.cur !== false ? `<div class="cur"><div class="pill"><span class="pi">${ICON.coin}</span><b>${fmt(G.state.coins)}</b></div><div class="pill"><span class="pi">${ICON.gem}</span><b>${fmt(G.state.gems)}</b></div></div>` : ''}
            <button class="x" data-act="close">✕</button></div>
          ${o.tabs ? `<div class="tabs">${o.tabs.filter((t) => !t.hidden).map((t) => `<button class="tab ${t.id === m.tab ? 'on' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}</div>` : ''}
          <div class="pbody">${o.render(m.tab, m)}</div>
        </div>`;
      const nb = el.querySelector('.pbody');
      if (nb) nb.scrollTop = st;
      if (o.after) o.after(m);
    },
    close() {
      if (m.closed) return;
      m.closed = true;
      el.remove();
      stack.splice(stack.indexOf(m), 1);
      G.modalCount = Math.max(0, G.modalCount - 1);
      if (G.modalCount === 0 && !G.cinematic) sdk.gameplayStart();
      sfx('close');
      if (o.onClose) o.onClose(m);
    },
  };
  el.addEventListener('pointerdown', (e) => { if (e.target === el) m.close(); });
  el.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { m.tab = tab.dataset.tab; sfx('click'); m.refresh(); el.querySelector('.pbody').scrollTop = 0; return; }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'close') { m.close(); return; }
    sfx('click');
    if (o.onAct) o.onAct(act, a.dataset, m, a);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); m.close(); return; }
    // typing in a text field must never reach the game controls
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) e.stopPropagation();
  });
  ui.appendChild(el);
  stack.push(m);
  G.modalCount++;
  sdk.gameplayStop();
  sfx('open');
  m.refresh();
  return m;
}
export function closeTopModal() { const m = stack[stack.length - 1]; if (m) { m.close(); return true; } return false; }
export function closeAllModals() { while (stack.length) stack[stack.length - 1].close(); }
export function topModal() { return stack[stack.length - 1]; }
export function refreshModals() { for (const m of stack) m.refresh(); }

// confirmation dialog
export function confirmBox(title, text, yes = 'Yes', cb, color = 'var(--orange)') {
  const m = openModal({
    title, color, size: 'sm', cur: false,
    render: () => `<p style="font-weight:600;font-size:17px;text-align:center">${text}</p><div class="row" style="justify-content:center"><button class="btn btn-gray" data-act="no">Cancel</button><button class="btn btn-green" data-act="yes">${yes}</button></div>`,
    onAct: (a) => { m.close(); if (a === 'yes') cb(); },
  });
}

let toastBox = null;
export function toast(text, o = {}) {
  if (!toastBox) { toastBox = document.createElement('div'); toastBox.className = 'toasts'; document.getElementById('ui').appendChild(toastBox); }
  const t = document.createElement('div');
  t.className = 'toast';
  t.style.setProperty('--tc', o.color || 'var(--green)');
  t.innerHTML = `${esc(text)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}`;
  if (o.onClick) { t.style.cursor = 'pointer'; t.addEventListener('click', () => { o.onClick(); t.remove(); }); }
  toastBox.appendChild(t);
  while (toastBox.children.length > 4) toastBox.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, o.time || 3200);
}

let bigEl = null, bigTimer = 0;
export function bigToast(title, sub, color = '#ffd23f') {
  if (bigEl) bigEl.remove();
  bigEl = document.createElement('div');
  bigEl.className = 'bigtoast';
  bigEl.style.setProperty('--bc', color);
  bigEl.innerHTML = `<h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}`;
  document.getElementById('ui').appendChild(bigEl);
  clearTimeout(bigTimer);
  const el = bigEl;
  bigTimer = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 2300);
}
