// Every modal panel in the game.
import { G, emit } from '../game/ctx.js';
import { openModal, closeAllModals, confirmBox, toast, bigToast, ICON, coin, gem, price } from './core.js';
import { refreshPets, refreshTasks, refreshActions } from './hud.js';
import { fmt, fmtTime, esc, msToMidnight, dayKey } from '../util.js';
import { sfx, audio } from '../audio.js';
import { sdk } from '../sdk.js';
import { SPECIES, SPECIES_LIST, EGGS, EGG_ORDER, RARITY, RARITY_ORDER, AGES, GLOW_NAMES, petValue, petTitle, petDisplayName, speciesOfEgg, tasksForStage, featuredEgg } from '../data/pets.js';
import { ITEMS, MARKET_ORDER, HATS, HAT_ORDER, FURNITURE, FURN_ORDER, WALLPAPERS, FLOORS, HOUSE_TIERS } from '../data/items.js';
import { ACHIEVEMENTS, LOGIN_REWARDS, WHEEL_PRIZES, petSlots, DAILY_BONUS } from '../data/quests.js';
import { spend, canAfford, addEgg, giveItem, addGems, claimAchievement, achievementProgress, grantReward, checkAchievements } from '../game/progress.js';
import { claimQuest, claimDailyBonus, loginClaimable, loginDayIndex, claimLogin, wheelReady, wheelAdSpinsLeft, spinWheel, grantWheel } from '../game/quests.js';
import { petThumb, eggThumb, furnThumb, hatThumb, speciesThumb } from '../gfx/thumbs.js';
import { ensureTraders, evaluate, doTrade, TRADER_MOOD } from '../game/trade.js';
import { TRADER_NAMES } from '../game/npcs.js';
import { HAIR_STYLES, SKIN_TONES, HAIR_COLORS, CLOTH_COLORS } from '../models/avatar.js';
import { ZONE_INFO } from '../world/town.js';
import { canHatch } from '../game/hatch.js';

const rc = (r) => RARITY[r].color;
const oddsHtml = (odds) => {
  let t = 0; for (const k in odds) t += odds[k];
  return `<div class="odds">${RARITY_ORDER.filter((k) => odds[k]).map((k) => `<span style="background:${rc(k)}">${Math.round((odds[k] / t) * 1000) / 10}%</span>`).join('')}</div>`;
};

function buy(cur, n) {
  if (!spend(cur, n)) { sfx('error'); toast(`Not enough ${cur === 'gems' ? 'gems' : 'coins'}!`, { color: '#ff6b6b', sub: cur === 'gems' ? 'Get free gems from quests, shards & the + button' : 'Complete pet tasks to earn coins' }); return false; }
  sfx('buy'); emit('buy'); G.save();
  return true;
}

// ================================================================ Hatchery
function eggShop() {
  const m = openModal({
    title: '🥚 Hatchery', color: '#ff9f3a',
    render: () => {
      const f = featuredEgg();
      return `<div class="banner">🍀 <span>Lucky Egg today: <b>${EGGS[f].name}</b> — double Legendary chance! Resets in ${fmtTime(msToMidnight() / 1000)}</span></div>
        <div class="grid">${EGG_ORDER.map((id) => {
          const e = EGGS[id];
          const locked = G.state.level < e.lvl;
          return `<div class="card ${locked ? 'locked' : ''}" style="--rc:${id === f ? '#ffd23f' : '#d6cfe8'}">
            ${id === f ? '<div class="badges"><b class="glow">LUCKY</b></div>' : ''}
            <img src="${eggThumb(id)}"><div class="t">${e.name}</div><div class="s">${e.blurb}</div>${oddsHtml(e.odds)}
            ${locked ? `<button class="btn btn-gray btn-sm" disabled>Level ${e.lvl}</button>` : `<button class="btn ${e.cur === 'gems' ? 'btn-purple' : 'btn-green'} btn-sm" data-act="buy" data-id="${id}">${price(e.price, e.cur)}</button>`}
          </div>`;
        }).join('')}</div>
        <p class="muted" style="text-align:center">Eggs hatch after you care for them. Equip an egg and complete its tasks!</p>`;
    },
    onAct: (a, d) => {
      if (a !== 'buy') return;
      const e = EGGS[d.id];
      if (!buy(e.cur, e.price)) return;
      const rec = addEgg(d.id);
      const slots = petSlots(G.state.level);
      if (G.state.equipped.length < slots) { G.equip(rec.uid); toast(`${e.name} equipped! Take care of it to hatch 🐣`, { color: '#ffcf3a' }); }
      else toast(`${e.name} added to your Backpack!`, { color: '#ffcf3a', sub: 'Swap it in from Backpack → Eggs' });
      G.fx.burst(G.player.pos, 'sparkle', 16, { color: '#ffe066' });
      m.refresh();
    },
  });
}

// ================================================================ Pet Mart
function market() {
  const tabs = [{ id: 'food', label: '🍎 Food' }, { id: 'toy', label: '🎾 Toys' }, { id: 'potion', label: '🧪 Potions' }, { id: 'gear', label: '🛹 Gear' }];
  const m = openModal({
    title: '🛒 Pet Mart', color: '#ff6b5a', tabs,
    render: (tab) => `<div class="grid">${MARKET_ORDER.filter((k) => ITEMS[k].cat === tab).map((k) => {
      const it = ITEMS[k];
      const own = tab === 'gear' ? !!G.state.gear[k] : (G.state.items[k] || 0);
      return `<div class="card"><div class="cnt">${tab === 'gear' ? (own ? '✔' : '') : own ? 'x' + own : ''}</div><div class="em">${it.icon}</div><div class="t">${it.name}</div><div class="s">${it.desc}</div>
        ${tab === 'gear' && own ? `<button class="btn ${G.state.activeGear === k ? 'btn-orange' : 'btn-blue'} btn-sm" data-act="equipgear" data-id="${k}">${G.state.activeGear === k ? 'Unequip' : 'Use'}</button>`
          : `<div class="row" style="justify-content:center;width:100%"><button class="btn ${it.cur === 'gems' ? 'btn-purple' : 'btn-green'} btn-sm" style="flex:1" data-act="buy" data-id="${k}" data-n="1">${price(it.price, it.cur)}</button>
             ${it.cat === 'food' ? `<button class="btn btn-blue btn-sm" data-act="buy" data-id="${k}" data-n="5">x5</button>` : ''}</div>`}
      </div>`;
    }).join('')}</div>`,
    onAct: (a, d) => {
      const it = ITEMS[d.id];
      if (a === 'buy') {
        const n = +d.n || 1;
        if ((it.cat === 'toy') && G.state.items[d.id] > 0) { toast('You already own this toy!', { color: '#ffcf3a' }); return; }
        if (!buy(it.cur, it.price * n)) return;
        if (it.cat === 'gear') { G.state.gear[d.id] = true; G.toggleGear(d.id); toast(`${it.name} ready! Press F or the ${it.icon} button`, { color: '#3aa7ff' }); }
        else { giveItem(d.id, n); toast(`Bought ${it.icon} ${it.name}${n > 1 ? ' x' + n : ''}`, { color: '#3fd17a' }); }
        if (it.cat === 'toy' && !G.state.heldToy) G.holdToy(d.id);
        refreshTasks(); refreshActions();
        m.refresh();
      }
      if (a === 'equipgear') { G.toggleGear(d.id); refreshActions(); m.refresh(); }
    },
  });
}

