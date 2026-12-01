// Fully procedural audio: synthesized SFX + a gentle generative soundtrack.
// No audio files to download = instant load on CrazyGames.

let ctx = null, master, musicGain, sfxGain, comp, noiseBuf;
const state = { music: 0.5, sfx: 0.8, muted: false, adMuted: false, started: false, night: 0 };

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 4;
  master = ctx.createGain();
  musicGain = ctx.createGain();
  sfxGain = ctx.createGain();
  musicGain.connect(master); sfxGain.connect(master);
  master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
  return ctx;
}

function applyVolumes() {
  if (!ctx) return;
  const m = state.muted || state.adMuted ? 0 : 1;
  master.gain.setTargetAtTime(m, ctx.currentTime, 0.05);
  musicGain.gain.setTargetAtTime(state.music * 0.33, ctx.currentTime, 0.1);
  sfxGain.gain.setTargetAtTime(state.sfx * 0.6, ctx.currentTime, 0.05);
}

const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // midi -> Hz

function tone(freq, t0, dur, { type = 'sine', vol = 0.3, attack = 0.005, release = null, slide = 0, dest = null, detune = 0, filter = 0 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  if (detune) o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + (release || dur));
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filter;
    o.connect(f); node = f;
  }
  node.connect(g); g.connect(dest || sfxGain);
  o.start(t0); o.stop(t0 + (release || dur) + 0.05);
}

function noise(t0, dur, { vol = 0.3, type = 'highpass', freq = 1000, q = 1, sweep = 0, dest = null } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(dest || sfxGain);
  s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.05);
}

