// In-game HUD: currencies, level, quest tracker, side menu, minimap, task list,
// pet bar, action buttons, prompts and world-projected bubbles/tags.
import * as THREE from 'three';
import { G, on } from '../game/ctx.js';
import { ICON, toast, bigToast, openModal, closeTopModal } from './core.js';
import { fmt, fmtTime, esc, isTouch } from '../util.js';
import { sfx } from '../audio.js';
import { sdk } from '../sdk.js';
import { SPECIES, AGES, RARITY, EGGS, tasksForStage, petDisplayName } from '../data/pets.js';
import { ITEMS, FURNITURE } from '../data/items.js';
import { TASKS, guideToTask, feedTask, nearestTarget } from '../game/tasks.js';
import { setGuide, guideTarget } from '../game/guide.js';
import { coinBoostActive } from '../game/progress.js';
import { xpForLevel, petSlots, ACHIEVEMENTS } from '../data/quests.js';
import { onboardStep, loginClaimable, wheelReady } from '../game/quests.js';
import { petThumb, eggThumb, furnThumb } from '../gfx/thumbs.js';
import { initJoystick, input } from '../game/input.js';

const $ = (s, r = document) => r.querySelector(s);
let root, els = {}, shown = { coins: 0, gems: 0 };
const v3 = new THREE.Vector3();

export function initHUD() {
  root = document.getElementById('ui');
  if (isTouch()) root.classList.add('touch');
  // phones/tablets get a dedicated portrait layout; re-evaluated on rotate/resize
  const orient = () => root.classList.toggle('portrait', window.innerHeight > window.innerWidth * 1.05);
  orient();
  window.addEventListener('resize', orient);
  window.addEventListener('orientationchange', () => setTimeout(orient, 200));
  root.insertAdjacentHTML('beforeend', `
    <div class="layer-world" id="world-layer"></div>
    <div class="hud-tl" id="h-left">
      <div class="pill-row">
        <div class="pill" id="h-coins"><span class="pi">${ICON.coin}</span><b>0</b></div>
        <div class="pill" id="h-gems"><span class="pi">${ICON.gem}</span><b>0</b><button class="plus" data-act="gems" title="Free gems">+</button></div>
      </div>
      <div class="pill-row">
        <div class="lvl" id="h-lvl"><div class="badge">1</div><div><div class="name"></div><div class="xpbar"><i></i></div></div></div>
        <button class="btn btn-yellow btn-sm boost" id="h-boost" data-act="boost"></button>
      </div>
      <div class="tracker" id="h-tracker" data-act="quests"></div>
      <div class="side" id="h-side">
        <button class="sbtn" data-act="bag" title="Backpack (B)">${ICON.bag}<span>Backpack</span><i class="dot" id="d-bag"></i></button>
        <button class="sbtn" data-act="pets" title="Pets">${ICON.paw}<span>Pets</span></button>
        <button class="sbtn" data-act="map" title="Map (M)">${ICON.map}<span>Map</span></button>
        <button class="sbtn" data-act="journal" title="Journal">${ICON.book}<span>Journal</span></button>
        <button class="sbtn" data-act="quests" title="Quests">${ICON.quest}<span>Quests</span><i class="dot" id="d-quests"></i></button>
        <button class="sbtn" data-act="daily" title="Daily rewards">${ICON.cal}<span>Daily</span><i class="dot" id="d-daily">!</i></button>
        <button class="sbtn" data-act="wheel" title="Lucky wheel">${ICON.wheel}<span>Spin</span><i class="dot" id="d-wheel">!</i></button>
        <button class="sbtn" data-act="home" title="Go home">${ICON.home}<span>Home</span></button>
      </div>
      <div class="house-btns" id="h-house" style="display:none">
        <button class="btn btn-orange" data-act="build">${ICON.hammer} Build</button>
        <button class="btn btn-blue" data-act="exithouse">🚪 Leave</button>
      </div>
    </div>
    <div class="hud-tr" id="h-right">
      <div class="minimap" id="h-mini" data-act="map"><canvas width="170" height="170"></canvas><div class="n">N</div><div class="zone-lbl" id="h-zone"></div></div>
      <div class="tr-btns">
        <button class="rbtn" data-act="mute" id="h-mute" title="Sound">${ICON.sound}</button>
        <button class="rbtn" data-act="settings" title="Settings">${ICON.gear}</button>
      </div>
      <div class="tasks" id="h-tasks"></div>
    </div>
    <div class="petbar" id="h-petbar"></div>
    <div class="actions" id="h-actions"></div>
    <div class="prompt" id="h-prompt"><div class="key">${isTouch() ? '👆' : 'E'}</div><span></span></div>
    <div class="joy" id="h-joy"><div class="knob"></div></div>
  `);
  els = {
    coins: $('#h-coins b'), gems: $('#h-gems b'), coinPill: $('#h-coins'), gemPill: $('#h-gems'),
    lvl: $('#h-lvl'), boost: $('#h-boost'), tracker: $('#h-tracker'), tasks: $('#h-tasks'), petbar: $('#h-petbar'),
    actions: $('#h-actions'), prompt: $('#h-prompt'), mini: $('#h-mini canvas'), zone: $('#h-zone'), world: $('#world-layer'),
    house: $('#h-house'), mute: $('#h-mute'),
  };
  els.miniCtx = els.mini.getContext('2d');
  initJoystick($('#h-joy'), $('#h-joy .knob'));
  shown.coins = G.state.coins; shown.gems = G.state.gems;
  els.coins.textContent = fmt(shown.coins); els.gems.textContent = fmt(shown.gems);

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a || a.closest('.modal')) return;
    const act = a.dataset.act;
    sfx('click');
    hudAct(act, a.dataset, e);
  });
  els.prompt.addEventListener('click', () => { if (G.prompt) G.prompt.use(); });

  // mobile buttons need press/hold semantics
  els.actions.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-hold]');
    if (!b) return;
    const k = b.dataset.hold;
    if (k === 'jump') { input.actions.add('jump'); input.touchJump = true; }
    if (k === 'down') input.touchDown = true;
  });
  const release = () => { input.touchJump = false; input.touchDown = false; };
  els.actions.addEventListener('pointerup', release);
  els.actions.addEventListener('pointercancel', release);
  els.actions.addEventListener('pointerleave', release);

  Object.assign(G.ui, {
    refreshHUD, refreshTasks, refreshPets, refreshBadges, refreshQuests: refreshTracker,
    toast, bigToast, coinFly, popText, levelUp, onboardDone, onEnterHouse, navigateTo,
  });
  refreshHUD(); refreshTasks(); refreshPets(); refreshBadges(); refreshTracker(); refreshActions();
  on('levelup', () => { refreshPets(); refreshTracker(); });
  setInterval(() => { refreshBadges(); refreshBoost(); refreshTaskTimers(); }, 1000);
}