// ================================================================ Furniture store
function furnitureStore(tab0) {
  const tabs = [{ id: 'func', label: '🛏️ Useful' }, { id: 'decor', label: '🪴 Decor' }, { id: 'walls', label: '🎨 Walls & Floors' }, { id: 'house', label: '🏠 House' }];
  const m = openModal({
    title: '🛋️ Cozy Home Co.', color: '#4f9a5a', tabs, tab: tab0 || 'func',
    render: (tab) => {
      if (tab === 'walls') {
        const h = G.state.house;
        const sw = (list, owned, cur, act) => list.map((w) => `<div class="card" style="--rc:${cur === w.id ? 'var(--green)' : '#d6cfe8'}"><div style="width:70px;height:50px;border-radius:12px;background:${w.color};border:3px solid var(--ink)"></div><div class="t">${w.name}</div>
          ${owned.includes(w.id) ? `<button class="btn ${cur === w.id ? 'btn-gray' : 'btn-blue'} btn-sm" data-act="${act}" data-id="${w.id}">${cur === w.id ? 'Applied' : 'Apply'}</button>` : `<button class="btn btn-green btn-sm" data-act="${act}" data-id="${w.id}">${coin(w.price)}</button>`}</div>`).join('');
        return `<div class="sect">Wallpaper</div><div class="grid sm">${sw(WALLPAPERS, h.wallsOwned, h.wall, 'wall')}</div><div class="sect">Flooring</div><div class="grid sm">${sw(FLOORS, h.floorsOwned, h.floor, 'floor')}</div>`;
      }
      if (tab === 'house') {
        return `<div class="grid">${HOUSE_TIERS.map((t) => `<div class="card" style="--rc:${G.state.house.tier === t.id ? 'var(--green)' : '#d6cfe8'}"><div class="em">${['🏡', '🏠', '🏰'][t.id]}</div><div class="t">${t.name}</div><div class="s">${t.w}m × ${t.d}m of space</div>
          ${G.state.house.tier >= t.id ? `<button class="btn btn-gray btn-sm" disabled>${G.state.house.tier === t.id ? 'Your house' : 'Owned'}</button>` : `<button class="btn btn-green btn-sm" data-act="upgrade" data-id="${t.id}">${coin(t.price)}</button>`}</div>`).join('')}</div>
          <p class="muted" style="text-align:center">Upgrading keeps all your furniture. Bigger houses fit more stuff!</p>`;
      }
      return `<div class="grid">${FURN_ORDER.filter((k) => FURNITURE[k].cat === tab).map((k) => {
        const f = FURNITURE[k];
        const own = (G.state.furniture[k] || 0), placed = G.state.house.placed.filter((p) => p.id === k).length;
        return `<div class="card"><div class="cnt">${own + placed ? 'x' + (own + placed) : ''}</div><img src="${furnThumb(k)}"><div class="t">${f.name}</div>
          <div class="s">${f.use ? '✨ Helps with: ' + f.use.split(',').map((u) => u[0].toUpperCase() + u.slice(1)).join(', ') : `${f.w}×${f.d}`}</div>
          <button class="btn ${f.cur === 'gems' ? 'btn-purple' : 'btn-green'} btn-sm" data-act="buy" data-id="${k}">${price(f.price, f.cur || 'coins')}</button></div>`;
      }).join('')}</div>`;
    },
    onAct: (a, d) => {
      const h = G.state.house;
      if (a === 'buy') {
        const f = FURNITURE[d.id];
        if (!buy(f.cur || 'coins', f.price)) return;
        G.state.furniture[d.id] = (G.state.furniture[d.id] || 0) + 1;
        toast(`${f.name} sent to your house!`, { color: '#4f9a5a', sub: G.buildMode ? 'Pick it in the build bar to place it' : 'Go home and press Build to place it' });
        refreshBuild();
      }
      if (a === 'wall' || a === 'floor') {
        const list = a === 'wall' ? WALLPAPERS : FLOORS, owned = a === 'wall' ? h.wallsOwned : h.floorsOwned;
        const w = list.find((x) => x.id === d.id);
        if (!owned.includes(w.id)) { if (!buy('coins', w.price)) return; owned.push(w.id); }
        if (a === 'wall') G.house.setWall(w.id); else G.house.setFloor(w.id);
        toast(`${w.name} applied!`, { color: '#4f9a5a' });
      }
      if (a === 'upgrade') {
        const t = HOUSE_TIERS[+d.id];
        if (+d.id !== h.tier + 1) { toast('Upgrade one step at a time!', { color: '#ffcf3a' }); return; }
        if (!buy('coins', t.price)) return;
        G.house.upgrade(t.id);
        bigToast('House upgraded!', t.name, '#3fd17a');
        G.fx.confetti(G.player.pos, 80);
      }
      m.refresh();
    },
  });
}

// ================================================================ Hat Hut / Wardrobe
function hatShop() {
  const tabs = [{ id: 'hats', label: '🎩 Hats' }, { id: 'style', label: '👕 My Style' }];
  const m = openModal({
    title: '🎩 Hat Hut', color: '#ff4a6a', tabs,
    render: (tab) => {
      if (tab === 'hats') return `<p class="muted" style="margin-top:0">Hats fit you <b>and</b> your pets! Put them on pets from Backpack → Pets.</p><div class="grid sm">${HAT_ORDER.map((k) => {
        const h = HATS[k], own = G.state.hats.owned.includes(k), worn = G.state.hats.player === k;
        return `<div class="card" style="--rc:${worn ? 'var(--green)' : '#d6cfe8'}"><img src="${hatThumb(k)}" style="width:80px;height:80px"><div class="t">${h.name}</div>
          ${own ? `<button class="btn ${worn ? 'btn-orange' : 'btn-blue'} btn-sm" data-act="wear" data-id="${k}">${worn ? 'Take off' : 'Wear'}</button>` : `<button class="btn ${h.cur === 'gems' ? 'btn-purple' : 'btn-green'} btn-sm" data-act="buy" data-id="${k}">${price(h.price, h.cur)}</button>`}</div>`;
      }).join('')}</div>`;
      const a = G.state.avatar;
      const sw = (list, key) => `<div class="swatches">${list.map((c) => `<button class="sw ${a[key] === c ? 'on' : ''}" style="background:${c}" data-act="look" data-k="${key}" data-v="${c}"></button>`).join('')}</div>`;
      return `<div class="settings-row"><label>Skin</label>${sw(SKIN_TONES, 'skin')}</div>
        <div class="settings-row"><label>Hair style</label><div class="seg" style="flex-wrap:wrap">${HAIR_STYLES.map((h) => `<button class="${a.hair === h ? 'on' : ''}" data-act="look" data-k="hair" data-v="${h}">${h}</button>`).join('')}</div></div>
        <div class="settings-row"><label>Hair color</label>${sw(HAIR_COLORS, 'hairColor')}</div>
        <div class="settings-row"><label>Shirt</label>${sw(CLOTH_COLORS, 'shirt')}</div>
        <div class="settings-row"><label>Pants</label>${sw(['#3d4a6b', '#2b2b38', '#6b4a3a', '#3a6b8a', '#8a3a5a', '#ffffff', '#3fd17a', '#ff6fae'], 'pants')}</div>
        <p class="muted">Style changes are free — express yourself! ✨</p>`;
    },
    onAct: (a, d) => {
      if (a === 'buy') {
        const h = HATS[d.id];
        if (!buy(h.cur, h.price)) return;
        G.state.hats.owned.push(d.id);
        G.state.hats.player = d.id; G.player.setHat(d.id);
        toast(`${h.name} looks great on you!`, { color: '#ff4a6a' });
      }
      if (a === 'wear') { const id = G.state.hats.player === d.id ? null : d.id; G.state.hats.player = id; G.player.setHat(id); }
      if (a === 'look') { G.state.avatar[d.k] = d.v; G.player.rebuild(); G.save(); }
      m.refresh();
    },
  });
}

