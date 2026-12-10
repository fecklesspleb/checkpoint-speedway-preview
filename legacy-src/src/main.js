import { platform } from '@platform';
import { buildSprites, buildBackdrop, SPR, BOARD_FIT, boardBlank } from './sprites.js';
import { LEVELS } from './levels.js';
import { createGame, startAttract, startQualifying, startRace, step, fmt, position, gridFromTime, CFG, applyLevel } from './game.js';
import { render, setPalette } from './render.js';
import { initInput, bindTouch, readInput, takeGearToggle, takeReset, endFrameLatches, clearInputQueues, inputQueueDepth } from './input.js';
import { AUDIO_CREDITS, ART_CREDITS } from './credits.js';
import { GAME_TITLE, gameTitleParts } from './config.js';
import { loadAudio, audioUserGesture, setAudio, sfx, engineUpdate, music, setMusicStem, audioStatus, audioSuspend, audioResume } from './audio.js';
import { loadArt } from './art.js';
import { SKINS, levelCoins } from './skins.js';
import { loadSave, writeSave, levelStat } from './save.js';
import { initFullscreen, fullscreenState } from './fullscreen.js';

const VERSION = '0.2.7';
const $ = (id) => document.getElementById(id);
const canvas = $('c');
const g = canvas.getContext('2d', { alpha: false });
let W = 960, H = 540;
let G, save, layers;
let levelIdx = 0;
const layerCache = [];
const unlockAll = new URLSearchParams(location.search).get('unlockall') === '1';
const unlockedCount = () => (unlockAll ? LEVELS.length : Math.min(LEVELS.length, save.unlocked));
const curStat = () => levelStat(save, LEVELS[levelIdx].id);
let screen = 'loading';
let paused = false, platformPaused = false, adOpen = false;
let hintOn = false, resetTipUntil = 0, focusNudge = false, playFocused = false;
let touchMode = false;
const dbg = { timeScale: 1, fps: 0, frames: 0, showFps: false, manual: false, gearToggles: 0, steps: 0 };
const q = new URLSearchParams(location.search);
if (q.get('fps') === '1') dbg.showFps = true;

// Safe-area insets (notch / rounded corners) in canvas pixels, so the canvas HUD stays clear of them.
let SAFE = { t: 0, r: 0, b: 0, l: 0 };
function readSafe() {
  try {
    const cs = getComputedStyle($('safeProbe'));
    const k = canvas.width / Math.max(1, window.innerWidth);
    SAFE = { t: (parseFloat(cs.paddingTop) || 0) * k, r: (parseFloat(cs.paddingRight) || 0) * k, b: (parseFloat(cs.paddingBottom) || 0) * k, l: (parseFloat(cs.paddingLeft) || 0) * k };
  } catch (e) { SAFE = { t: 0, r: 0, b: 0, l: 0 }; }
}
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const ih = Math.max(1, window.innerHeight), iw = Math.max(1, window.innerWidth);
  H = Math.round(Math.max(360, Math.min(720, ih * dpr)));
  W = Math.round(H * Math.max(1.2, Math.min(2.4, iw / ih)));
  canvas.width = W; canvas.height = H;
  readSafe();
  $('rotate').classList.toggle('hidden', !(touchMode && ih > iw * 1.05));
}

// After any overlay appears, ignore button activations for UI_LOCK_MS, and ignore a pointer whose
// pointerdown started before the screen appeared (a held GAS finger lifting must never click MENU).
const UI_LOCK_MS = 1000;
let uiLockUntil = 0;
let shownPanel = null;
const pointersDown = new Set();
const stalePointers = new Set();
function armUiLock(ms = UI_LOCK_MS) {
  uiLockUntil = Math.max(uiLockUntil, performance.now() + ms);
  for (const id of pointersDown) stalePointers.add(id);
}
function uiLocked() { return performance.now() < uiLockUntil && (shownPanel === 'results' || shownPanel === 'qual' || shownPanel === 'levels' || shownPanel === 'pause'); }
function isUiButton(t) { return !!(t && t.closest && t.closest('button, .btn, .card')); }
let staleClicks = 0; // click events often lack pointerId; consume one after a stale pointerup
function activationBlocked(e) {
  if (uiLocked()) return true;
  if (e && e.pointerId != null && stalePointers.has(e.pointerId)) return true;
  if (staleClicks > 0) { staleClicks--; return true; }
  return false;
}

