// File-based audio: recorded, license-verified files (assets/audio_src, see notes/ASSET_LICENSES.md),
// trimmed/encoded offline by tools/prep_audio.py and shipped as OGG + MP3. Nothing is synthesized
// at runtime; loops are played back from decoded files and only their gain / playback rate change
// (engine pitch follows speed by shifting the playback rate of a recorded engine loop).
//
// Robustness (same pattern as Pitchfork Panic pg3): format chosen with canPlayType,
// every decode has a timeout, a suspended context waits for the first user gesture,
// and loadState always ends 'ready' or 'silent' (never stuck 'loading').
const STEMS = ['engine', 'skid', 'gravel', 'crash', 'bump', 'beep', 'go', 'checkpoint', 'fanfare', 'click', 'timeup', 'music_menu'];
// Short loops are made seamless offline (tail crossfaded into the head); the loop window just stays
// clear of the file edges (MP3 encoder padding): [LOOP_HEAD, duration - LOOP_TAIL] seconds.
const LOOP_HEAD = 0.03, LOOP_TAIL = 0.05;
const DECODE_MS = 4000;
const RESUME_MS = 300;

const opts = { sfx: true, music: true, duck: false, platformMuted: false, ad: false, paused: false };
let ctx = null, master = null, sfxBus = null, musicBus = null;
const buf = {};
let loadPromise = null;
let loadState = 'idle';
let loadFormat = null;
let loadReason = null;
let gotGesture = false;
const waiters = [];
const loops = {}; // name -> {src, gain}
let musicWanted = false;
let musicNode = null;
let musicStem = 'music_menu';
const last = {};

export function audioDir() {
  try { return document.querySelector('script[type="module"][src*="src/main.js"]') ? 'assets/audio/' : 'audio/'; } catch (e) { return 'audio/'; }
}
function silent() { return opts.platformMuted || opts.ad || opts.paused; }
function withTimeout(p, ms, label) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout ' + label)), ms);
    p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
  });
}
function formats() {
  const a = document.createElement('audio');
  const ogg = !!(a.canPlayType('audio/ogg; codecs="vorbis"') || a.canPlayType('audio/ogg'));
  const mp3 = !!(a.canPlayType('audio/mpeg') || a.canPlayType('audio/mp3'));
  if (ogg && !mp3) return { known: true, list: ['ogg'] };
  if (mp3 && !ogg) return { known: true, list: ['mp3'] };
  if (ogg && mp3) return { known: true, list: ['ogg', 'mp3'] };
  return { known: false, list: ['mp3', 'ogg'] };
}
function resumeCtx() {
  if (!ctx || ctx.state === 'running') return Promise.resolve();
  return ctx.resume().catch(() => {});
}
function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC(); } catch (e) { ctx = null; return; }
  master = ctx.createGain(); master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.connect(master);
  applyGains();
}
function applyGains() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(silent() ? 0 : 0.8, t, 0.02);
  sfxBus.gain.setTargetAtTime(opts.sfx ? 1 : 0, t, 0.02);
  musicBus.gain.setTargetAtTime(opts.music ? (opts.duck ? 0.16 : 0.45) : 0, t, 0.05);
}
export function setAudio(o) { Object.assign(opts, o); applyGains(); }
export function audioUserGesture() {
  init();
  gotGesture = true;
  const p = resumeCtx();
  while (waiters.length) waiters.shift()();
  return p;
}
export function audioSuspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
export function audioResume() { resumeCtx(); }

async function decode(stem, ext) {
  // Single-file preview build inlines audio as data: URIs (works when opened from disk).
  const inl = globalThis.__CC_AUDIO;
  const url = (inl && inl[stem + '.' + ext]) || audioDir() + stem + '.' + ext;
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const raw = await r.arrayBuffer();
  return withTimeout(ctx.decodeAudioData(raw.slice(0)), DECODE_MS, url);
}
async function loadAll(ext) {
  let n = 0;
  await Promise.all(STEMS.map(async (s) => { try { buf[s] = await decode(s, ext); n++; } catch (e) { /* skip */ } }));
  return n;
}