function hudAct(act, d, e) {
  const U = G.ui;
  switch (act) {
    case 'bag': U.open('bag'); break;
    case 'pets': U.open('bag', 'pets'); break;
    case 'map': U.open('map'); break;
    case 'journal': U.open('journal'); break;
    case 'quests': U.open('quests'); break;
    case 'daily': U.open('daily'); break;
    case 'wheel': U.open('wheel'); break;
    case 'settings': U.open('settings'); break;
    case 'gems': U.open('freegems'); break;
    case 'home':
      if (G.inHouse) break;
      U.teleport('home');
      break;
    case 'boost': U.open('boost'); break;
    case 'mute': {
      const s = G.state.settings;
      const muted = s.music === 0 && s.sfx === 0;
      if (muted) { s.music = s._m || 0.5; s.sfx = s._s || 0.8; } else { s._m = s.music; s._s = s.sfx; s.music = 0; s.sfx = 0; }
      U.applyAudio();
      els.mute.innerHTML = s.music === 0 && s.sfx === 0 ? ICON.mute : ICON.sound;
      break;
    }
    case 'build': if (G.buildMode) U.closeBuild(); else U.openBuild(); break;
    case 'exithouse': G.house.exit(); break;
    case 'task': {
      const t = findTask(d.id);
      if (!t) break;
      const tgt = guideToTask(t);
      if (tgt) toast(`Follow the arrows to ${tgt.name}!`, { color: '#7dffd6', sub: TASKS[t.type].hint });
      else toast(TASKS[t.type].hint, { color: '#7dffd6' });
      refreshTasks();
      break;
    }
    case 'feed': {
      e.stopPropagation();
      const t = findTask(d.id);
      if (t && feedTask(t, d.item)) refreshTasks();
      break;
    }
    case 'throw': G.throwToy(); break;
    case 'holdtoy': G.holdToy(d.toy); refreshTasks(); refreshActions(); break;
    case 'gear': G.toggleGear(); refreshActions(); break;
    case 'ride': G.toggleRide(d.uid); break;
    case 'petcard': U.open('bag', 'pets', d.uid); break;
    case 'equip': U.open('bag', 'pets'); break;
    case 'hatchnow': U.hatchNow(d.uid); break;
    default: break;
  }
}
function findTask(id) { for (const p of G.pets) for (const t of p.tasks) if (t.id === id) return t; return null; }

