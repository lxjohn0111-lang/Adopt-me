// CrazyGames SDK v3 wrapper.
// Every call is guarded so the game keeps running when the SDK script is
// missing (offline dev, adblock) or a module is unavailable.

const api = () => (window.CrazyGames && window.CrazyGames.SDK) || null;

function safe(fn, fallback) {
  try { return fn(); } catch (e) { console.warn('[sdk]', e); return fallback; }
}

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

const MIDGAME_COOLDOWN = 3.5 * 60 * 1000;   // our own pacing on top of CrazyGames'
const MIDGAME_GRACE = 2.5 * 60 * 1000;      // never in the first minutes of a session

export const sdk = {
  ready: false,
  env: 'none',
  gameplayOn: false,
  lastMidgame: performance.now(),
  onAdStart: () => {},
  onAdEnd: () => {},
  onMuteChange: () => {},
  user: null,

  async init() {
    const s = api();
    if (!s) { console.info('[sdk] CrazyGames SDK not present, running standalone'); return; }
    try {
      await s.init();
      this.ready = true;
      this.env = s.environment || 'unknown';
    } catch (e) {
      console.warn('[sdk] init failed', e);
      return;
    }
    safe(() => {
      if (s.game && s.game.addSettingsChangeListener) {
        s.game.addSettingsChangeListener((settings) => this.onMuteChange(!!(settings && settings.muteAudio)));
      }
    });
  },

  get muted() {
    const s = api();
    return !!(this.ready && s && s.game && s.game.settings && s.game.settings.muteAudio);
  },

  loadingStart() { if (this.ready) safe(() => api().game.loadingStart()); },
  loadingStop() { if (this.ready) safe(() => api().game.loadingStop()); },

  gameplayStart() {
    if (this.gameplayOn) return;
    this.gameplayOn = true;
    if (this.ready) safe(() => api().game.gameplayStart());
  },
  gameplayStop() {
    if (!this.gameplayOn) return;
    this.gameplayOn = false;
    if (this.ready) safe(() => api().game.gameplayStop());
  },
  happytime() { if (this.ready) safe(() => api().game.happytime()); },

  // Natural-break ad. Resolves when done (or immediately if skipped).
  midgame(force = false) {
    return new Promise((resolve) => {
      const now = performance.now();
      if (!this.ready || !api().ad) return resolve(false);
      if (!force && (now - this.lastMidgame < MIDGAME_COOLDOWN || now < MIDGAME_GRACE)) return resolve(false);
      this.lastMidgame = now;
      let finished = false;
      const done = (ok) => { if (finished) return; finished = true; this.onAdEnd(); resolve(ok); };
      try {
        api().ad.requestAd('midgame', {
          adStarted: () => this.onAdStart(),
          adFinished: () => done(true),
          adError: () => done(false),
        });
      } catch (e) { done(false); }
    });
  },

  // Rewarded ad. Resolves true only when the player watched it fully.
  // Single-flight: a second request while one is running resolves false,
  // so double clicks can never grant a reward twice.
  rewarded() {
    if (this.rewardBusy) return Promise.resolve(false);
    this.rewardBusy = true;
    return this._rewarded().finally(() => { this.rewardBusy = false; });
  },
  _rewarded() {
    return new Promise((resolve) => {
      const s = api();
      if (!this.ready || !s || !s.ad) {
        // Standalone/dev build: simulate a short ad so the flow is testable.
        this.onAdStart();
        setTimeout(() => { this.onAdEnd(); resolve(true); }, 700);
        return;
      }
      let finished = false;
      const done = (ok) => { if (finished) return; finished = true; this.onAdEnd(); resolve(ok); };
      try {
        s.ad.requestAd('rewarded', {
          adStarted: () => this.onAdStart(),
          adFinished: () => { this.lastMidgame = performance.now(); done(true); },
          adError: (err) => { console.info('[sdk] rewarded unavailable', err); done(false); },
        });
      } catch (e) { done(false); }
    });
  },

  // ---- persistence
  // On CrazyGames the Data module is the only store: it syncs to the cloud for
  // logged-in players and CrazyGames keeps guest data locally itself. Raw
  // localStorage is used only when the SDK isn't there (local dev, artifact
  // build) or when the Data module is disabled (the "Does your game save
  // progress?" toggle in the submission form is off).
  dataOk() {
    const s = api();
    return !!(this.ready && !this.dataBroken && s && s.data);
  },
  dataFailed(e) {
    this.dataBroken = true;
    console.warn('[sdk] Data module unavailable, falling back to localStorage. Enable "Does your game save progress?" in the CrazyGames submission.', e);
  },
  async getItem(key) {
    if (this.dataOk()) {
      try {
        const data = api().data;
        let v = await data.getItem(key);
        if (v === null || v === undefined) {
          // one-time migration of a save made before the Data module was used
          const old = lsGet(key);
          if (old !== null) { data.setItem(key, old); lsRemove(key); v = old; }
        }
        return v === undefined ? null : v;
      } catch (e) { this.dataFailed(e); }
    }
    return lsGet(key);
  },
  setItem(key, value) {
    if (this.dataOk()) {
      try { api().data.setItem(key, value); return; } catch (e) { this.dataFailed(e); }
    }
    lsSet(key, value);
  },
  removeItem(key) {
    if (this.dataOk()) {
      try { api().data.removeItem(key); } catch (e) { this.dataFailed(e); }
    }
    lsRemove(key);
  },

  async fetchUser() {
    const s = api();
    if (!this.ready || !s || !s.user) return null;
    try {
      if (s.user.isUserAccountAvailable === false) return null;
      const u = await s.user.getUser();
      this.user = u || null;
      return this.user;
    } catch (e) { return null; }
  },
};