function show(id) {
  const changed = id != null && id !== shownPanel;
  shownPanel = id;
  ['title', 'howto', 'credits', 'levels', 'garage', 'qual', 'results', 'pause', 'gameover'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
  $('pauseBtn').classList.toggle('hidden', id !== null || screen !== 'play');
  $('touch').classList.toggle('hidden', !(touchMode && screen === 'play' && id === null));
  $('gearBtn').classList.toggle('hidden', !save || !save.settings.manualGears);
  if (changed && (id === 'results' || id === 'qual' || id === 'levels' || id === 'pause' || id === 'gameover')) armUiLock();
}
function setScreen(s, panel) { screen = s; show(panel === undefined ? null : panel); setMusicStem(s === 'play' ? 'music_race' : 'music_menu'); setAudio({ duck: false }); music(!!(save && save.settings.music)); }

function applySettings() {
  setAudio({ sfx: save.settings.sfx, music: save.settings.music });
  $('optSfx').textContent = 'Sound: ' + (save.settings.sfx ? 'On' : 'Off');
  $('optMusic').textContent = 'Music: ' + (save.settings.music ? 'On' : 'Off');
  $('optGears').textContent = 'Gears: ' + (save.settings.manualGears ? 'Manual' : 'Auto');
  if ($('pauseSfx')) $('pauseSfx').textContent = 'Sound: ' + (save.settings.sfx ? 'On' : 'Off');
  if ($('pauseMusic')) $('pauseMusic').textContent = 'Music: ' + (save.settings.music ? 'On' : 'Off');
  if ($('pauseGears')) $('pauseGears').textContent = 'Gears: ' + (save.settings.manualGears ? 'Manual' : 'Auto');
  if (G) G.manualGears = save.settings.manualGears;
  music(!!save.settings.music);
}

function records() {
  const lv = LEVELS[levelIdx], st = curStat();
  $('lvlName').innerHTML = `LEVEL ${lv.id} · <b>${lv.name}</b> <span class="pips">${'★'.repeat(lv.stars)}${'☆'.repeat(LEVELS.length - lv.stars)}</span>`;
  $('records').innerHTML = `BEST LAP <b>${fmt(st.bestLap)}</b> &nbsp; HIGH SCORE <b>${st.highScore}</b>` + (st.bestPos ? ` &nbsp; BEST FINISH <b>P${st.bestPos}</b>` : '') + ` &nbsp; <span class="gold">⬤ ${save.coins|0}</span>`;
}

function applyLevelIdx(i) {
  levelIdx = Math.max(0, Math.min(LEVELS.length - 1, i));
  const lv = LEVELS[levelIdx];
  G = createGame(lv);
  G.manualGears = save.settings.manualGears;
  layers = layerCache[levelIdx] || (layerCache[levelIdx] = buildBackdrop(lv.pal));
  setPalette(lv.pal);
  startAttract(G);
  save.lastLevel = lv.id;
}

function showLevels() {
  const box = $('levelGrid');
  box.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const locked = i >= unlockedCount();
    const st = save.levels[lv.id] || {};
    const b = document.createElement('button');
    b.className = 'card' + (locked ? ' locked' : '') + (i === levelIdx ? ' cur' : '');
    b.dataset.level = String(i);
    b.disabled = locked;
    const first = !st.cleared;
    const reward = levelCoins(lv.id, first);
    b.innerHTML = `<span class="n">${lv.id}</span><span class="t">${locked ? 'LOCKED' : lv.name}</span>`
      + `<span class="pips">${'★'.repeat(lv.stars)}${'☆'.repeat(LEVELS.length - lv.stars)}</span>`
      + `<span class="d">${locked ? 'Finish the previous race to unlock' : lv.blurb}</span>`
      + `<span class="r">${locked ? 'Locked' : (st.bestPos ? 'Best P' + st.bestPos + ' · ' : '') + 'Lap ' + fmt(st.bestLap)}</span>`
      + `<span class="coins">${locked ? '' : (first ? 'First finish ' : 'Replay ') + reward + ' coins'}</span>`;
    b.addEventListener('click', (e) => {
      e.preventDefault(); if (activationBlocked(e)) return; audioUserGesture(); if (locked) return;
      sfx('click'); applyLevelIdx(i); writeSave(save); applySettings(); goTitle();
    });
    box.appendChild(b);
  });
  show('levels'); screen = 'levels';
  const cur = box.querySelector('.cur'); if (cur) cur.focus({ preventScroll: true });
}

function goTitle() {
  paused = false;
  startAttract(G);
  setScreen('title', 'title');
  records();
  $('startBtn').focus({ preventScroll: true });
}