// ---------------------------------------------------------------- currencies & level
function refreshHUD() {
  const s = G.state;
  const lv = els.lvl;
  lv.querySelector('.badge').textContent = s.level;
  lv.querySelector('.name').textContent = s.name;
  lv.querySelector('.xpbar i').style.width = Math.min(100, (s.xp / xpForLevel(s.level)) * 100) + '%';
  refreshBoost();
}
function refreshBoost() {
  const on = coinBoostActive();
  const b = els.boost;
  if (on) { b.classList.add('on'); b.innerHTML = `2x Coins ${fmtTime((G.state.boosts.coin2x - Date.now()) / 1000)}`; }
  else { b.classList.remove('on'); b.innerHTML = `${ICON.ad} 2x Coins`; }
}

// count-up animation for currency pills
function tickCurrencies(dt) {
  for (const k of ['coins', 'gems']) {
    const target = G.state[k];
    if (shown[k] !== target) {
      const diff = target - shown[k];
      const step = Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * Math.min(1, dt * 6)));
      shown[k] = Math.abs(step) >= Math.abs(diff) ? target : shown[k] + step;
      els[k].textContent = fmt(shown[k]);
    }
  }
}

export function coinFly(worldPos, kind, n) {
  const p = project(worldPos);
  const pill = kind === 'gems' ? els.gemPill : els.coinPill;
  const r = pill.getBoundingClientRect();
  const count = Math.min(8, 2 + Math.floor(n / 25));
  if (p) popText(worldPos, `+${fmt(n)}`, kind === 'gems' ? '#7fe0ff' : '#ffe066');
  for (let i = 0; i < count; i++) {
    const c = document.createElement('div');
    c.className = 'flycoin';
    c.innerHTML = kind === 'gems' ? ICON.gem : ICON.coin;
    const sx = p ? p.x : window.innerWidth / 2, sy = p ? p.y : window.innerHeight / 2;
    c.style.left = sx - 15 + (Math.random() - 0.5) * 40 + 'px';
    c.style.top = sy - 15 + (Math.random() - 0.5) * 40 + 'px';
    root.appendChild(c);
    setTimeout(() => {
      const cr = c.getBoundingClientRect();
      c.style.transform = `translate(${r.left + 8 - cr.left}px, ${r.top + 2 - cr.top}px) scale(.8)`;
      c.style.opacity = '0';
    }, 30 + i * 55);
    setTimeout(() => {
      c.remove();
      if (i === count - 1) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); }
      if (i % 2 === 0) sfx('coin');
    }, 800 + i * 55);
  }
  refreshHUD();
}

export function popText(worldPos, text, color = '#ffe066') {
  const p = project(worldPos);
  if (!p) return;
  const d = document.createElement('div');
  d.className = 'poptext';
  d.style.color = color;
  d.style.left = p.x + 'px'; d.style.top = p.y + 'px';
  d.style.transform = 'translate(-50%,-50%)';
  d.textContent = text;
  els.world.appendChild(d);
  setTimeout(() => d.remove(), 1250);
}

function project(pos) {
  v3.set(pos.x, pos.y, pos.z).project(G.camera);
  if (v3.z > 1) return null;
  return { x: (v3.x * 0.5 + 0.5) * window.innerWidth, y: (-v3.y * 0.5 + 0.5) * window.innerHeight };
}