// ================================================================ Backpack
function bag(tab0, sel) {
  const tabs = [{ id: 'pets', label: '🐾 Pets' }, { id: 'eggs', label: '🥚 Eggs' }, { id: 'food', label: '🍎 Food' }, { id: 'toy', label: '🎾 Toys' }, { id: 'potion', label: '🧪 Potions' }, { id: 'gear', label: '🛹 Gear' }];
  const m = openModal({
    title: '🎒 Backpack', color: '#ff8a3d', tabs, tab: tab0 || 'pets', data: { sel: sel || null, potion: null },
    render: (tab, mm) => {
      const s = G.state;
      if (tab === 'pets') {
        if (mm.data.sel) return petDetail(mm.data.sel);
        if (!s.pets.length) return `<div class="empty">No pets yet! Hatch your egg by completing its tasks 🥚</div>`;
        const list = s.pets.slice().sort((a, b) => (s.equipped.includes(b.uid) - s.equipped.includes(a.uid)) || (RARITY[SPECIES[b.sp].r].order - RARITY[SPECIES[a.sp].r].order) || ((b.glow || 0) - (a.glow || 0)) || (b.age - a.age));
        return `${mm.data.potion ? `<div class="banner">${ITEMS[mm.data.potion].icon} Choose a pet to use the ${ITEMS[mm.data.potion].name} on! <button class="btn btn-gray btn-xs" data-act="cancelpot">Cancel</button></div>` : ''}
          <div class="muted" style="margin-bottom:8px">Equipped ${s.equipped.length}/${petSlots(s.level)} • ${s.pets.length} pets</div>
          <div class="grid sm">${list.map((p) => petCard(p)).join('')}</div>`;
      }
      if (tab === 'eggs') {
        if (!s.eggs.length) return `<div class="empty">No eggs. Buy one at the Hatchery! 🥚</div>`;
        return `<div class="grid sm">${s.eggs.map((e) => {
          const eq = s.equipped.includes(e.uid);
          return `<div class="card" style="--rc:${eq ? 'var(--green)' : '#d6cfe8'}">${eq ? '<div class="badges"><b class="eq">EQUIPPED</b></div>' : ''}<img src="${eggThumb(e.egg)}"><div class="t">${EGGS[e.egg].name}</div><div class="s">${e.prog}/${e.need} tasks</div>
            <button class="btn ${eq ? 'btn-gray' : 'btn-green'} btn-sm" data-act="${eq ? 'unequip' : 'equip'}" data-uid="${e.uid}">${eq ? 'Unequip' : 'Equip'}</button>
            ${eq ? `<button class="btn btn-purple btn-xs" data-act="gemhatch" data-uid="${e.uid}">Hatch now ${gem(15)}</button>` : ''}</div>`;
        }).join('')}</div>`;
      }
      const cat = tab;
      const ids = Object.keys(ITEMS).filter((k) => ITEMS[k].cat === cat && (cat === 'gear' ? s.gear[k] : s.items[k] > 0));
      if (!ids.length) return `<div class="empty">Nothing here yet. Visit Pet Mart! 🛒</div>`;
      return `<div class="grid sm">${ids.map((k) => {
        const it = ITEMS[k];
        let act = '';
        if (cat === 'food') act = `<div class="s">Use it from a task card</div>`;
        if (cat === 'toy') act = `<button class="btn ${s.heldToy === k ? 'btn-orange' : 'btn-blue'} btn-sm" data-act="hold" data-id="${k}">${s.heldToy === k ? 'Put away' : 'Hold'}</button>`;
        if (cat === 'potion') act = k === 'lucky' ? `<button class="btn btn-green btn-sm" data-act="lucky" ${s.luckyNext ? 'disabled' : ''}>${s.luckyNext ? 'Active!' : 'Activate'}</button>` : `<button class="btn btn-green btn-sm" data-act="potion" data-id="${k}">Use on pet</button>`;
        if (cat === 'gear') act = `<button class="btn ${s.activeGear === k ? 'btn-orange' : 'btn-blue'} btn-sm" data-act="gear" data-id="${k}">${s.activeGear === k ? 'Unequip' : 'Use'}</button>`;
        return `<div class="card"><div class="cnt">${cat === 'gear' ? '' : 'x' + s.items[k]}</div><div class="em">${it.icon}</div><div class="t">${it.name}</div><div class="s">${it.desc}</div>${act}</div>`;
      }).join('')}</div>`;
    },
    onAct: (a, d, mm) => {
      const s = G.state;
      switch (a) {
        case 'pet':
          if (mm.data.potion) { usePotion(mm.data.potion, d.uid, mm); return; }
          mm.data.sel = d.uid; break;
        case 'back': mm.data.sel = null; break;
        case 'equip': if (!G.equip(d.uid)) return; break;
        case 'unequip': G.unequip(d.uid); break;
        case 'rename': {
          const inp = mm.el.querySelector('.namebox input');
          const p = s.pets.find((x) => x.uid === d.uid);
          if (p && inp) { p.name = inp.value.trim().slice(0, 16); toast('Name saved!', { color: '#3fd17a' }); refreshPets(); G.save(); }
          break;
        }
        case 'acc': {
          const p = s.pets.find((x) => x.uid === d.uid);
          if (!p) return;
          p.acc = p.acc === d.id ? null : d.id;
          G.rebuildPetVisual(p.uid);
          break;
        }
        case 'usepot': usePotion(d.id, d.uid, mm); return;
        case 'gemhatch': {
          const ent = G.pets.find((p) => p.rec.uid === d.uid);
          if (!canHatch(ent)) { toast('This egg is already hatching!', { color: '#ffcf3a' }); return; }
          if (!buy('gems', 15)) return;
          mm.close();
          G.hatchEgg(ent);
          return;
        }
        case 'hold': G.holdToy(s.heldToy === d.id ? null : d.id); refreshTasks(); break;
        case 'potion': mm.data.potion = d.id; mm.tab = 'pets'; mm.data.sel = null; break;
        case 'cancelpot': mm.data.potion = null; break;
        case 'lucky': if (s.items.lucky > 0) { s.items.lucky--; if (!s.items.lucky) delete s.items.lucky; s.luckyNext = true; toast('🍀 Your next egg hatch has doubled Rare+ odds!', { color: '#3fd17a' }); } break;
        case 'gear': G.toggleGear(d.id); refreshActions(); break;
        default: break;
      }
      mm.refresh();
    },
  });
  return m;
}

