// Mock of the CrazyGames HTML5 SDK v3 surface used by the game. Logs every call.
(function () {
  const log = (window.__cglog = []);
  const store = JSON.parse(sessionStorage.getItem('__mockcg_data') || '{}');
  const persist = () => sessionStorage.setItem('__mockcg_data', JSON.stringify(store));
  const settings = { muteAudio: false, disableChat: false };
  window.CrazyGames = { SDK: {
    environment: 'crazygames',
    init: () => { log.push('init'); return new Promise((r) => setTimeout(r, 50)); },
    game: {
      settings,
      loadingStart: () => log.push('loadingStart'), loadingStop: () => log.push('loadingStop'),
      gameplayStart: () => log.push('gameplayStart'), gameplayStop: () => log.push('gameplayStop'),
      happytime: () => log.push('happytime'),
      addSettingsChangeListener: (fn) => { window.__cgSettings = fn; },
    },
    ad: {
      requestAd: (type, cb) => { log.push('ad:' + type); setTimeout(() => cb.adStarted && cb.adStarted(), 20); setTimeout(() => cb.adFinished && cb.adFinished(), 300); },
      hasAdblock: () => Promise.resolve(false),
    },
    data: {
      getItem: (k) => { log.push('data.getItem'); return k in store ? store[k] : null; },
      setItem: (k, v) => { log.push('data.setItem'); store[k] = String(v); persist(); },
      removeItem: (k) => { log.push('data.removeItem'); delete store[k]; persist(); },
      clear: () => { for (const k in store) delete store[k]; persist(); },
    },
    user: { isUserAccountAvailable: false, getUser: () => Promise.resolve(null) },
  } };
})();