// ---------------------------------------------------------------- tracker
function refreshTracker() {
  const t = els.tracker;
  const step = onboardStep();
  if (step) {
    t.classList.add('onboard');
    t.innerHTML = `<h4><span>⭐ Getting Started</span><span>${G.state.onboard + 1}/8</span></h4><div class="q">${esc(step.text)}</div><div class="muted">Reward: 🪙 ${step.coins}${step.gems ? ' + 💎 ' + step.gems : ''}</div>`;
    return;
  }
  t.classList.remove('onboard');
  const qs = G.state.daily.quests || [];
  t.innerHTML = `<h4><span>📋 Daily Quests</span><span>${qs.filter((q) => q.done).length}/${qs.length}</span></h4>` +
    qs.map((q) => `<div class="q ${q.done ? 'done' : ''}">${q.done ? '✅' : '▫️'} ${esc(q.text)}<div class="qbar"><i style="width:${(q.prog / q.n) * 100}%"></i></div></div>`).join('');
}
export function onboardDone(step) {
  bigToast('Nice!', `+${step.coins} coins${step.gems ? ` +${step.gems} gems` : ''}`, '#3fd17a');
  refreshTracker();
}

// ---------------------------------------------------------------- badges
function refreshBadges() {
  const s = G.state;
  const dq = s.daily.quests.filter((q) => q.done && !q.claimed).length + Object.values(s.achievements).filter((v) => v === 'done').length + (!s.daily.bonusClaimed && s.daily.quests.length && s.daily.quests.every((q) => q.claimed) ? 1 : 0);
  const d1 = $('#d-quests'); d1.textContent = dq; d1.classList.toggle('on', dq > 0);
  $('#d-daily').classList.toggle('on', loginClaimable());
  $('#d-wheel').classList.toggle('on', wheelReady());
  const eggsUnequipped = s.eggs.filter((e) => !s.equipped.includes(e.uid)).length;
  const db = $('#d-bag'); db.textContent = eggsUnequipped; db.classList.toggle('on', eggsUnequipped > 0 && s.equipped.length < petSlots(s.level));
  refreshTracker();
}

// ---------------------------------------------------------------- tasks
let lastTaskSig = '';
export function refreshTasks() {
  const list = [];
  for (const p of G.pets) for (const t of p.tasks) list.push(t);
  list.sort((a, b) => a.born - b.born);
  const sig = list.map((t) => t.id + (t.feeding ? 'f' : '')).join(',') + '|' + JSON.stringify(G.state.items) + '|' + (G.guideTask && G.guideTask.id) + '|' + G.state.heldToy + '|' + G.inHouse;
  lastTaskSig = sig;
  if (!list.length) { els.tasks.innerHTML = G.pets.length ? '<h4>Your pets are happy! 💕</h4>' : ''; return; }
  els.tasks.innerHTML = '<h4>Pet Needs</h4>' + list.map((t) => {
    const def = TASKS[t.type];
    const rec = t.ent.rec;
    const thumb = t.ent.isEgg ? eggThumb(rec.egg) : petThumb(rec);
    let sub = '', extra = '';
    if (def.item) {
      const owned = Object.keys(G.state.items).filter((k) => ITEMS[k] && ITEMS[k].use === def.item && G.state.items[k] > 0);
      if (owned.length && !t.feeding) extra = `<div class="feed">${owned.slice(0, 3).map((k) => `<button class="btn btn-green btn-xs" data-act="feed" data-id="${t.id}" data-item="${k}" title="${ITEMS[k].name}">${ITEMS[k].icon}${G.state.items[k]}</button>`).join('')}</div>`;
    }
    if (def.fetch && !def.spots || t.type === 'bored') {
      if (G.state.heldToy) extra = `<button class="btn btn-blue btn-xs" data-act="throw">🎾 Throw</button>`;
      else { const toy = ['frisbee', 'bone', 'ball'].find((k) => G.state.items[k] > 0); if (toy) extra = `<button class="btn btn-blue btn-xs" data-act="holdtoy" data-toy="${toy}">${ITEMS[toy].icon} Hold</button>`; }
    }
    if (def.walk) sub = `Walk ${Math.round((1 - t.prog) * def.walk)}m more`;
    else if (def.fetch && !def.spots) sub = `Throws: ${t.fetches || 0}/${def.fetch}`;
    else {
      const n = nearestTarget(t.type);
      sub = t.feeding ? 'Munching...' : n ? (n.kind === 'home' ? (G.inHouse ? 'Use furniture at home' : 'At home or ' + (def.spots ? G.world.zones[def.spots[0]].name : '')) : n.name) : def.hint;
    }
    return `<div class="tcard ${G.guideTask === t ? 'guided' : ''}" data-act="task" data-id="${t.id}">
      <div class="ti">${def.icon}<img src="${thumb}"></div>
      <div class="tt"><div class="tn">${def.name}</div><div class="ts">${esc(sub)}</div></div>${extra}
      <div class="tp" style="width:${t.prog * 100}%"></div><div class="tl" data-tl="${t.id}"></div></div>`;
  }).join('');
  refreshTaskTimers();
}
function refreshTaskTimers() {
  for (const el of els.tasks.querySelectorAll('[data-tl]')) {
    const t = findTask(el.dataset.tl);
    if (t) el.style.width = Math.max(0, (t.expires - G.time) / 240) * 100 + '%';
  }
  for (const p of G.pets) for (const t of p.tasks) {
    const card = els.tasks.querySelector(`[data-id="${t.id}"] .tp`);
    if (card) card.style.width = t.prog * 100 + '%';
  }
}