function petCard(p) {
  const sp = SPECIES[p.sp], eq = G.state.equipped.includes(p.uid);
  return `<div class="card" style="--rc:${rc(sp.r)};cursor:pointer" data-act="pet" data-uid="${p.uid}">
    <div class="badges">${eq ? '<b class="eq">EQUIPPED</b>' : ''}${p.glow ? `<b class="glow">${GLOW_NAMES[p.glow]}</b>` : ''}${p.fly ? '<b>FLY</b>' : ''}${p.ride ? '<b>RIDE</b>' : ''}</div>
    <img src="${petThumb(p)}"><div class="t">${esc(petDisplayName(p))}</div><div class="s">${AGES[p.age]}</div><span class="r">${RARITY[sp.r].name}</span></div>`;
}

function petDetail(uid) {
  const s = G.state;
  const p = s.pets.find((x) => x.uid === uid);
  if (!p) return '<div class="empty">Pet not found</div>';
  const sp = SPECIES[p.sp], eq = s.equipped.includes(uid);
  const need = p.age < 5 ? tasksForStage(p.sp, p.age) : 0;
  const pots = ['grow', 'ride', 'fly'].map((k) => {
    const n = s.items[k] || 0;
    const dis = (k === 'grow' && p.age >= 5) || (k === 'ride' && p.ride) || (k === 'fly' && p.fly);
    return `<button class="btn ${n ? 'btn-purple' : 'btn-gray'} btn-sm" data-act="usepot" data-id="${k}" data-uid="${uid}" ${dis ? 'disabled' : ''}>${ITEMS[k].icon} ${ITEMS[k].name} (${n})</button>`;
  }).join('');
  const hats = s.hats.owned;
  return `<button class="btn btn-gray btn-sm" data-act="back">← All pets</button>
    <div class="pdetail" style="margin-top:10px;--rc:${rc(sp.r)}">
      <div class="big"><img src="${petThumb(p)}"></div>
      <div class="info">
        <h3>${esc(petDisplayName(p))}</h3>
        <div class="stat"><span style="background:${rc(sp.r)};color:#fff;border-color:${rc(sp.r)}">${RARITY[sp.r].name}</span><span>${esc(petTitle(p))}</span><span>${AGES[p.age]}</span><span>${EGGS[sp.egg].name}</span><span>Value ${petValue(p)}</span></div>
        ${p.age < 5 ? `<div class="muted">Grows up after ${need - p.xp} more task${need - p.xp === 1 ? '' : 's'} (${p.xp}/${need})</div>` : `<div class="muted">✨ Majestic! Fuse 4 Majestic ${sp.name}s at the Glow Grotto for a ${p.glow ? 'Prism' : 'Glow'} pet!</div>`}
        <div class="namebox"><input maxlength="16" placeholder="Give a name..." value="${esc(p.name || '')}"><button class="btn btn-blue btn-sm" data-act="rename" data-uid="${uid}">Save</button></div>
        <div class="row"><button class="btn ${eq ? 'btn-gray' : 'btn-green'}" data-act="${eq ? 'unequip' : 'equip'}" data-uid="${uid}">${eq ? 'Unequip' : 'Equip'}</button></div>
        <div class="sect" style="margin:4px 0 0">Potions</div><div class="row">${pots}</div>
        <div class="sect" style="margin:4px 0 0">Accessory ${hats.length ? '' : '<span class="muted">(buy hats at the Hat Hut)</span>'}</div>
        <div class="row">${hats.map((h) => `<button class="btn ${p.acc === h ? 'btn-orange' : 'btn-blue'} btn-xs" data-act="acc" data-id="${h}" data-uid="${uid}">${HATS[h].name}</button>`).join('')}</div>
      </div></div>`;
}

function usePotion(id, uid, mm) {
  const s = G.state;
  const p = s.pets.find((x) => x.uid === uid);
  if (!p) return;
  if (!(s.items[id] > 0)) {
    toast(`You need a ${ITEMS[id].name} — get one at Pet Mart (${ITEMS[id].price} 💎)`, { color: '#ffcf3a' });
    return;
  }
  if (id === 'grow' && p.age >= 5) return;
  if (id === 'ride' && p.ride) return;
  if (id === 'fly' && p.fly) return;
  s.items[id]--; if (!s.items[id]) delete s.items[id];
  if (id === 'grow') { p.age++; p.xp = 0; if (p.age >= 5) s.stats.majestic++; emit('ageup', p); }
  if (id === 'ride') p.ride = true;
  if (id === 'fly') p.fly = true;
  G.rebuildPetVisual(uid, true);
  sfx('levelup');
  bigToast(`${petDisplayName(p)}`, id === 'grow' ? `Grew to ${AGES[p.age]}!` : id === 'ride' ? 'is now rideable! 🐎' : 'can fly now! 🪽', '#b46bff');
  checkAchievements();
  mm.data.potion = null; mm.data.sel = uid; mm.tab = 'pets';
  refreshPets();
  mm.refresh();
  G.save();
}

// ================================================================ Map / teleport
function mapPanel() {
  const spots = ['home', 'fountain', 'hatchery', 'market', 'furniture', 'hats', 'school', 'vet', 'pizza', 'salon', 'playground', 'beach', 'camp', 'grotto', 'trade', 'farm', 'pond', 'lighthouse'];
  const m = openModal({
    title: '🗺️ Island Map', color: '#3fae6a',
    render: () => {
      const mm = G.world.minimap;
      const pos = (x, z) => `left:${(x / mm.span + 0.5) * 100}%;top:${(z / mm.span + 0.5) * 100}%`;
      const p = G.inHouse ? G.world.zones.home : G.player.pos;
      return `<div class="mapwrap"><div class="bigmap"><canvas width="512" height="512" id="bigmap"></canvas>
        ${spots.map((id) => { const z = G.world.zones[id]; return z ? `<span class="mk" style="${pos(z.x, z.z)}" title="${esc(z.name)}" data-act="tp" data-id="${id}">${z.icon}</span>` : ''; }).join('')}
        <div class="me" style="${pos(p.x, p.z)}"></div></div>
        <div class="tplist">${spots.map((id) => { const z = G.world.zones[id]; return z ? `<button class="btn btn-blue btn-sm" data-act="tp" data-id="${id}">${z.icon} ${esc(z.name)}</button>` : ''; }).join('')}</div></div>`;
    },
    after: () => { const c = document.getElementById('bigmap'); if (c) c.getContext('2d').drawImage(G.world.minimap.canvas, 0, 0); },
    onAct: (a, d) => { if (a === 'tp') { m.close(); G.ui.teleport(d.id); } },
  });
}

