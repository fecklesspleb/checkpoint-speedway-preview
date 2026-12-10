// Playgama Bridge layer. playgama-bridge.js (unmodified @playgama/bridge) is the first
// <script> in the Playgama build's <head>. Saves go through bridge.storage only (no
// localStorage); without the Bridge we fall back to in-memory saves.
const st = { ready: false, inGameplay: false, audioOn: true, paused: false, adOpen: false, audioL: [], pauseL: [], adL: [] };
const mem = {};
const B = () => { try { return globalThis.bridge || null; } catch (e) { return null; } };
const ev = (n) => { const b = B(); try { return (b && b.EVENT_NAME && b.EVENT_NAME[n]) || n; } catch (e) { return n; } };
const send = (m) => { if (st.ready) try { B().platform.sendMessage(m); } catch (e) { /* ignore */ } };

export const platform = {
  id: 'playgama',
  credits: ['Playgama Bridge SDK (@playgama/bridge 2.5.0): © Playgama, GNU LGPL-3.0-or-later, shipped unmodified as playgama-bridge.js. Source: github.com/Playgama/bridge. License texts: LGPL-3.0.txt, GPL-3.0.txt, NOTICE.txt.'],
  async init() {
    const b = B();
    if (!b || typeof b.initialize !== 'function') { console.warn('[pg] Bridge script missing'); return false; }
    try {
      await Promise.race([Promise.resolve(b.initialize()), new Promise((_, r) => setTimeout(() => r(new Error('init timeout')), 8000))]);
      st.ready = true;
      try { st.audioOn = b.platform.isAudioEnabled !== false; } catch (e) { /* ignore */ }
      try { st.paused = !!b.platform.isPaused; } catch (e) { /* ignore */ }
      try { b.platform.on(ev('AUDIO_STATE_CHANGED'), (on) => { st.audioOn = on !== false; st.audioL.forEach((f) => f(st.audioOn)); }); } catch (e) { /* ignore */ }
      try { b.platform.on(ev('PAUSE_STATE_CHANGED'), (p) => { st.paused = !!p; st.pauseL.forEach((f) => f(st.paused)); }); } catch (e) { /* ignore */ }
      try {
        b.advertisement.on(ev('INTERSTITIAL_STATE_CHANGED'), (s) => {
          const open = s === 'opened' ? true : (s === 'closed' || s === 'failed') ? false : st.adOpen;
          if (open !== st.adOpen) { st.adOpen = open; st.adL.forEach((f) => f(open)); }
        });
      } catch (e) { /* ignore */ }
      return true;
    } catch (e) {
      console.warn('[pg] Bridge unavailable, continuing without it:', e && e.message);
      return false;
    }
  },
  setLoadingProgress(p) { if (st.ready) try { B().setGameLoadingProgress(Math.max(0, Math.min(100, p))); } catch (e) { /* ignore */ } },
  gameReady() { send('game_ready'); },
  gameplayStart() { if (st.inGameplay) return; st.inGameplay = true; send('gameplay_started'); send('level_started'); },
  gameplayStop() { if (!st.inGameplay) return; st.inGameplay = false; send('gameplay_stopped'); },
  levelCompleted() { send('level_completed'); },
  levelFailed() { send('level_failed'); },
  happytime() { send('player_got_achievement'); },
  // Interstitial at a natural break. Resolves when it closes/fails (or quickly if none).
  adBreak(placement, hooks = {}) {
    return new Promise((resolve) => {
      const b = B();
      if (!st.ready || !b.advertisement || b.advertisement.isInterstitialSupported === false) { resolve(false); return; }
      let done = false, opened = false;
      const fin = (ok) => {
        if (done) return; done = true;
        try { b.advertisement.off(ev('INTERSTITIAL_STATE_CHANGED'), on); } catch (e) { /* ignore */ }
        if (opened) hooks.onEnd && hooks.onEnd();
        resolve(ok);
      };
      const on = (s) => {
        if (s === 'opened') { opened = true; hooks.onStart && hooks.onStart(); }
        else if (s === 'closed') fin(true);
        else if (s === 'failed') fin(false);
      };
      try { b.advertisement.on(ev('INTERSTITIAL_STATE_CHANGED'), on); } catch (e) { /* ignore */ }
      try { b.advertisement.showInterstitial(placement || 'game_over'); } catch (e) { fin(false); return; }
      // If the Bridge skips the call (cooldown), no state event may come: don't block.
      setTimeout(() => { if (!opened) fin(false); }, 3000);
      setTimeout(() => fin(false), 60000);
    });
  },
  onPause(f) { st.pauseL.push(f); if (st.paused) f(true); },
  onAudio(f) { st.audioL.push(f); },
  onAd(f) { st.adL.push(f); },
  // true = mobile/tablet, false = desktop/TV (from bridge.device.type); null = unknown, caller falls back to input detection
  touchAllowed() {
    if (!st.ready) return null;
    try { const t = B().device && B().device.type; if (!t) return null; return t === 'mobile' || t === 'tablet'; } catch (e) { return null; }
  },
  get audioMuted() { return !st.audioOn; },
  storage: {
    async get(k) {
      if (!st.ready || !B().storage) return k in mem ? mem[k] : null;
      try {
        const d = await B().storage.get([k]);
        let raw = Array.isArray(d) ? d[0] : (d && typeof d === 'object' && k in d ? d[k] : d);
        if (raw == null) return null;
        return typeof raw === 'string' ? raw : JSON.stringify(raw);
      } catch (e) { return null; }
    },
    async set(k, v) {
      if (!st.ready || !B().storage) { mem[k] = v; return; }
      try { await B().storage.set([k], [v]); } catch (e) { mem[k] = v; }
    },
  },
};