// ---------------------------------------------------------------- pet bar
export function refreshPets() {
  const s = G.state;
  const slots = petSlots(s.level);
  let html = '';
  for (const ent of G.pets) {
    const r = ent.rec;
    if (ent.isEgg) {
      const e = EGGS[r.egg];
      html += `<div class="pcard" style="--rc:#ffcf3a">
        <div class="top" data-act="petcard" data-uid="${r.uid}"><img src="${eggThumb(r.egg)}"><div><div class="nm">${esc(e.name)}</div><div class="ag">${ent.hatched ? 'Hatching!' : `Hatches in ${r.need - r.prog} task${r.need - r.prog === 1 ? '' : 's'}`}</div></div></div>
        <div class="bar"><i style="width:${(r.prog / r.need) * 100}%"></i><b>${r.prog}/${r.need}</b></div>
        ${!r.adUsed && !ent.hatched ? `<div class="acts"><button class="btn btn-purple btn-xs" data-act="hatchnow" data-uid="${r.uid}">${ICON.ad} Hatch now</button></div>` : ''}
      </div>`;
    } else {
      const sp = SPECIES[r.sp];
      const need = r.age < 5 ? tasksForStage(r.sp, r.age) : 1;
      const pct = r.age >= 5 ? 100 : (r.xp / need) * 100;
      const riding = G.player && G.player.mount === ent;
      html += `<div class="pcard" style="--rc:${RARITY[sp.r].color}">
        <div class="top" data-act="petcard" data-uid="${r.uid}"><img src="${petThumb(r)}"><div style="min-width:0"><div class="nm">${esc(petDisplayName(r))}</div><div class="ag">${r.glow ? ['', 'Glow ', 'Prism '][r.glow] : ''}${AGES[r.age]}</div></div></div>
        <div class="bar"><i style="width:${pct}%"></i><b>${r.age >= 5 ? 'MAX' : `${r.xp}/${need}`}</b></div>
        ${r.ride || r.fly ? `<div class="acts"><button class="btn ${riding ? 'btn-orange' : 'btn-blue'} btn-xs" data-act="ride" data-uid="${r.uid}">${riding ? 'Get off' : r.fly ? '🪽 Fly' : '🐎 Ride'}</button></div>` : ''}
      </div>`;
    }
  }
  if (G.pets.length < slots) html += `<div class="pcard add" data-act="equip" title="Equip a pet">+</div>`;
  else if (slots < 3) html += `<div class="pcard lock">🔒 Slot at Lv ${slots === 1 ? 5 : 12}</div>`;
  els.petbar.innerHTML = html;
  refreshActions();
}

export function refreshActions() {
  const s = G.state;
  let h = '';
  const touch = isTouch();
  const gears = ['hoverboard', 'scooter', 'skateboard'].filter((g) => s.gear[g]);
  if (G.state.heldToy) h += `<button class="abtn" data-act="throw">🎾<small>Throw (Q)</small></button>`;
  if (gears.length && !(G.player && G.player.mount)) h += `<button class="abtn ${s.activeGear ? 'on' : ''}" data-act="gear">${ITEMS[s.activeGear || gears[0]].icon}<small>${s.activeGear ? 'Hop off' : 'Ride'} (F)</small></button>`;
  if (touch) {
    const flying = G.player && G.player.mount && G.player.mount.rec.fly;
    h += `<div class="row">${flying ? `<button class="abtn" data-hold="down">⬇️<small>Down</small></button>` : ''}<button class="abtn big" data-hold="jump">⬆️<small>${flying ? 'Fly up' : 'Jump'}</small></button></div>`;
  }
  els.actions.innerHTML = h;
}

// ---------------------------------------------------------------- house
export function onEnterHouse(inside) {
  els.house.style.display = inside ? 'flex' : 'none';
  refreshTasks();
}