let teleporting = false;
async function teleport(id) {
  const z = G.world.zones[id];
  if (!z || teleporting) return;
  if (G.inHouse && id === 'home') return;
  if (G.buildMode) closeBuild();
  teleporting = true;
  try { await sdk.midgame(); } finally { teleporting = false; }
  if (id === 'home') {
    if (G.player.mount) G.toggleRide(G.player.mount.rec.uid);
    G.house.enter(true);
    return;
  }
  if (G.inHouse) G.house.exit();
  if (G.player.mount) G.toggleRide(G.player.mount.rec.uid);
  const a = Math.atan2(-z.z, -z.x);
  const r = id === 'home' ? 0 : Math.min(3, (z.r || 4) * 0.5);
  G.player.teleport(z.x + Math.cos(a) * r, z.z + Math.sin(a) * r);
  G.player.camYaw = Math.atan2(z.x, z.z) + (id === 'home' ? Math.PI : 0);
  if (id === 'home') G.player.camYaw = 0;
  sfx('whoosh');
  G.fx.burst(G.player.pos, 'sparkle', 20, { color: '#7dffd6' });
}

// ================================================================ Journal
function journal() {
  const tabs = EGG_ORDER.map((e) => ({ id: e, label: EGGS[e].name.replace(' Egg', '') }));
  tabs.push({ id: 'stats', label: '📊 Stats' });
  const m = openModal({
    title: '📖 Pet Journal', color: '#9b6bff', tabs,
    render: (tab) => {
      const s = G.state;
      const total = SPECIES_LIST.length, found = Object.keys(s.discovered).length;
      const head = `<div class="banner">📖 Discovered <b>${found} / ${total}</b> species <div style="flex:1;height:14px;border-radius:99px;background:#fff;border:2px solid var(--ink);overflow:hidden"><div style="height:100%;width:${(found / total) * 100}%;background:linear-gradient(90deg,#b46bff,#ff6fae)"></div></div> ⭐ Shards ${s.shards.length}/${G.collect.shardTotal}</div>`;
      if (tab === 'stats') {
        const st = s.stats;
        const rows = [['Pet tasks completed', st.tasks], ['Eggs hatched', st.hatched], ['Legendaries hatched', st.legendary], ['Pets grown to Majestic', st.majestic], ['Glow fusions', st.fused], ['Total coins earned', st.coinsEarned], ['Head pats given', st.pats], ['Gifts opened', st.gifts], ['Trades made', st.trades], ['Distance walked', st.walked + 'm'], ['Best login streak', st.bestStreak + ' days'], ['Play time', fmtTime(s.playTime)]];
        return head + `<div class="grid sm">${rows.map(([k, v]) => `<div class="card"><div class="s">${k}</div><div class="t" style="font-size:22px">${typeof v === 'number' ? fmt(v) : v}</div></div>`).join('')}</div>`;
      }
      const list = speciesOfEgg(tab);
      const got = list.filter((sp) => s.discovered[sp.id]).length;
      const done = got === list.length;
      const claimed = (s.setRewards || {})[tab];
      return head + `<div class="sect">${EGGS[tab].name} — ${got}/${list.length} ${done ? (claimed ? '✅ Set complete!' : `<button class="btn btn-purple btn-sm" data-act="setclaim" data-id="${tab}">Claim set reward ${gem(30)}</button>`) : `<span class="muted">Complete the set for ${gem(30)}</span>`}</div>
        <div class="grid sm">${list.sort((a, b) => RARITY[a.r].order - RARITY[b.r].order).map((sp) => {
          const d = s.discovered[sp.id];
          return `<div class="card" style="--rc:${rc(sp.r)}"><img src="${speciesThumb(sp.id)}" style="${d ? '' : 'filter:brightness(0) opacity(.28)'}"><div class="t">${d ? sp.name : '???'}</div><span class="r">${RARITY[sp.r].name}</span>${d ? `<div class="s">Owned ${d.n}x${d.glow ? ' • ✨' : ''}</div>` : '<div class="s">Not found yet</div>'}</div>`;
        }).join('')}</div>`;
    },
    onAct: (a, d) => {
      if (a === 'setclaim') {
        G.state.setRewards = G.state.setRewards || {};
        if (G.state.setRewards[d.id]) return;
        G.state.setRewards[d.id] = true;
        addGems(30);
        sfx('levelup');
        bigToast('Set complete!', `${EGGS[d.id].name} collection +30 💎`, '#b46bff');
        m.refresh();
      }
    },
  });
}

// ================================================================ Quests & achievements
function quests() {
  const m = openModal({
    title: '⭐ Quests', color: '#ffb52e', tabs: [{ id: 'daily', label: '📋 Daily' }, { id: 'ach', label: '🏆 Achievements' }],
    render: (tab) => {
      const s = G.state;
      if (tab === 'daily') {
        const qs = s.daily.quests;
        const all = qs.every((q) => q.claimed);
        return `<div class="muted" style="margin-bottom:8px">New quests in ${fmtTime(msToMidnight() / 1000)}</div>
          ${qs.map((q, i) => `<div class="qrow ${q.done ? 'done' : ''}"><div class="qi">${q.claimed ? '✅' : q.done ? '🎁' : '📋'}</div><div class="qt"><b>${esc(q.text)}</b><div class="qb"><i style="width:${(q.prog / q.n) * 100}%"></i></div><div class="muted">${fmt(q.prog)}/${fmt(q.n)}</div></div>
            <div class="rw">${coin(q.coins)} ${gem(q.gems)}</div>${q.claimed ? '<button class="btn btn-gray btn-sm" disabled>Claimed</button>' : `<button class="btn btn-green btn-sm" data-act="claim" data-i="${i}" ${q.done ? '' : 'disabled'}>Claim</button>`}</div>`).join('')}
          <div class="qrow" style="background:linear-gradient(90deg,#fff6d6,#ffe6f3)"><div class="qi">🎁</div><div class="qt"><b>Daily Bonus Chest</b><div class="muted">Claim all 3 quests to unlock</div></div><div class="rw">${coin(DAILY_BONUS.coins)} ${gem(DAILY_BONUS.gems)}</div>
            ${s.daily.bonusClaimed ? '<button class="btn btn-gray btn-sm" disabled>Opened</button>' : `<button class="btn btn-purple btn-sm" data-act="bonus" ${all ? '' : 'disabled'}>Open</button>`}</div>`;
      }
      return ACHIEVEMENTS.map((a) => {
        const st = s.achievements[a.id];
        const pr = achievementProgress(a);
        return `<div class="qrow ${st ? 'done' : ''}"><div class="qi">${st === 'claimed' ? '🏆' : st ? '🎁' : '🔒'}</div><div class="qt"><b>${a.name}</b><div class="muted">${a.desc}</div><div class="qb"><i style="width:${(pr / a.n) * 100}%"></i></div></div>
          <div class="rw">${gem(a.gems)}</div>${st === 'claimed' ? '<button class="btn btn-gray btn-sm" disabled>Done</button>' : `<button class="btn btn-green btn-sm" data-act="ach" data-id="${a.id}" ${st === 'done' ? '' : 'disabled'}>Claim</button>`}</div>`;
      }).join('');
    },
    onAct: (a, d) => {
      if (a === 'claim') { claimQuest(+d.i); G.fx.burst(G.player.pos, 'coins', 10); }
      if (a === 'bonus') claimDailyBonus();
      if (a === 'ach') claimAchievement(d.id);
      G.save();
      m.refresh();
    },
  });
}