// ---------------------------------------------------------------- SFX
const SFX = {
  click(t) { tone(900, t, 0.07, { type: 'sine', vol: 0.25, slide: 1.4 }); },
  open(t) { tone(500, t, 0.12, { type: 'sine', vol: 0.2, slide: 1.8 }); tone(750, t + 0.03, 0.1, { vol: 0.12, slide: 1.5 }); },
  close(t) { tone(700, t, 0.1, { type: 'sine', vol: 0.18, slide: 0.6 }); },
  coin(t) { tone(N(88), t, 0.08, { type: 'square', vol: 0.08, filter: 5000 }); tone(N(95), t + 0.06, 0.22, { type: 'square', vol: 0.08, filter: 5000 }); },
  coins(t) { for (let i = 0; i < 5; i++) tone(N(84 + [0, 4, 7, 12, 16][i]), t + i * 0.05, 0.15, { type: 'square', vol: 0.06, filter: 4500 }); },
  task(t) {
    [72, 76, 79, 84].forEach((n, i) => tone(N(n), t + i * 0.07, 0.3, { type: 'triangle', vol: 0.22 }));
    tone(N(96), t + 0.28, 0.4, { type: 'sine', vol: 0.08 });
  },
  levelup(t) {
    [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(N(n), t + i * 0.06, 0.5, { type: 'triangle', vol: 0.18 }));
    [72, 76, 79].forEach((n) => tone(N(n), t + 0.45, 0.9, { type: 'square', vol: 0.05, filter: 2500 }));
  },
  ageup(t) {
    [67, 71, 74, 79, 83].forEach((n, i) => tone(N(n), t + i * 0.08, 0.5, { type: 'triangle', vol: 0.2 }));
    noise(t + 0.3, 0.6, { vol: 0.05, freq: 6000 });
  },
  jump(t) { tone(260, t, 0.16, { type: 'sine', vol: 0.18, slide: 2.2 }); },
  land(t) { tone(140, t, 0.08, { type: 'sine', vol: 0.15, slide: 0.5 }); },
  error(t) { tone(220, t, 0.1, { type: 'square', vol: 0.08, filter: 1200 }); tone(175, t + 0.11, 0.16, { type: 'square', vol: 0.08, filter: 1200 }); },
  whoosh(t) { noise(t, 0.45, { vol: 0.25, type: 'bandpass', freq: 400, sweep: 3000, q: 1.2 }); },
  splash(t) { noise(t, 0.5, { vol: 0.25, type: 'lowpass', freq: 2500, sweep: 300 }); },
  sparkle(t) { for (let i = 0; i < 4; i++) tone(N(96 + Math.floor(Math.random() * 10)), t + i * 0.05, 0.2, { vol: 0.05 }); },
  pop(t) { tone(400, t, 0.08, { type: 'sine', vol: 0.25, slide: 2.5 }); },
  eat(t) { for (let i = 0; i < 3; i++) noise(t + i * 0.18, 0.08, { vol: 0.25, type: 'bandpass', freq: 1800, q: 2 }); },
  drink(t) { for (let i = 0; i < 4; i++) tone(500 + i * 90, t + i * 0.12, 0.09, { type: 'sine', vol: 0.15, slide: 1.6 }); },
  pat(t) { tone(N(79), t, 0.12, { type: 'sine', vol: 0.18, slide: 1.3 }); tone(N(86), t + 0.08, 0.18, { type: 'sine', vol: 0.12 }); },
  buy(t) { SFX.coin(t); tone(N(91), t + 0.12, 0.5, { type: 'triangle', vol: 0.14 }); },
  gift(t) { [79, 83, 86, 91, 95].forEach((n, i) => tone(N(n), t + i * 0.06, 0.6, { type: 'sine', vol: 0.12 })); },
  wobble(t) { tone(110, t, 0.12, { type: 'sine', vol: 0.3, slide: 0.7 }); noise(t, 0.08, { vol: 0.08, type: 'lowpass', freq: 600 }); },
  crack(t) { noise(t, 0.2, { vol: 0.35, type: 'highpass', freq: 2500 }); tone(180, t, 0.1, { type: 'square', vol: 0.06, slide: 0.5, filter: 1500 }); },
  throw(t) { noise(t, 0.25, { vol: 0.15, type: 'bandpass', freq: 800, sweep: 2400, q: 1 }); },
  squeak(t) { tone(N(84), t, 0.12, { type: 'sine', vol: 0.18, slide: 1.5 }); tone(N(88), t + 0.1, 0.12, { type: 'sine', vol: 0.14, slide: 0.8 }); },
  ring(t) { tone(N(84), t, 0.3, { type: 'triangle', vol: 0.15 }); tone(N(91), t + 0.06, 0.35, { type: 'triangle', vol: 0.12 }); },
  spin(t) { tone(N(84), t, 0.04, { type: 'square', vol: 0.04, filter: 3000 }); },
  reveal(t, r = 0) {
    const roots = [60, 62, 64, 65, 67];
    const base = roots[r] || 60;
    const chord = [0, 4, 7, 12, 16, 19, 24].slice(0, 4 + r);
    chord.forEach((n, i) => tone(N(base + n), t + i * 0.05, 1.2 + r * 0.3, { type: 'triangle', vol: 0.12 }));
    noise(t, 0.6 + r * 0.2, { vol: 0.12 + r * 0.03, freq: 5000 });
    if (r >= 3) chord.forEach((n, i) => tone(N(base + 12 + n), t + 0.5 + i * 0.07, 1.3, { type: 'sine', vol: 0.08 }));
  },
  chirp(t) {
    const f = 2200 + Math.random() * 1500;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(f, t + i * 0.11, 0.07, { type: 'sine', vol: 0.03, slide: 1.3 });
  },
};

export function sfx(name, arg) {
  if (!ctx || !state.started || state.muted || state.adMuted) return;
  const f = SFX[name];
  if (f) try { f(ctx.currentTime + 0.005, arg); } catch (e) { /* ignore */ }
}

// ---------------------------------------------------------------- Music
// Composed-feeling generative loop: fixed chord progression, motif-based melody.
const PROG = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [52, 55, 59], [53, 57, 60], [55, 59, 62]];
const PENTA = [0, 2, 4, 7, 9];
let step = 0, nextT = 0, timer = null, motifs = [];