function beginQualifying() {
  sfx('click'); clearInputQueues(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  applyPlayAssist();
  startQualifying(G, { recordSplits: (curStat().qualSplits || null) });
  G.manualGears = save.settings.manualGears;
  setScreen('play');
  platform.gameplayStart();
  focusPlay();
  armTutorial();
}
// First ever title START skips the time trial (auto grid P4) so a new player
// sees a race result sooner. Later starts, RACE AGAIN, NEXT LEVEL, ?unlockall=1
// and __cc.start() still go through qualifying.
function beginFromTitle() {
  if (!unlockAll && save && save.hints && !save.hints.firstRaceDone) {
    save.hints.firstRaceDone = true;
    writeSave(save);
    sfx('click'); clearInputQueues(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    G.grid = 4;
    applyPlayAssist();
    startRace(G);
    G.manualGears = save.settings.manualGears;
    G.say('RACE!', 'First race — starting P4. Time trials unlock after this.', 3.2);
    setScreen('play');
    platform.gameplayStart();
    focusPlay();
    armTutorial();
    return;
  }
  beginQualifying();
}
function beginRace() {
  sfx('click'); clearInputQueues(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  applyPlayAssist();
  startRace(G);
  setScreen('play');
  platform.gameplayStart();
}
function isMobilePlay() {
  const t = platform.touchAllowed && platform.touchAllowed();
  if (t === true) return true;
  if (t === false) return false;
  return !!touchMode;
}
function applyPlayAssist() {
  applyLevel(LEVELS[levelIdx]);
  const on = isMobilePlay();
  if (G) G.mobileAssist = on;
  if (on) {
    CFG.cpExtend += (CFG.mobileCpBonus || 2);
    CFG.offroadDecel *= 0.65;
    CFG.offroadLimit *= 1.25;
  }
}
function beginRaceRestart() {
  sfx('click'); clearInputQueues(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  applyPlayAssist();
  startRace(G, true);
  G.manualGears = save.settings.manualGears;
  setScreen('play');
  platform.gameplayStart();
  focusPlay();
}
function showGameOver() {
  platform.gameplayStop();
  engineUpdate(false);
  const r = G;
  const dist = Math.max(0, r.p.raceDist) / r.L;
  $('goBody').innerHTML =
    `<div class="lvl">LEVEL ${LEVELS[levelIdx].id} · ${LEVELS[levelIdx].name}</div>`
    + `<div class="big">${Math.floor(r.score).toLocaleString()} <small>pts</small></div>`
    + `<div>Started P${r.grid} · ${dist.toFixed(2)} of ${CFG.laps} laps · ${r.passes} passes · ${r.stats.crashes} crash${r.stats.crashes === 1 ? '' : 'es'}</div>`
    + `<div>Out of lives. Restart the same race, or quit to the menu.</div>`;
  setScreen('gameover', 'gameover');
  $('goRestart').focus({ preventScroll: true });
}
function goRestartOrQuit(which) {
  if (screen !== 'gameover') return;
  if (which === 'restart') adThen('game_over', beginRaceRestart);
  else { paused = false; goTitle(); }
}
function cycleGameOverFocus(dir) {
  const a = $('goRestart'), b = $('goQuit');
  (dir < 0 ? a : b).focus({ preventScroll: true });
}
let goPadPrev = { x: 0, a: false, b: false };
function pollGameOverPad() {
  if (screen !== 'gameover' || uiLocked()) return;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let x = 0, a = false, b = false;
  for (const gp of pads) {
    if (!gp) continue;
    const ax = (gp.axes && gp.axes[0]) || 0;
    if (ax <= -0.5 || (gp.buttons[14] && gp.buttons[14].pressed)) x = -1;
    if (ax >= 0.5 || (gp.buttons[15] && gp.buttons[15].pressed)) x = 1;
    if (gp.buttons[12] && gp.buttons[12].pressed) x = -1;
    if (gp.buttons[13] && gp.buttons[13].pressed) x = 1;
    if (gp.buttons[0] && gp.buttons[0].pressed) a = true;
    if (gp.buttons[1] && gp.buttons[1].pressed) b = true;
  }
  if (x && !goPadPrev.x) cycleGameOverFocus(x);
  if (a && !goPadPrev.a) {
    const el = document.activeElement;
    if (el && (el.id === 'goRestart' || el.id === 'goQuit')) el.click();
    else goRestartOrQuit('restart');
  }
  if (b && !goPadPrev.b) goRestartOrQuit('quit');
  goPadPrev = { x, a, b };
}

async function adThen(placement, next) {
  // Natural breaks only: RACE AGAIN and NEXT LEVEL. No ad on QUIT / MENU / LEVELS.
  dbg.ads = dbg.ads || [];
  dbg.ads.push(placement);
  $('adWait').classList.remove('hidden');
  try { await platform.adBreak(placement, {}); } catch (e) { /* ignore */ }
  $('adWait').classList.add('hidden');
  next();
}

function onResult(r) {
  G.msg = null;
  platform.gameplayStop();
  engineUpdate(false);
  const st = curStat();
  const lv = LEVELS[levelIdx];
  if (r.mode === 'qualify') {
    if (r.qualTime != null && (st.bestQual == null || r.qualTime < st.bestQual)) st.bestQual = r.qualTime;
    if (r.qualTime != null && (st.bestLap == null || r.qualTime < st.bestLap)) {
      st.bestLap = r.qualTime;
      if (r.splits && r.splits.length) st.qualSplits = r.splits.slice();
    }
    writeSave(save);
    $('qualTitle').textContent = r.wrecked ? 'WRECKED!' : r.dnq ? 'OUT OF TIME' : 'GRID SET!';
    $('qualBody').innerHTML = r.wrecked
      ? `You wrecked in the time trial, so you start from the back of the grid: <b>P${r.grid}</b>.<br>Lives in the race: <b>${CFG.lives}</b>.`
      : r.dnq
      ? `Out of time. You start from the back: <b>P${r.grid}</b>.`
      : `Lap <b>${fmt(r.qualTime)}</b> — you start <b>P${r.grid}</b> of ${CFG.gridSize}.` + (r.grid === 1 ? '<br><span class="gold">FRONT ROW!</span>' : '');
    setScreen('qual', 'qual');
    $('raceBtn').focus({ preventScroll: true });
    return;
  }
  const isNewHi = r.score > st.highScore;
  const isNewLap = r.bestLap != null && (st.bestLap == null || r.bestLap < st.bestLap);
  save.races++;
  if (isNewHi) st.highScore = r.score;
  if (isNewLap) st.bestLap = r.bestLap;
  if (r.finished && (st.bestPos == null || r.pos < st.bestPos)) st.bestPos = r.pos;
  let unlockedNow = null;
  let coinsGot = 0;
  if (r.finished && levelIdx + 1 < LEVELS.length && save.unlocked < lv.id + 1) { save.unlocked = lv.id + 1; unlockedNow = LEVELS[levelIdx + 1]; }
  if (r.finished) {
    const first = !st.cleared;
    coinsGot = levelCoins(lv.id, first);
    save.coins = (save.coins | 0) + coinsGot;
    st.cleared = true;
  }
  writeSave(save);
  if (r.finished) { platform.levelCompleted && platform.levelCompleted(); if (r.pos === 1) platform.happytime(); }
  else platform.levelFailed && platform.levelFailed();
  const hasNext = r.finished && levelIdx + 1 < unlockedCount();
  const allDone = r.finished && levelIdx + 1 >= LEVELS.length;
  $('resTitle').textContent = r.finished ? (r.pos === 1 ? 'YOU WIN!' : `FINISHED P${r.pos}`) : 'TIME UP';
  const laps = r.lapTimes.map((t, i) => `<div>Lap ${i + 1}: ${fmt(t)}</div>`).join('');
  $('resBody').innerHTML = `
    <div class="lvl">LEVEL ${lv.id} · ${lv.name}</div>
    <div class="big">${r.score.toLocaleString()} <small>pts</small>${isNewHi ? ' <span class="gold">NEW HIGH SCORE</span>' : ''}</div>
    <div>${r.finished ? `Race time ${fmt(r.raceTime)}` : `Distance ${(r.distance).toFixed(2)} of ${CFG.laps} laps`} · started P${r.grid} · ${r.passes} passes · ${r.crashes} crash${r.crashes === 1 ? '' : 'es'}${r.restarts ? ` · ${r.restarts} restart${r.restarts === 1 ? '' : 's'}` : ''}</div>
    <div class="laps">${laps || ''}</div>
    <div>Best lap ${fmt(r.bestLap)}${isNewLap ? ' <span class="gold">NEW RECORD</span>' : ''}</div>
    ${coinsGot ? `<div class="gold">+${coinsGot} COINS  ·  bag ${save.coins}</div>` : ''}
    ${unlockedNow ? `<div class="gold">LEVEL ${unlockedNow.id} UNLOCKED: ${unlockedNow.name}</div>` : ''}
    ${allDone ? '<div class="gold">ALL LEVELS CLEARED!</div>' : ''}`;
  $('nextBtn').classList.toggle('hidden', !hasNext);
  setScreen('results', 'results');
  (hasNext ? $('nextBtn') : $('againBtn')).focus({ preventScroll: true });
}

function pauseGame(on) {
  if (screen !== 'play' && !(screen === 'paused')) return;
  if (on && screen === 'play') { paused = true; screen = 'paused'; show('pause'); platform.gameplayStop(); engineUpdate(false); }
  else if (!on && screen === 'paused') { paused = false; screen = 'play'; show(null); platform.gameplayStart(); }
}

function handleEvents() {
  for (const e of G.events) {
    switch (e.type) {
      case 'beep': sfx('beep', 0.8); break;
      case 'go': sfx('go', 0.9); break;
      case 'checkpoint': sfx('checkpoint', 0.9); break;
      case 'lap': sfx('checkpoint', 0.9); break;
      case 'qualified': case 'finish': sfx('fanfare', 0.9); break;
      case 'crash': sfx('crash', 1); showResetTip(); break;
      case 'lifeout': case 'qualwreck': sfx('timeup', 0.7); break;
      case 'gameover': sfx('timeup', 0.7); showGameOver(); break;
      case 'restart': clearInputQueues(); break;
      case 'recover':
        if (G.manualGears) {
          while (takeGearToggle()) {
            G.p.gear = G.p.gear === 'LO' ? 'HI' : 'LO';
            dbg.gearToggles++;
            sfx('click', 0.5);
          }
        }
        break;
      case 'bump': sfx('bump', 0.8, 150); break;
      case 'timeup': sfx('timeup', 0.8); break;
      case 'gear': dbg.gearToggles++; sfx('click', 0.5); break;
    }
  }
}

let last = performance.now(), acc = 0, fpsT = 0, fpsN = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (dbg.manual) return; // tests drive frameBody() themselves with synthetic frame times
  frameBody(dt);
}
let manualLatch = false;
function frameBody(dt) {
  // Drain leftover rAF accumulator once when tests take over. Zeroing every
  // manual tick would also drop sub-step accumulation (144/240 Hz gear taps).
  if (dbg.manual) {
    if (!manualLatch) { acc = 0; manualLatch = true; }
  } else {
    manualLatch = false;
  }
  fpsT += dt; fpsN++;
  if (fpsT >= 0.5) { dbg.fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
  const frozen = paused || platformPaused || adOpen || screen === 'qual' || screen === 'results' || screen === 'gameover';
  if (!frozen && G) {
    acc += dt * dbg.timeScale;
    let n = 0;
    const playing = screen === 'play';
    if (!playing) clearInputQueues();
    // Held keys are read once per frame; queued presses (gear) are consumed one per fixed step, so a press is never
    // dropped by a frame with zero steps, and never applied twice by a frame with several.
    const inp = playing ? readInput() : { steer: 0, throttle: 0, brake: 0 };
    while (acc >= STEP && n < 240) {
      const gearToggle = playing && !(G.p && G.p.crash) && takeGearToggle();
      const reset = playing && !(G.p && G.p.crash) && takeReset();
      step(G, STEP, playing ? { ...inp, gearToggle, reset } : inp);
      dbg.steps++;
      if (playing) { handleEvents(); if (n === 0) endFrameLatches(); }
      acc -= STEP; n++;
      if (playing && G.result) { onResult(G.result); break; }
    }
  } else { acc = 0; clearInputQueues(); }
  if (G) {
    render(g, W, H, G, { layers, dt: frozen ? 0 : dt, hud: screen !== 'title' && screen !== 'howto' && screen !== 'credits' && screen !== 'levels' && screen !== 'garage' && screen !== 'gameover', highScore: curStat().highScore, bestLap: curStat().bestLap, touch: touchMode, safe: SAFE, fps: dbg.showFps ? dbg.fps : 0, skin: save && save.skin, hintCp: hintOn && screen === 'play' && G && G.mode === 'qualify' && !(G.cpTimes && G.cpTimes.length) });
    const sp = G.p.speed / CFG.maxSpeed;
    engineUpdate(screen === 'play' && !frozen, sp, G.p.rev, G.p.skid > 0.3 ? G.p.skid : 0, G.p.offroad && sp > 0.05 ? Math.min(1, sp * 2) : 0);
  }
  hideResetTipIfDue();
  pollGameOverPad();
  dbg.frames++;
}


function focusPlay() {
  try { window.focus(); canvas.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  playFocused = false;
  focusNudge = false;
  const mark = () => { playFocused = true; focusNudge = false; const n = $('hintFocus'); if (n) n.classList.add('hidden'); };
  const onKey = () => { mark(); window.removeEventListener('keydown', onKey, true); };
  window.addEventListener('keydown', onKey, true);
  setTimeout(() => {
    if (screen !== 'play' || playFocused) return;
    focusNudge = true;
    const n = $('hintFocus'); if (n) n.classList.remove('hidden');
  }, 3000);
}
function armTutorial() {
  hintOn = !(save.hints && save.hints.tutorial);
  const el = $('hintKeys');
  if (el) el.classList.toggle('hidden', !hintOn || touchMode);
  if (hintOn) {
    const clear = () => {
      if (!hintOn) return;
      hintOn = false;
      if (el) el.classList.add('hidden');
      save.hints = save.hints || {};
      save.hints.tutorial = true;
      writeSave(save);
      window.removeEventListener('keydown', clear, true);
    };
    window.addEventListener('keydown', clear, true);
    setTimeout(clear, 8000);
  }
}
function showResetTip() {
  const el = $('resetTip');
  if (!el) return;
  el.classList.remove('hidden');
  el.textContent = touchMode ? 'Tap RESET to respawn on the track' : 'Press R to respawn on the track';
  resetTipUntil = (G && G.t || 0) + 4;
}
function hideResetTipIfDue() {
  const el = $('resetTip');
  if (!el || el.classList.contains('hidden')) return;
  if (!G || G.t >= resetTipUntil) el.classList.add('hidden');
}

function showGarage() {
  const box = $('skinGrid');
  if (!box) return;
  $('coinBal').textContent = 'Coins: ' + (save.coins | 0);
  box.innerHTML = '';
  SKINS.forEach((s) => {
    const owned = save.unlockedSkins.includes(s.id);
    const on = (save.skin | 0) === s.id;
    const b = document.createElement('button');
    b.className = 'card' + (on ? ' cur' : '') + (!owned && s.cost > (save.coins | 0) ? ' locked' : '');
    b.innerHTML = `<span class="n" style="background:${s.body};color:${s.trim};padding:2px 6px;border-radius:6px">■</span>`
      + `<span class="t">${s.name}</span>`
      + `<span class="d">${s.cost ? (owned ? 'Owned' : s.cost + ' coins') : 'Free'}</span>`
      + `<span class="r">${on ? 'Equipped' : owned ? 'Equip' : 'Buy'}</span>`
      + `<span class="d">Looks only — same handling</span>`;
    b.addEventListener('click', (e) => {
      e.preventDefault(); if (activationBlocked(e)) return; audioUserGesture(); sfx('click');
      if (owned) { save.skin = s.id; writeSave(save); showGarage(); return; }
      if ((save.coins | 0) >= s.cost) {
        save.coins -= s.cost;
        if (!save.unlockedSkins.includes(s.id)) save.unlockedSkins.push(s.id);
        save.skin = s.id;
        writeSave(save);
        showGarage();
      }
    });
    box.appendChild(b);
  });
  show('garage'); screen = 'garage';
}

function wireUi() {
  const click = (id, f) => $(id).addEventListener('click', (e) => { e.preventDefault(); if (activationBlocked(e)) return; audioUserGesture(); f(); });
  click('startBtn', beginFromTitle);
  click('howBtn', () => { sfx('click'); show('howto'); screen = 'howto'; });
  click('howBack', () => { sfx('click'); goTitle(); });
  click('credBtn', () => { sfx('click'); show('credits'); screen = 'credits'; });
  click('credBack', () => { sfx('click'); goTitle(); });
  click('raceBtn', beginRace);
  click('againBtn', () => { sfx('click'); adThen('game_over', beginQualifying); });
  click('nextBtn', () => { sfx('click'); adThen('game_over', () => { applyLevelIdx(levelIdx + 1); writeSave(save); applySettings(); beginQualifying(); }); });
  click('levelsBtn', () => { sfx('click'); showLevels(); });
  click('lvlBtn', () => { sfx('click'); showLevels(); });
  click('lvlBack', () => { sfx('click'); goTitle(); });
  click('menuBtn', () => { sfx('click'); goTitle(); });
  click('resumeBtn', () => { sfx('click'); pauseGame(false); });
  click('quitBtn', () => { sfx('click'); paused = false; platform.gameplayStop(); engineUpdate(false); goTitle(); });
  click('pauseBtn', () => pauseGame(true));
  click('garageBtn', () => { sfx('click'); showGarage(); });
  click('garageBack', () => { sfx('click'); goTitle(); });
  click('goRestart', () => { sfx('click'); goRestartOrQuit('restart'); });
  click('goQuit', () => { sfx('click'); goRestartOrQuit('quit'); });
  if ($('pauseSfx')) click('pauseSfx', () => { save.settings.sfx = !save.settings.sfx; applySettings(); writeSave(save); sfx('click'); });
  if ($('pauseMusic')) click('pauseMusic', () => { save.settings.music = !save.settings.music; applySettings(); writeSave(save); });
  if ($('pauseGears')) click('pauseGears', () => { save.settings.manualGears = !save.settings.manualGears; applySettings(); writeSave(save); sfx('click'); });
  click('optSfx', () => { save.settings.sfx = !save.settings.sfx; applySettings(); writeSave(save); sfx('click'); });
  click('optMusic', () => { save.settings.music = !save.settings.music; applySettings(); writeSave(save); });
  click('optGears', () => { save.settings.manualGears = !save.settings.manualGears; applySettings(); writeSave(save); sfx('click'); });
  document.querySelectorAll('#touch [data-t]').forEach((el) => bindTouch(el, el.dataset.t));
  const gesture = (e) => { audioUserGesture(); if (e && e.pointerType === 'touch' && !touchMode && platform.touchAllowed() !== false) { touchMode = true; document.body.classList.add('touch'); resize(); show(currentPanel()); } };
  window.addEventListener('pointerdown', (e) => {
    pointersDown.add(e.pointerId);
    gesture(e);
    if (activationBlocked(e) && isUiButton(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, { capture: true });
  const releasePointer = (e) => {
    const wasStale = stalePointers.has(e.pointerId) || uiLocked();
    pointersDown.delete(e.pointerId);
    if (wasStale) {
      staleClicks++;
      if (isUiButton(e.target)) { e.preventDefault(); e.stopPropagation(); }
    }
    // the following click (same turn) is blocked via staleClicks; then drop the mark
    const id = e.pointerId;
    setTimeout(() => { stalePointers.delete(id); if (staleClicks > 0) staleClicks--; }, 0);
  };
  window.addEventListener('pointerup', releasePointer, { capture: true });
  window.addEventListener('pointercancel', releasePointer, { capture: true });
  document.addEventListener('click', (e) => {
    if (activationBlocked(e) && isUiButton(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, { capture: true });
  initInput((e) => {
    audioUserGesture();
    if (e.repeat) return; // holding P / M / Enter must not flicker pause, mute or start
    if ((e.code === 'Enter' || e.code === 'Space') && uiLocked()) { e.preventDefault(); return; }
    if (e.code === 'KeyP') { if (screen === 'play') pauseGame(true); else if (screen === 'paused') pauseGame(false); }
    if (screen === 'gameover') {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowUp' || e.code === 'KeyA' || e.code === 'KeyW') { e.preventDefault(); cycleGameOverFocus(-1); return; }
      if (e.code === 'ArrowRight' || e.code === 'ArrowDown' || e.code === 'KeyD' || e.code === 'KeyS') { e.preventDefault(); cycleGameOverFocus(1); return; }
      if (e.code === 'KeyR') { e.preventDefault(); if (!uiLocked()) goRestartOrQuit('restart'); return; }
      if (e.code === 'KeyQ' || e.code === 'Escape') { e.preventDefault(); if (!uiLocked()) goRestartOrQuit('quit'); return; }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (uiLocked()) return;
        const el = document.activeElement;
        if (el && (el.id === 'goRestart' || el.id === 'goQuit')) el.click();
        else goRestartOrQuit('restart');
        return;
      }
    }
    if (e.code === 'Enter' || (e.code === 'Space' && screen !== 'play')) {
      if (screen === 'title' && document.activeElement && document.activeElement.tagName !== 'BUTTON') beginFromTitle();
    }
    if (e.code === 'KeyM') { save.settings.sfx = !save.settings.sfx; save.settings.music = save.settings.sfx; applySettings(); writeSave(save); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (screen === 'play') pauseGame(true); audioSuspend(); } else audioResume();
  });
  window.addEventListener('resize', resize);
}
function currentPanel() {
  return { title: 'title', howto: 'howto', credits: 'credits', levels: 'levels', garage: 'garage', qual: 'qual', results: 'results', paused: 'pause', gameover: 'gameover' }[screen] || null;
}


function applyGameTitle() {
  const { line1, line2 } = gameTitleParts();
  document.title = document.getElementById('previewBadge') ? (GAME_TITLE + ' (PREVIEW)') : GAME_TITLE;
  const h1 = document.querySelector('#title h1');
  if (h1) {
    h1.textContent = '';
    h1.append(line1);
    if (line2) {
      const sp = document.createElement('span');
      sp.textContent = line2;
      h1.append(sp);
    }
  }
  const cred = document.getElementById('credGameTitle');
  if (cred) cred.textContent = GAME_TITLE;
}

async function boot() {
  await platform.init();
  // Playgama: trust bridge.device.type (mobile/tablet) so the touch UI is mobile-only; other builds detect the input type.
  const pgTouch = platform.touchAllowed();
  touchMode = pgTouch !== null ? pgTouch : (!!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0));
  if (touchMode) document.body.classList.add('touch');
  platform.setLoadingProgress(10);
  resize();
  await loadArt();
  buildSprites();
  platform.setLoadingProgress(60);
  save = await loadSave(platform.storage);
  platform.setLoadingProgress(90);
  applyLevelIdx(Math.min(save.lastLevel - 1, unlockedCount() - 1));
  wireUi();
  applySettings();
  platform.onAudio((on) => setAudio({ platformMuted: !on }));
  setAudio({ platformMuted: platform.audioMuted });
  platform.onPause((p) => { platformPaused = p; setAudio({ paused: p }); });
  platform.onAd((open) => { adOpen = open; setAudio({ ad: open }); });
  applyGameTitle();
  initFullscreen(platform.id, () => touchMode);
  if ($('credArt')) $('credArt').innerHTML = ART_CREDITS.map((c) => `<li>${c}</li>`).join('');
  $('credAudio').innerHTML = AUDIO_CREDITS.map((c) => `<li>${c}</li>`).join('');
  $('credList').innerHTML = (platform.credits || []).map((c) => `<li>${c}</li>`).join('') || '<li>None in this build.</li>';
  $('ver').textContent = 'v' + VERSION + (platform.id !== 'web' ? ' · ' + platform.id : '');
  goTitle();
  $('loading').classList.add('hidden');
  render(g, W, H, G, { layers, dt: 0, hud: false, highScore: 0, bestLap: null });
  platform.setLoadingProgress(100);
  platform.gameReady();
  requestAnimationFrame((t) => { last = t; frame(t); });
  loadAudio();
}

// Billboard audit: every board's measured text boxes vs the safe band, plus a pixel diff against a text-free copy
// (the diff is exactly the text ink, so any pixel outside the safe area is an overflow).
function boardAudit() {
  const out = [];
  for (const k of Object.keys(SPR)) {
    if (!k.startsWith('bb_')) continue;
    const c = SPR[k].c, spec = c.__spec, fit = c.__fit;
    const blank = boardBlank(spec);
    const w = c.width, h = c.height;
    const a = c.getContext('2d').getImageData(0, 0, w, h).data, b = blank.getContext('2d').getImageData(0, 0, w, h).data;
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const boxesOk = fit.boxes.every((bx) => bx.x0 >= BOARD_FIT.x0 - 0.01 && bx.x1 <= BOARD_FIT.x1 + 0.01);
    // same check after scaling the bitmap to the sizes the renderer draws it at (text and panel scale together)
    const scaleOk = [0.1, 0.25, 0.5, 1, 2, 3.5].map((sc) => {
      const sw = Math.max(1, Math.round(w * sc)), sh = Math.max(1, Math.round(h * sc));
      const grab = (img) => { const t = document.createElement('canvas'); t.width = sw; t.height = sh; const tg = t.getContext('2d'); tg.imageSmoothingEnabled = true; tg.drawImage(img, 0, 0, sw, sh); return tg.getImageData(0, 0, sw, sh).data; };
      const A = grab(c), B = grab(blank);
      let lx = 1e9, hx = -1, ly = 1e9, hy = -1;
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4; if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2] || A[i + 3] !== B[i + 3]) { if (x < lx) lx = x; if (x > hx) hx = x; if (y < ly) ly = y; if (y > hy) hy = y; } }
      const tol = 1.5; // px of resampling blur
      return { sc, ok: hx >= 0 && lx >= 10 * sc - tol && hx <= 310 * sc + tol && ly >= 10 * sc - tol && hy <= 130 * sc + tol };
    });
    out.push({ key: k, scaleOk: scaleOk.every((q) => q.ok), scaleFail: scaleOk.filter((q) => !q.ok).map((q) => q.sc), text: spec.text, sub: spec.sub, lines: fit.main.lines.length, mainPx: fit.main.size, subPx: fit.sub.size, boxesOk, ink: { x0, x1, y0, y1, n },
      inside: n > 0 && x0 >= 10 && x1 <= 309 && y0 >= 10 && y1 <= 129, insideSafe: n > 0 && x0 >= BOARD_FIT.x0 - 2 && x1 <= BOARD_FIT.x1 + 2 });
  }
  return out;
}

// Test / debug surface (read-mostly; used by tools/test.mjs)
window.__cc = {
  get G() { return G; }, get screen() { return screen; }, get save() { return save; }, dbg, CFG, platform: () => platform.id,
  audio: audioStatus, position: () => position(G),
  setAutopilot(on) { if (G) G.autopilot = !!on; }, gameTitle: GAME_TITLE,
  start: () => beginQualifying(), race: () => beginRace(), version: VERSION,
  levels: LEVELS, selectLevel(i) { applyLevelIdx(i); applySettings(); goTitle(); }, get levelIdx() { return levelIdx; }, curStat, unlockedCount,
  fullscreen: fullscreenState, uiLocked, armUiLock, UI_LOCK_MS, boardAudit, tick: (dtMs) => frameBody(dtMs / 1000), inputQueueDepth,
  SPR, showLevels, onResultForTest: (r) => onResult(r), gridFromTime, hard: (k) => !!(SPR[k] && SPR[k].hard), isMobilePlay,
};

boot().catch((e) => { console.error(e); $('loading').textContent = 'Failed to start: ' + (e && e.message); });