// ================================================================ Daily login
function daily() {
  const m = openModal({
    title: '📅 Daily Rewards', color: '#ff5a5a', size: 'md',
    render: () => {
      const s = G.state;
      const idx = loginDayIndex();
      const can = loginClaimable();
      return `<p style="text-align:center;font-weight:700;margin-top:0">🔥 Login streak: ${s.daily.streak} day${s.daily.streak === 1 ? '' : 's'}! Come back every day for bigger rewards.</p>
        <div class="cal">${LOGIN_REWARDS.map((r, i) => `<div class="day ${i < idx || (i === idx && !can) ? 'past' : ''} ${i === idx && can ? 'today' : ''} ${r.big ? 'big' : ''}"><div class="dn">Day ${i + 1}</div>
          <div class="dr">${r.coins ? ICON.coin.replace('<svg', '<svg style="width:38px;height:38px"') : r.gems ? ICON.gem.replace('<svg', '<svg style="width:38px;height:38px"') : r.egg ? `<img src="${eggThumb(r.egg)}" style="width:46px;height:46px">` : ITEMS[r.item].icon}</div><div class="dl">${r.label}</div></div>`).join('')}</div>
        <div class="row" style="justify-content:center;margin-top:14px">${can ? `<button class="btn btn-green" data-act="claim">Claim!</button><button class="btn btn-purple" data-act="claim2">${ICON.ad.replace('<svg', '<svg class="ico"')} Claim x2</button>` : `<button class="btn btn-gray" disabled>Next reward in ${fmtTime(msToMidnight() / 1000)}</button>`}</div>`;
    },
    onAct: async (a) => {
      if (a === 'claim') { const t = claimLogin(false); if (t) bigToast('Daily reward!', t, '#ff5a5a'); }
      if (a === 'claim2') {
        const ok = await sdk.rewarded();
        if (!ok) { toast('Ad not available right now — claimed normal reward', { color: '#ffcf3a' }); }
        const t = claimLogin(ok);
        if (t) bigToast(ok ? 'Double reward!' : 'Daily reward!', t, '#ff5a5a');
      }
      G.save();
      m.refresh();
    },
  });
}

// ================================================================ Lucky wheel
function wheel() {
  let spinning = false, rot = 0;
  const m = openModal({
    title: '🎡 Lucky Wheel', color: '#ff6fae', size: 'md',
    render: () => {
      const ready = wheelReady();
      const ads = wheelAdSpinsLeft();
      return `<div class="wheel-wrap"><div class="wheel-box"><div class="pointer"></div><canvas id="wheelc" width="400" height="400" style="transform:rotate(${rot}deg)"></canvas><div class="hub">⭐</div></div>
        <div class="row" style="justify-content:center">${ready ? '<button class="btn btn-green" data-act="spin">Spin for FREE!</button>' : `<button class="btn btn-gray" disabled>Free spin in ${fmtTime((G.state.wheel.next - Date.now()) / 1000)}</button>`}
        <button class="btn btn-purple" data-act="adspin" ${ads ? '' : 'disabled'}>${ICON.ad.replace('<svg', '<svg class="ico"')} Spin (${ads} left)</button></div>
        <div class="muted">Jackpot: a Wing Potion that lets your pet fly! 🪽</div></div>`;
    },
    after: () => {
      const c = document.getElementById('wheelc');
      if (!c) return;
      const x = c.getContext('2d');
      const n = WHEEL_PRIZES.length, R = 196;
      x.clearRect(0, 0, 400, 400);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
        x.beginPath(); x.moveTo(200, 200); x.arc(200, 200, R, a0, a1); x.closePath();
        x.fillStyle = WHEEL_PRIZES[i].color; x.fill();
        x.lineWidth = 5; x.strokeStyle = '#2b2350'; x.stroke();
        x.save(); x.translate(200, 200); x.rotate((a0 + a1) / 2);
        x.textAlign = 'right'; x.textBaseline = 'middle'; x.font = '700 26px Fredoka, sans-serif';
        const p = WHEEL_PRIZES[i];
        x.fillStyle = '#2b2350';
        x.fillText((p.coins ? '🪙' : p.gems ? '💎' : p.egg ? '🥚' : ITEMS[p.item].icon) + ' ' + p.label, R - 16, 2);
        x.restore();
      }
      x.beginPath(); x.arc(200, 200, R, 0, Math.PI * 2); x.lineWidth = 8; x.strokeStyle = '#2b2350'; x.stroke();
    },
    onAct: async (a) => {
      if (spinning || (a !== 'spin' && a !== 'adspin')) return;
      if (a === 'spin' && !wheelReady()) return;
      if (a === 'adspin' && !wheelAdSpinsLeft()) return;
      spinning = true;
      if (a === 'adspin') { const ok = await sdk.rewarded(); if (!ok) { spinning = false; toast('Ad not available right now, try again soon!', { color: '#ffcf3a' }); return; } }
      const idx = spinWheel(a === 'adspin');
      const n = WHEEL_PRIZES.length;
      const target = 360 - ((idx + 0.5) / n) * 360 + (Math.random() - 0.5) * (300 / n);
      rot = rot - (rot % 360) + 360 * 6 + target;
      const c = document.getElementById('wheelc');
      if (c) c.style.transform = `rotate(${rot}deg)`;
      let ticks = 0;
      const tick = setInterval(() => { sfx('spin'); if (++ticks > 30) clearInterval(tick); }, 140);
      setTimeout(() => {
        spinning = false;
        const txt = grantWheel(idx);
        const p = WHEEL_PRIZES[idx];
        sfx(p.jackpot ? 'levelup' : 'gift');
        bigToast(p.jackpot ? 'JACKPOT!' : 'You won!', txt, p.color);
        if (p.jackpot) sdk.happytime();
        G.fx.confetti(G.player.pos, 50);
        G.save();
        if (!m.closed) m.refresh();
      }, 4600);
    },
  });
}