function makeMotif(seed) {
  // 16 steps (one bar of 16ths): pattern of note offsets in pentatonic or -1 rest
  let s = seed;
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const pat = [];
  for (let i = 0; i < 16; i++) {
    const strong = i % 4 === 0;
    const play = strong ? r() < 0.8 : (i % 2 === 0 ? r() < 0.45 : r() < 0.15);
    pat.push(play ? Math.floor(r() * 7) : -1);
  }
  return pat;
}

function scheduleStep(t) {
  const night = state.night > 0.5;
  const bar = Math.floor(step / 16) % PROG.length;
  const s16 = step % 16;
  const chord = PROG[bar];
  const spb = 60 / (night ? 76 : 96) / 4;
  // pad – once per bar
  if (s16 === 0) {
    chord.forEach((n, i) => {
      tone(N(n), t, spb * 16, { type: 'triangle', vol: night ? 0.05 : 0.045, attack: 0.4, release: spb * 16 * 0.98, dest: musicGain, detune: i * 4 - 4, filter: 1400 });
    });
    tone(N(chord[0] - 24), t, spb * 7, { type: 'sine', vol: 0.16, attack: 0.02, release: spb * 7, dest: musicGain });
  }
  if (s16 === 8) tone(N(chord[0] - 24 + (bar % 2 ? 7 : 0)), t, spb * 7, { type: 'sine', vol: 0.13, attack: 0.02, release: spb * 7, dest: musicGain });
  // melody from motif (A A' B A'' structure across 4 bars)
  const motif = motifs[[0, 0, 1, 2][Math.floor(step / 16) % 4]];
  const deg = motif[s16];
  if (deg >= 0) {
    const root = chord[0] + 12;
    const oct = Math.floor(deg / 5);
    const note = root + PENTA[deg % 5] + oct * 12;
    if (night) {
      tone(N(note + 12), t, 0.9, { type: 'sine', vol: 0.06, attack: 0.002, dest: musicGain });
      tone(N(note + 24), t, 0.4, { type: 'sine', vol: 0.015, attack: 0.002, dest: musicGain });
    } else {
      tone(N(note), t, 0.35, { type: 'triangle', vol: 0.075, attack: 0.004, dest: musicGain });
      tone(N(note + 12), t, 0.18, { type: 'sine', vol: 0.025, attack: 0.002, dest: musicGain });
    }
  }
  // soft percussion (daytime only)
  if (!night) {
    if (s16 === 0 || s16 === 8) tone(90, t, 0.18, { type: 'sine', vol: 0.18, slide: 0.45, dest: musicGain });
    if (s16 % 4 === 2) noise(t, 0.05, { vol: 0.035, freq: 7000, dest: musicGain });
    if (s16 === 4 || s16 === 12) noise(t, 0.12, { vol: 0.04, type: 'bandpass', freq: 1800, q: 0.8, dest: musicGain });
  }
  step++;
  if (step % 128 === 0) motifs = [makeMotif(Math.random() * 1e5 | 0), makeMotif(Math.random() * 1e5 | 0), makeMotif(Math.random() * 1e5 | 0)];
  return spb;
}

function startMusic() {
  if (timer) return;
  motifs = [makeMotif(1234), makeMotif(5678), makeMotif(91011)];
  nextT = ctx.currentTime + 0.1;
  timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    while (nextT < ctx.currentTime + 0.25) nextT += scheduleStep(nextT);
  }, 60);
}

// ambient birds
let chirpTimer = 0;
export function ambientUpdate(dt, nearNature) {
  if (!ctx || !state.started) return;
  chirpTimer -= dt;
  if (chirpTimer <= 0) {
    chirpTimer = 3 + Math.random() * 6;
    if (nearNature && state.night < 0.5) sfx('chirp');
  }
}

export const audio = {
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (!state.started) { state.started = true; startMusic(); }
  },
  setVolumes(music, sfxv) { state.music = music; state.sfx = sfxv; applyVolumes(); },
  setMuted(m) { state.muted = m; applyVolumes(); },
  setAdMuted(m) { state.adMuted = m; applyVolumes(); },
  setNight(n) { state.night = n; },
  get started() { return state.started; },
  suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
  resume() { if (ctx && ctx.state === 'suspended' && !state.adMuted) ctx.resume(); },
};
