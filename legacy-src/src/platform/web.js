// Plain web build: no SDK, localStorage saves (falls back to memory if blocked).
const mem = {};
export const platform = {
  id: 'web',
  credits: [],
  async init() { return true; },
  setLoadingProgress() {},
  gameReady() {},
  gameplayStart() {},
  gameplayStop() {},
  happytime() {},
  async adBreak() { return false; },
  onPause() {},
  onAudio() {},
  onAd() {},
  touchAllowed() { return null; },
  get audioMuted() { return false; },
  storage: {
    async get(k) { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } },
    async set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
  },
};