// ================================================================ Trading
function trade(idx) {
  ensureTraders();
  const st = { want: null, give: [] };
  const m = openModal({
    title: `🤝 ${TRADER_NAMES[idx]}`, color: '#3aa7ff',
    render: () => {
      const stock = G.state.trade.traders[idx] || [];
      const ev = st.want ? evaluate(idx, st.want, st.give) : null;
      const pct = ev ? Math.max(0, Math.min(100, ev.ratio * 60)) : 0;
      const mine = G.state.pets.slice().sort((a, b) => petValue(b) - petValue(a));
      return `<div class="banner">💬 "${TRADER_MOOD[idx].line}" <span class="muted">New stock in ${fmtTime((G.state.trade.refreshAt - Date.now()) / 1000)}</span>
          <button class="btn btn-purple btn-xs" data-act="refresh">${ICON.ad.replace('<svg', '<svg class="ico"')} New stock</button></div>
        <div class="trade-cols">
          <div><div class="sect">1. Pick a pet you want</div><div class="grid sm">${stock.map((p) => `<div class="card ${st.want === p.uid ? 'sel' : ''}" style="--rc:${rc(SPECIES[p.sp].r)};cursor:pointer" data-act="want" data-uid="${p.uid}">
            <div class="badges">${p.glow ? '<b class="glow">Glow</b>' : ''}${p.fly ? '<b>FLY</b>' : ''}${p.ride ? '<b>RIDE</b>' : ''}</div><img src="${petThumb(p)}"><div class="t">${SPECIES[p.sp].name}</div><div class="s">${AGES[p.age]}</div><span class="r">${RARITY[SPECIES[p.sp].r].name}</span></div>`).join('')}</div></div>
          <div><div class="sect">2. Offer your pets (up to 4)</div>${mine.length ? `<div class="grid sm" style="max-height:330px;overflow:auto">${mine.map((p) => `<div class="card ${st.give.includes(p.uid) ? 'sel' : ''}" style="--rc:${rc(SPECIES[p.sp].r)};cursor:pointer" data-act="give" data-uid="${p.uid}">
            <div class="badges">${p.glow ? '<b class="glow">Glow</b>' : ''}${p.fly ? '<b>FLY</b>' : ''}${p.ride ? '<b>RIDE</b>' : ''}</div><img src="${petThumb(p)}"><div class="t">${esc(petDisplayName(p))}</div><div class="s">${AGES[p.age]}</div></div>`).join('')}</div>` : '<div class="empty">You have no pets to trade yet.</div>'}</div>
        </div>
        <div class="sect">Trade meter</div>
        <div class="meter"><i style="left:${pct}%"></i><span style="left:0">Unfair</span><span style="left:52%">Fair</span><span style="right:0">Great for them</span></div>
        <div class="row" style="justify-content:center;margin-top:26px"><button class="btn btn-green" data-act="accept" ${ev && ev.ok && G.state.pets.length > st.give.length ? '' : 'disabled'}>${ev && !ev.ok ? 'Offer more value...' : 'Make the trade!'}</button></div>`;
    },
    onAct: async (a, d) => {
      if (a === 'want') st.want = d.uid;
      if (a === 'give') { const i = st.give.indexOf(d.uid); if (i >= 0) st.give.splice(i, 1); else if (st.give.length < 4) st.give.push(d.uid); }
      if (a === 'refresh') { const ok = await sdk.rewarded(); if (ok) { ensureTraders(true); st.want = null; } }
      if (a === 'accept') {
        const got = doTrade(idx, st.want, st.give);
        if (got) {
          sfx('levelup');
          bigToast('Trade complete!', `You got a ${petTitle(got)}!`, '#3aa7ff');
          G.fx.confetti(G.player.pos, 50);
          st.want = null; st.give = [];
          G.save();
        }
      }
      m.refresh();
    },
  });
}

// ================================================================ Glow fusion
function grotto() {
  const m = openModal({
    title: '✨ Glow Grotto', color: '#2b2350',
    render: () => {
      const groups = {};
      for (const p of G.state.pets) {
        if ((p.glow || 0) >= 2) continue;
        const k = p.sp + ':' + (p.glow || 0);
        (groups[k] = groups[k] || { sp: p.sp, glow: p.glow || 0, all: [], maj: [] }).all.push(p);
        if (p.age >= 5) groups[k].maj.push(p);
      }
      const list = Object.values(groups).sort((a, b) => b.maj.length - a.maj.length);
      return `<div class="banner">✨ Bring <b>4 Majestic pets of the same kind</b> here to fuse them into one shimmering <b>Glow</b> pet. Fuse 4 Majestic Glow pets for a rainbow <b>Prism</b> pet!</div>
        ${list.length ? `<div class="grid">${list.map((g) => {
          const ready = g.maj.length >= 4;
          return `<div class="card" style="--rc:${ready ? '#7dffd6' : '#d6cfe8'}"><img src="${petThumb({ sp: g.sp, age: 5, glow: g.glow + 1 })}"><div class="t">${GLOW_NAMES[g.glow + 1]} ${SPECIES[g.sp].name}</div>
            <div class="s">Majestic ${g.glow ? 'Glow ' : ''}${SPECIES[g.sp].name}: ${g.maj.length}/4</div>
            <button class="btn ${ready ? 'btn-purple' : 'btn-gray'} btn-sm" data-act="fuse" data-k="${g.sp}:${g.glow}" ${ready ? '' : 'disabled'}>${ready ? 'FUSE!' : 'Need ' + (4 - g.maj.length) + ' more'}</button></div>`;
        }).join('')}</div>` : '<div class="empty">Raise your pets to Majestic to fuse them here!</div>'}`;
    },
    onAct: (a, d) => {
      if (a !== 'fuse') return;
      const [sp, glow] = d.k.split(':');
      const maj = G.state.pets.filter((p) => p.sp === sp && (p.glow || 0) === +glow && p.age >= 5).slice(0, 4);
      if (maj.length < 4) return;
      const res = G.fuse(maj.map((p) => p.uid));
      if (res) { m.close(); }
    },
  });
}

// ================================================================ Settings
function settings() {
  const m = openModal({
    title: '⚙️ Settings', color: '#7d849a', size: 'md', cur: false,
    render: () => {
      const s = G.state.settings;
      return `<div class="settings-row"><label>🎵 Music</label><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music"></div>
        <div class="settings-row"><label>🔊 Sounds</label><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-k="sfx"></div>
        <div class="settings-row"><label>🖱️ Camera speed</label><input type="range" min="0.3" max="2.5" step="0.1" value="${s.sens}" data-k="sens"></div>
        <div class="settings-row"><label>🖥️ Graphics</label><div class="seg">${['auto', 'low', 'medium', 'high'].map((q) => `<button class="${s.quality === q ? 'on' : ''}" data-act="quality" data-q="${q}">${q}</button>`).join('')}</div></div>
        <div class="settings-row"><label>📛 Your name</label><input class="field" maxlength="16" value="${esc(G.state.name)}" id="nm"><button class="btn btn-blue btn-sm" data-act="name">Save</button></div>
        <div class="sect">Controls</div>
        <div class="keys"><kbd>WASD / Arrows</kbd><span>Move</span><kbd>Mouse drag</kbd><span>Rotate camera (wheel = zoom)</span><kbd>Space</kbd><span>Jump / fly up</span><kbd>Shift / C</kbd><span>Fly down</span><kbd>E</kbd><span>Interact</span><kbd>Q</kbd><span>Throw toy</span><kbd>F</kbd><span>Use board / scooter</span><kbd>G</kbd><span>Ride or fly your pet</span><kbd>B / M</kbd><span>Backpack / Map</span><kbd>Click pet</kbd><span>Head pat 💕</span></div>
        <div class="sect">Danger zone</div><button class="btn btn-red btn-sm" data-act="reset">Reset all progress</button>`;
    },
    after: (mm) => {
      mm.el.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => {
        G.state.settings[r.dataset.k] = +r.value;
        G.ui.applyAudio();
      }));
    },
    onAct: (a, d, mm) => {
      if (a === 'quality') { G.state.settings.quality = d.q; G.save(); toast('Graphics setting saved — applies on next load', { color: '#7d849a' }); G.applyQuality && G.applyQuality(); }
      if (a === 'name') { const v = mm.el.querySelector('#nm').value.trim().slice(0, 16); if (v) { G.state.name = v; G.house.buildExterior(); G.ui.refreshHUD(); toast('Name saved!', { color: '#3fd17a' }); G.save(); } }
      if (a === 'reset') confirmBox('Reset progress?', 'This deletes ALL pets, coins and progress forever!', 'Delete everything', () => G.resetAll(), 'var(--red)');
      mm.refresh();
    },
  });
}