export function navigateTo(pos, label) {
  setGuide(pos, label);
  toast(`Follow the arrows to the ${label}!`, { color: '#7dffd6' });
}

// ---------------------------------------------------------------- level up
export function levelUp(level, coins, gems, unlock) {
  if (G.cinematic) { setTimeout(() => levelUp(level, coins, gems, unlock), 600); return; }
  document.querySelectorAll('.lvup').forEach((e) => e.remove());
  const d = document.createElement('div');
  d.className = 'lvup';
  d.innerHTML = `<div class="muted" style="font-weight:700;font-size:16px">LEVEL UP!</div><div class="n">${level}</div><h3>You're now level ${level}!</h3>
    <div class="row" style="justify-content:center;font-weight:700;font-size:18px">${ICON.coin.replace('<svg', '<svg class="ico"')} +${coins} &nbsp; ${ICON.gem.replace('<svg', '<svg class="ico"')} +${gems}</div>
    ${unlock ? `<div class="u">🎉 ${esc(unlock)}</div>` : ''}<button class="btn btn-green" style="margin-top:8px">Yay!</button>`;
  root.appendChild(d);
  const close = () => { d.remove(); };
  d.querySelector('button').addEventListener('click', () => { sfx('click'); close(); });
  setTimeout(close, 5200);
  refreshPets();
}

// ---------------------------------------------------------------- per-frame
const bubbleEls = new Map(), tagEls = new Map();
let miniT = 0;
export function updateHUD(dt) {
  tickCurrencies(dt);
  const W = window.innerWidth, H = window.innerHeight;
  const cam = G.camera;
  // pet task bubbles
  const seen = new Set();
  for (const p of G.pets) {
    if (!p.tasks.length || G.cinematic) continue;
    const key = p.rec.uid;
    seen.add(key);
    let el = bubbleEls.get(key);
    const sig = p.tasks.map((t) => t.type).join(',');
    if (!el) { el = document.createElement('div'); el.className = 'bubble'; els.world.appendChild(el); bubbleEls.set(key, el); }
    if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.innerHTML = p.tasks.map((t) => `<i>${TASKS[t.type].icon}</i>`).join(''); }
    const h = (p.riding ? 3.2 : p.isEgg ? 1.5 : 1.6 * (p.model.userData.baseScale || 1) + 0.5);
    v3.set(p.pos.x, p.pos.y + h, p.pos.z).project(cam);
    if (v3.z > 1 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) { el.style.display = 'none'; continue; }
    el.style.display = 'flex';
    const dist = cam.position.distanceTo(p.pos);
    const sc = Math.max(0.55, Math.min(1.1, 18 / dist));
    el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * W}px, ${(-v3.y * 0.5 + 0.5) * H}px) translate(-50%,-100%) scale(${sc})`;
  }
  for (const [k, el] of bubbleEls) if (!seen.has(k)) { el.remove(); bubbleEls.delete(k); }

  // name tags (player + nearby NPCs)
  const tags = [];
  if (G.player && !G.cinematic) tags.push({ id: 'me', pos: G.player.pos, h: G.player.mount ? 3.9 : 2.75, text: G.state.name, cls: 'me' });
  if (G.npcs && !G.inHouse) for (const n of G.npcs.list) {
    if (!n.model.visible) continue;
    const d = Math.hypot(n.pos.x - G.player.pos.x, n.pos.z - G.player.pos.z);
    if (d > (n.kind === 'flyer' ? 70 : 32)) continue;
    const sub = n.kind === 'keeper' ? ({ hatchery: 'Egg Seller', market: 'Shopkeeper', furniture: 'Furniture', hats: 'Hats & Style', vet: 'Doctor', school: 'Teacher', pizza: 'Chef', salon: 'Stylist', grotto: 'Glow Fusion' }[n.zone] || '') : n.kind === 'trader' ? 'Trader' : '';
    tags.push({ id: n.name + n.kind, pos: n.pos, h: n.kind === 'villager' && !n.riding ? 2.75 : n.kind === 'keeper' || n.kind === 'trader' ? 2.75 : 4.0, text: n.name, sub, cls: n.kind === 'keeper' || n.kind === 'trader' ? 'npc keep' : 'npc' });
  }
  const tseen = new Set();
  for (const t of tags) {
    tseen.add(t.id);
    let el = tagEls.get(t.id);
    if (!el) { el = document.createElement('div'); el.className = 'tag ' + t.cls; els.world.appendChild(el); tagEls.set(t.id, el); }
    const html = esc(t.text) + (t.sub ? `<small>${esc(t.sub)}</small>` : '');
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
    v3.set(t.pos.x, t.pos.y + t.h, t.pos.z).project(cam);
    if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { el.style.display = 'none'; continue; }
    el.style.display = 'block';
    el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * W}px, ${(-v3.y * 0.5 + 0.5) * H}px) translate(-50%,-100%)`;
  }
  for (const [k, el] of tagEls) if (!tseen.has(k)) { el.remove(); tagEls.delete(k); }

  // prompt
  const pr = G.prompt;
  if (pr && !G.modalCount && !G.cinematic) {
    els.prompt.classList.add('on');
    const label = (pr.icon ? pr.icon + ' ' : '') + pr.label;
    const sp = els.prompt.querySelector('span');
    if (sp.textContent !== label) sp.textContent = label;
  } else els.prompt.classList.remove('on');

  miniT -= dt;
  if (miniT <= 0) { miniT = 0.1; drawMinimap(); }
}

