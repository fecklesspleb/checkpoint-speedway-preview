import { SAVE_KEY } from './config.js';
// Save data through the platform's storage (localStorage on web / CrazyGames data
// module on CG / Bridge storage on Playgama). Key is versioned; v1 saves from 0.1.0 are migrated
// in place (their single best lap / high score / best finish become Level 1's records).
// SAVE_KEY is frozen in src/config.js (not derived from the game title) so saves survive a rename.
export function freshSave() {
  return { v: 2, unlocked: 1, lastLevel: 1, levels: {}, races: 0, coins: 0, skin: 0, unlockedSkins: [0], hints: { tutorial: false, firstRaceDone: false }, settings: { sfx: true, music: true, manualGears: false } };
}
export function migrate(s) {
  const f = freshSave();
  if (!s || typeof s !== 'object') return f;
  const out = { ...f, ...s, settings: { ...f.settings, ...(s.settings || {}) } };
  out.levels = { ...(s.levels || {}) };
  if (!s.levels && (s.bestLap != null || s.highScore || s.bestPos != null || s.bestQual != null)) {
    out.levels[1] = { bestLap: s.bestLap ?? null, bestQual: s.bestQual ?? null, highScore: s.highScore || 0, bestPos: s.bestPos ?? null };
  }
  delete out.bestLap; delete out.bestQual; delete out.highScore; delete out.bestPos;
  out.v = 2;
  out.unlocked = Math.max(1, Math.min(99, out.unlocked | 0));
  out.coins = Math.max(0, out.coins | 0);
  out.skin = Number.isFinite(+out.skin) ? Math.max(0, out.skin | 0) : 0;
  out.unlockedSkins = Array.isArray(out.unlockedSkins) ? out.unlockedSkins.map((n) => n | 0) : [0];
  if (!out.unlockedSkins.includes(0)) out.unlockedSkins = [0, ...out.unlockedSkins];
  out.hints = {
    tutorial: !!(out.hints && out.hints.tutorial),
    firstRaceDone: !!(out.hints && out.hints.firstRaceDone) || (out.races | 0) > 0,
  };

  // a v1 save that already finished a race on level 1 has earned level 2
  if (!s.levels && s.bestPos != null) out.unlocked = Math.max(out.unlocked, 2);
  return out;
}
export function levelStat(save, id) {
  return save.levels[id] || (save.levels[id] = { bestLap: null, bestQual: null, highScore: 0, bestPos: null });
}
let storage = null;
export async function loadSave(st) {
  storage = st;
  try { const raw = await st.get(SAVE_KEY); return raw ? migrate(JSON.parse(raw)) : freshSave(); } catch (e) { return freshSave(); }
}
export function writeSave(s) {
  if (!storage) return Promise.resolve();
  try { return Promise.resolve(storage.set(SAVE_KEY, JSON.stringify(s))).catch(() => {}); } catch (e) { return Promise.resolve(); }
}