export function loadAudio() {
  if (loadPromise) return loadPromise;
  init();
  if (!ctx) { loadState = 'silent'; loadReason = 'no-audiocontext'; return (loadPromise = Promise.resolve()); }
  loadState = 'loading';
  loadPromise = (async () => {
    try {
      const f = formats();
      try { await withTimeout(resumeCtx(), RESUME_MS, 'resume'); } catch (e) { /* ignore */ }
      const tryAll = async () => { for (const ext of f.list) { const n = await loadAll(ext); if (n) { loadFormat = ext; return n; } } return 0; };
      if (ctx.state !== 'running' && f.known) {
        if (await tryAll()) { loadState = 'ready'; afterLoad(); return; }
      }
      if (ctx.state !== 'running') {
        await new Promise((res) => { if (gotGesture) res(); else waiters.push(res); });
        try { await withTimeout(resumeCtx(), 1500, 'resume-gesture'); } catch (e) { /* ignore */ }
      }
      if (ctx.state !== 'running' && !f.known) { loadState = 'silent'; loadReason = 'context-not-running'; return; }
      if (await tryAll()) { loadState = 'ready'; afterLoad(); return; }
      loadState = 'silent'; loadReason = 'decode-failed';
    } catch (e) {
      loadState = 'silent'; loadReason = String(e && e.message || e);
    }
  })();
  return loadPromise;
}
function afterLoad() { if (musicWanted) startMusic(); }

export function audioStatus() {
  return { loadState, loadFormat, loadReason, ctxState: ctx ? ctx.state : 'none', buffers: Object.keys(buf).length, loops: Object.keys(loops) };
}

export function sfx(name, vol = 1, throttleMs = 0) {
  if (!ctx || !buf[name] || silent() || !opts.sfx) return;
  if (throttleMs) { const n = performance.now(); if (last[name] && n - last[name] < throttleMs) return; last[name] = n; }
  const s = ctx.createBufferSource(); s.buffer = buf[name];
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(g); g.connect(sfxBus); s.start();
}

function startLoop(name) {
  if (!ctx || !buf[name] || loops[name]) return loops[name];
  const s = ctx.createBufferSource(); s.buffer = buf[name]; s.loop = true;
  const d = buf[name].duration;
  const w = d > 0.3 ? [LOOP_HEAD, d - LOOP_TAIL] : null;
  if (w) { s.loopStart = w[0]; s.loopEnd = w[1]; }
  const g = ctx.createGain(); g.gain.value = 0;
  s.connect(g); g.connect(sfxBus);
  s.start(0, w ? w[0] : 0);
  loops[name] = { src: s, gain: g };
  return loops[name];
}
function stopLoop(name) {
  const l = loops[name]; if (!l) return;
  try { l.src.stop(); } catch (e) { /* ignore */ }
  try { l.src.disconnect(); l.gain.disconnect(); } catch (e) { /* ignore */ }
  delete loops[name];
}
// Called every frame during driving. speedPct 0..1; skid 0..1; offroad 0..1.
export function engineUpdate(on, speedPct, rev, skid, offroad) {
  if (!ctx || loadState !== 'ready') return;
  if (!on) { ['engine', 'skid', 'gravel'].forEach(stopLoop); return; }
  const t = ctx.currentTime;
  const e = startLoop('engine');
  if (e) {
    e.src.playbackRate.setTargetAtTime(0.55 + speedPct * 1.9 + rev * 0.35, t, 0.05);
    e.gain.gain.setTargetAtTime(0.22 + 0.18 * Math.min(1, speedPct + rev * 0.5), t, 0.05);
  }
  const s = startLoop('skid');
  if (s) s.gain.gain.setTargetAtTime(skid * 0.35, t, 0.04);
  const g = startLoop('gravel');
  if (g) { g.gain.gain.setTargetAtTime(offroad * 0.5, t, 0.05); g.src.playbackRate.setTargetAtTime(0.7 + speedPct * 0.8, t, 0.05); }
}

function stopMusicNode() {
  if (!musicNode) return;
  try { musicNode.stop(); musicNode.disconnect(); } catch (e) { /* ignore */ }
  musicNode = null;
}
function startMusic() {
  const name = (buf[musicStem] && musicStem) || (buf.music_menu ? 'music_menu' : null);
  if (!ctx || !name) return;
  if (musicNode) stopMusicNode();
  const s = ctx.createBufferSource(); s.buffer = buf[name]; s.loop = true;
  s.connect(musicBus); s.start();
  musicNode = s;
}
export function setMusicStem(name) {
  const n = name || 'music_menu';
  if (n === musicStem && musicNode) return;
  musicStem = n;
  if (musicWanted) startMusic();
}
export function music(on) {
  musicWanted = on;
  if (on) startMusic();
  else stopMusicNode();
}