function drawMinimap() {
  const c = els.miniCtx, S = 170, mm = G.world.minimap;
  const p = G.player.pos;
  c.clearRect(0, 0, S, S);
  if (G.inHouse) {
    c.fillStyle = '#ffe8c2'; c.fillRect(0, 0, S, S);
    c.font = '700 54px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🏠', S / 2, S / 2);
    els.zone.textContent = 'Home Sweet Home';
    return;
  }
  const view = 150; // world meters across
  const px = (p.x / mm.span + 0.5) * mm.size, pz = (p.z / mm.span + 0.5) * mm.size;
  const sv = (view / mm.span) * mm.size;
  c.save();
  c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); c.clip();
  c.drawImage(mm.canvas, px - sv / 2, pz - sv / 2, sv, sv, 0, 0, S, S);
  const toS = (wx, wz) => [S / 2 + ((wx - p.x) / view) * S, S / 2 + ((wz - p.z) / view) * S];
  c.font = '15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const id in G.world.zones) {
    const z = G.world.zones[id];
    if (!z.icon || id === 'fountain') continue;
    const [x, y] = toS(z.x, z.z);
    if (x < -10 || y < -10 || x > S + 10 || y > S + 10) continue;
    c.fillText(z.icon, x, y);
  }
  if (G.collect && G.collect.gift) { const [x, y] = toS(G.collect.gift.x, G.collect.gift.z); c.font = '18px sans-serif'; c.fillText('🎁', Math.max(10, Math.min(S - 10, x)), Math.max(10, Math.min(S - 10, y))); }
  const gt = guideTarget();
  if (gt) {
    const [x, y] = toS(gt.x, gt.z);
    const cx = Math.max(12, Math.min(S - 12, x)), cy = Math.max(12, Math.min(S - 12, y));
    c.fillStyle = '#7dffd6'; c.strokeStyle = '#2b2350'; c.lineWidth = 3;
    c.beginPath(); c.arc(cx, cy, 7, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  // camera view cone + player arrow
  const cy = G.player.camYaw;
  c.fillStyle = 'rgba(255,255,255,.22)';
  c.beginPath(); c.moveTo(S / 2, S / 2);
  c.arc(S / 2, S / 2, 60, -Math.PI / 2 - cy - 0.6, -Math.PI / 2 - cy + 0.6); c.closePath(); c.fill();
  c.translate(S / 2, S / 2);
  c.rotate(-G.player.yaw + Math.PI);
  c.fillStyle = '#ffe066'; c.strokeStyle = '#2b2350'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 8); c.lineTo(0, 4); c.lineTo(-8, 8); c.closePath(); c.fill(); c.stroke();
  c.restore();
  // current area label
  let best = null, bd = 1e9;
  for (const id in G.world.zones) { const z = G.world.zones[id]; if (!z.name) continue; const d = Math.hypot(z.x - p.x, z.z - p.z); if (d < bd) { bd = d; best = z; } }
  const lbl = best && bd < 28 ? best.name : Math.hypot(p.x, p.z) < 46 ? 'Town Plaza' : 'Pawtopia';
  if (els.zone.textContent !== lbl) els.zone.textContent = lbl;
}

export { openModal, closeTopModal, FURNITURE, furnThumb, sdk };
