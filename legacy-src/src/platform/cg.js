// CrazyGames HTML5 SDK v3 layer. The SDK script tag is in the CrazyGames build's
// index.html (<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js">).
// If it is missing or init fails, every call is a no-op and the game still runs.
const st = { ready: false, sdk: null, inGameplay: false, muted: false, audioL: [], pauseL: [], adL: [], adPlaying: false };
const mem = {};
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }

export const platform = {
  id: 'crazygames',
  credits: ['CrazyGames HTML5 SDK v3: loaded from CrazyGames at runtime under the CrazyGames developer terms (not bundled with the game).'],
  async init() {
    try {
      const sdk = window.CrazyGames && window.CrazyGames.SDK;
      if (!sdk) throw new Error('CrazyGames SDK script not loaded');
      await Promise.race([sdk.init(), new Promise((_, r) => setTimeout(() => r(new Error('init timeout')), 8000))]);
      st.sdk = sdk; st.ready = true;
      try { st.muted = !!(sdk.game.settings && sdk.game.settings.muteAudio); } catch (e) { /* ignore */ }
      try {
        sdk.game.addSettingsChangeListener((s) => {
          st.muted = !!(s && s.muteAudio);
          st.audioL.forEach((f) => f(!st.muted));
        });
      } catch (e) { /* ignore */ }
      try { sdk.game.loadingStart(); } catch (e) { /* ignore */ }
      return true;
    } catch (e) {
      console.warn('[cg] SDK unavailable, continuing without it:', e && e.message);
      return false;
    }
  },
  setLoadingProgress() {},
  gameReady() { if (st.ready) try { st.sdk.game.loadingStop(); } catch (e) { /* ignore */ } },
  gameplayStart() { if (st.inGameplay) return; st.inGameplay = true; if (st.ready) try { st.sdk.game.gameplayStart(); } catch (e) { /* ignore */ } },
  gameplayStop() { if (!st.inGameplay) return; st.inGameplay = false; if (st.ready) try { st.sdk.game.gameplayStop(); } catch (e) { /* ignore */ } },
  happytime() { if (st.ready) try { st.sdk.game.happytime(); } catch (e) { /* ignore */ } },
  // Midgame ad at a natural break. Resolves when the ad ends or fails.
  adBreak(placement, hooks = {}) {
    return new Promise((resolve) => {
      if (!st.ready) { resolve(false); return; }
      let done = false;
      const fin = (ok) => { if (done) return; done = true; if (st.adPlaying) { st.adPlaying = false; st.adL.forEach((f) => f(false)); } hooks.onEnd && hooks.onEnd(); resolve(ok); };
      try {
        st.sdk.ad.requestAd('midgame', {
          adStarted: () => { st.adPlaying = true; st.adL.forEach((f) => f(true)); hooks.onStart && hooks.onStart(); },
          adFinished: () => fin(true),
          adError: () => fin(false),
        });
      } catch (e) { fin(false); }
      setTimeout(() => fin(false), 60000);
    });
  },
  onPause(f) { st.pauseL.push(f); },
  onAudio(f) { st.audioL.push(f); },
  onAd(f) { st.adL.push(f); },
  touchAllowed() {
    try {
      const t = st.sdk && st.sdk.user && st.sdk.user.systemInfo && st.sdk.user.systemInfo.device && st.sdk.user.systemInfo.device.type;
      if (t === 'mobile' || t === 'tablet') return true;
      if (t === 'desktop') return false;
    } catch (e) { /* ignore */ }
    return null;
  },
  get audioMuted() { return st.muted; },
  storage: {
    async get(k) {
      try { if (st.ready && st.sdk.data) { const v = st.sdk.data.getItem(k); if (v != null) return v; } } catch (e) { /* ignore */ }
      return lsGet(k);
    },
    async set(k, v) {
      try { if (st.ready && st.sdk.data) { st.sdk.data.setItem(k, v); return; } } catch (e) { /* ignore */ }
      lsSet(k, v);
    },
  },
};