// ================================================================ ad offers
function boost() {
  const m = openModal({
    title: '⚡ Coin Boost', color: '#ffb52e', size: 'sm',
    render: () => `<p style="text-align:center;font-weight:600;font-size:17px">Watch a short ad to earn <b>DOUBLE COINS</b> from every pet task for <b>10 minutes</b>!</p>
      ${G.state.boosts.coin2x > Date.now() ? `<p style="text-align:center" class="muted">Active: ${fmtTime((G.state.boosts.coin2x - Date.now()) / 1000)} left — watching adds 10 more minutes (max 30).</p>` : ''}
      <div class="row" style="justify-content:center"><button class="btn btn-purple" data-act="watch">${ICON.ad.replace('<svg', '<svg class="ico"')} Watch ad</button></div>`,
    onAct: async (a) => {
      if (a !== 'watch' || m.closed) return;
      const ok = await sdk.rewarded();
      if (!ok) { toast('No ad available right now. Try again later!', { color: '#ffcf3a' }); return; }
      if (m.closed) return;
      const b = G.state.boosts;
      b.coin2x = Math.min(Date.now() + 30 * 60000, Math.max(b.coin2x, Date.now()) + 10 * 60000);
      bigToast('2x COINS!', 'Your pets earn double for 10 minutes', '#ffb52e');
      G.ui.refreshHUD();
      G.save();
      m.close();
    },
  });
}
function freeGems() {
  const m = openModal({
    title: '💎 Free Gems', color: '#3aa7ff', size: 'sm',
    render: () => {
      const a = G.state.ads;
      if (a.day !== dayKey()) { a.day = dayKey(); a.gems = 0; }
      const left = 5 - a.gems;
      return `<p style="text-align:center;font-weight:600;font-size:17px">Watch an ad for <b>+5 gems</b>!<br><span class="muted">${left} left today. Gems also come from quests, achievements, level-ups and Star Shards ⭐</span></p>
        <div class="row" style="justify-content:center"><button class="btn btn-purple" data-act="watch" ${left > 0 ? '' : 'disabled'}>${ICON.ad.replace('<svg', '<svg class="ico"')} Watch ad (+5 💎)</button></div>`;
    },
    onAct: async (act) => {
      if (act !== 'watch') return;
      const a = G.state.ads;
      if (a.day !== dayKey()) { a.day = dayKey(); a.gems = 0; }
      if (a.gems >= 5) return;
      const ok = await sdk.rewarded();
      if (!ok) { toast('No ad available right now. Try again later!', { color: '#ffcf3a' }); return; }
      if (G.state.ads.gems >= 5) return;
      G.state.ads.gems++;
      addGems(5, { pos: G.player.pos.clone().setY(G.player.pos.y + 2) });
      sfx('coins');
      G.save();
      m.refresh();
    },
  });
}

async function hatchNow(uid) {
  const ent = G.pets.find((p) => p.rec.uid === uid);
  if (!canHatch(ent) || ent.rec.adUsed || G.cinematic) return;
  const ok = await sdk.rewarded();
  if (!ok) { toast('No ad available right now — try again soon!', { color: '#ffcf3a' }); return; }
  if (!canHatch(ent) || ent.rec.adUsed) return; // hatched by a task while the ad played
  ent.rec.adUsed = true;
  G.hatchEgg(ent);
}

// ================================================================ build bar (house)
let buildEl = null;
function openBuild() {
  if (!G.inHouse) return;
  G.house.enterBuild();
  buildEl = document.createElement('div');
  buildEl.className = 'buildbar';
  document.getElementById('ui').appendChild(buildEl);
  buildEl.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    e.stopPropagation();
    sfx('click');
    const act = a.dataset.act;
    if (act === 'pick') G.house.selectGhost(a.dataset.id);
    if (act === 'rot') G.house.rotateGhost();
    if (act === 'store') G.house.storeMoving();
    if (act === 'cancel') G.house.cancelGhost();
    if (act === 'done') { closeBuild(); return; }
    if (act === 'shop') { furnitureStore('func'); }
    refreshBuild();
  });
  refreshBuild();
  document.getElementById('h-petbar').style.display = 'none';
}
function closeBuild() {
  G.house.exitBuild();
  if (buildEl) buildEl.remove();
  buildEl = null;
  document.getElementById('h-petbar').style.display = '';
}
function refreshBuild() {
  if (!buildEl) return;
  const h = G.house;
  const owned = FURN_ORDER.filter((k) => G.state.furniture[k] > 0);
  buildEl.innerHTML = `<div class="bh"><b>${h.moving ? 'Moving ' + FURNITURE[h.moving.id].name : h.ghostId ? 'Click the floor to place • R to rotate' : 'Pick furniture to place, or click furniture to move it'}</b>
    ${h.ghost ? '<button class="btn btn-blue btn-sm" data-act="rot">⟳ Rotate</button>' : ''}${h.moving ? '<button class="btn btn-orange btn-sm" data-act="store">📦 Store</button>' : ''}${h.ghost ? '<button class="btn btn-gray btn-sm" data-act="cancel">Cancel</button>' : ''}
    <button class="btn btn-green btn-sm" data-act="shop">🛒 Shop</button><button class="btn btn-purple btn-sm" data-act="done">✔ Done</button></div>
    <div class="items">${owned.length ? owned.map((k) => `<div class="bitem ${h.ghostId === k && !h.moving ? 'sel' : ''}" data-act="pick" data-id="${k}"><span class="cnt">x${G.state.furniture[k]}</span><img src="${furnThumb(k)}"><div>${FURNITURE[k].name}</div></div>`).join('') : '<div class="muted" style="padding:10px">No furniture in storage — buy some at Cozy Home Co. (🛒 Shop)</div>'}</div>`;
}

// ================================================================ router
export function initPanels() {
  Object.assign(G.ui, {
    open(name, a, b) {
      switch (name) {
        case 'eggs': return eggShop();
        case 'market': return market();
        case 'furniture': return furnitureStore(a);
        case 'hats': return hatShop();
        case 'bag': return bag(a, b);
        case 'map': return mapPanel();
        case 'journal': return journal();
        case 'quests': return quests();
        case 'daily': return daily();
        case 'wheel': return wheel();
        case 'trade': return trade(a || 0);
        case 'grotto': return grotto();
        case 'settings': return settings();
        case 'boost': return boost();
        case 'freegems': return freeGems();
        default: return null;
      }
    },
    teleport, hatchNow, openBuild, closeBuild, refreshBuild,
    applyAudio() {
      const s = G.state.settings;
      audio.setVolumes(s.music, s.sfx);
    },
  });
}
export { closeAllModals };
