// Race simulation: player physics, AI cars, qualifying, timed race with checkpoints,
// collisions (roadside objects and cars), scoring. Pure logic; rendering is separate.
import { SEG_LEN, ROAD_W, buildTrack, decorate, findSegment } from './track.js';
import { LEVELS } from './levels.js';
import { SPR, mulberry } from './sprites.js';

export const CFG = {
  maxSpeed: SEG_LEN * 60,      // world units / s at top gear redline (shown as 290 km/h)
  kmh: 290,
  centrifugal: 0.3,
  brake: SEG_LEN * 60 * 1.1,
  coast: SEG_LEN * 60 / 5,
  offroadDecel: SEG_LEN * 60 / 1.6,
  offroadLimit: SEG_LEN * 60 / 4,
  lo: { top: 0.56, accel: 1 / 3.0 },
  hi: { top: 1.0, accel: 1 / 5.0, bogBelow: 0.35, bogAccel: 1 / 16 },
  carW: 640,          // world width of every car
  carLen: SEG_LEN * 1.1,
  laps: 3,
  cpFracs: [1 / 3, 2 / 3, 1],
  raceStartTime: 34,  // seconds on the clock at GO (L1 default; early levels eased v0.2.7)
  cpExtend: 17,       // seconds added per checkpoint / lap line
  qualTime: 62,
  qualPar: 39.8,      // lap time (s) that earns P1 (front row); each later grid slot is +qualStep slower (v0.2.2: tighter than v0.2.1's 41 / +4%)
  qualStep: 0.045,
  lives: 5,           // race wrecks allowed before game-over (a wreck costs one life); not used in qualifying
  restartDelay: 0.8,  // s after the last crash animation before the game-over screen
  mobileCpBonus: 2,   // extra checkpoint seconds on mobile/touch (assist only)
  gridSize: 8,
  crashTime: 1.9,
  invuln: 1.6,
  resetCooldown: 2,  // s between R (reset onto the track) uses
  startLineSeg: 12,
  // AI / level tuning (level 1 = the v0.1.0 values)
  aiBase: 0.9, aiSpread: 0.2, aiCurvePen: 0.055, aiBlock: 0, trafficCars: 5,
};
const CFG_DEFAULTS = { ...CFG };
export function applyLevel(level) {
  Object.assign(CFG, CFG_DEFAULTS, level.cfg || {});
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, p) => a + (b - a) * p;

export function createGame(level = LEVELS[0]) {
  applyLevel(level);
  const track = buildTrack(level.layout);
  const rnd = mulberry(4242 + level.id * 101);
  decorate(track, rnd, level.scenery);
  const L = track.length;
  const lineZ = CFG.startLineSeg * SEG_LEN;
  // gantries (start/finish + checkpoints) and their posts
  const gantryAt = (frac, kind) => {
    const z = (lineZ + frac * L) % L;
    const s = findSegment(track, z);
    s.gantry = kind;
    s.sprites.push({ kind: 'post', offset: -1.32 }, { kind: 'post', offset: 1.32 });
    // keep the gantry segment clear of other scenery near the road
    s.sprites = s.sprites.filter((sp) => sp.kind === 'post' || Math.abs(sp.offset) > 2.2);
  };
  gantryAt(0, 'start');
  CFG.cpFracs.slice(0, -1).forEach((f) => gantryAt(f, 'cp'));
  // grid boxes are painted by the renderer (segments just behind the line)

  const G = {
    track, L, lineZ, cfg: CFG, level,
    mode: 'attract', phase: 'drive',
    t: 0,
    countdown: 0,
    p: null,
    cars: [],
    timeLeft: 0,
    lapStart: 0, lapTimes: [], bestLapThis: null, raceTime: 0,
    nextCp: 0, cpList: [],
    score: 0, passes: 0,
    grid: 8, qualTime: null, dnq: false, wrecked: false,
    lives: 0, restarts: 0, restartAt: null, gameOverAt: null, gameOver: false, score0: 0, mobileAssist: false,
    msg: null, events: [],
    finishT: 0, result: null,
    resetAt: 0,
    autopilot: false,
    shake: 0, flash: 0, float: null,
    stats: { crashes: 0, bumps: 0, checkpoints: 0, laps: 0, skidTime: 0 },
  };
  G.emit = (type, data) => G.events.push({ type, ...data });
  G.say = (text, sub, dur = 2) => { G.msg = { text, sub, until: G.t + dur }; };
  G.playerZ = () => wrap(lineZ + G.p.raceDist, L);
  G.cameraZ = (camOffset) => wrap(lineZ + G.p.raceDist - camOffset, L);
  return G;
}

export function wrap(z, L) { return ((z % L) + L) % L; }
function dzWrap(a, b, L) { let d = wrap(a - b, L); if (d > L / 2) d -= L; return d; }

function newPlayer(raceDist, x) {
  return { raceDist, x, speed: 0, gear: 'LO', crash: 0, crashT: 0, invuln: 0, skid: 0, offroad: 0, steer: 0, rev: 0, spin: 0, lastSeg: -1 };
}

const AI_NAMES = ['VEGA', 'NOVA', 'ORION', 'LYRA', 'DRACO', 'RIGEL', 'ALTAIR', 'CASSI'];

function makeCars(G, n, mode, playerSlot) {
  const cars = [];
  const rnd = mulberry(99 + (G.seed || 0));
  let ci = 1;
  for (let slot = 0; slot < n + 1; slot++) {
    if (mode === 'race' && slot === playerSlot) continue;
    let raceDist, offset;
    if (mode === 'race') { raceDist = -slot * SEG_LEN * 3 - SEG_LEN; offset = slot % 2 ? 0.45 : -0.45; }
    else { raceDist = SEG_LEN * (40 + (slot * 260) + rnd() * 60); offset = (rnd() - 0.5) * 1.4; }
    const strength = mode === 'race' ? CFG.aiBase - (cars.length / n) * CFG.aiSpread + rnd() * 0.04 : 0.6 + rnd() * 0.1;
    cars.push({
      id: cars.length, name: AI_NAMES[cars.length % AI_NAMES.length], color: ci,
      raceDist, offset, laneTarget: offset, speed: 0, top: CFG.maxSpeed * strength,
      z: 0, ahead: true, launchDelay: mode === 'race' ? 0.15 + slot * 0.08 : 0,
    });
    ci = ci % 8 + 1;
  }
  return cars;
}

export function startQualifying(G, opts = {}) {
  G.mode = 'qualify'; G.phase = 'countdown'; G.countdown = 3.6; G.t = 0;
  G.p = newPlayer(-SEG_LEN * 2, 0);
  G.cars = makeCars(G, CFG.trafficCars, 'qualify');
  G.timeLeft = CFG.qualTime; G.lapTimes = []; G.lapStart = 0; G.raceTime = 0;
  G.cpList = CFG.cpFracs.map((f) => f * G.L);
  G.nextCp = 0; G.cpTimes = []; G.cpTotal = G.cpList.length;
  G.recordSplits = (opts && opts.recordSplits) || null;
  G.lastSplit = null; G.cpFlash = 0; G.flash = 0; G.float = null;
  G.score = 0; G.passes = 0; G.qualTime = null; G.dnq = false; G.wrecked = false; G.msg = null; G.result = null;
  G.lives = 0; G.restartAt = null; G.gameOverAt = null; G.gameOver = false;
  G.stats = { crashes: 0, bumps: 0, checkpoints: 0, laps: 0, skidTime: 0 };
  G.say('TIME TRIAL', 'Fast clean lap = front row. Any wreck = last place', 3.2);
}

export function fmtDiff(sec) {
  if (sec == null || !isFinite(sec)) return '—';
  const sign = sec > 0.005 ? '+' : sec < -0.005 ? '−' : '±';
  return sign + Math.abs(sec).toFixed(2);
}


export function gridFromTime(sec) {
  if (sec == null) return CFG.gridSize;
  // compare in whole milliseconds so a lap that equals a threshold (e.g. 50.84 s) lands on the right side of float rounding
  const ms = Math.round(sec * 1000);
  for (let k = 1; k < CFG.gridSize; k++) if (ms <= Math.round(CFG.qualPar * (1 + CFG.qualStep * (k - 1)) * 1000)) return k;
  return CFG.gridSize;
}

// restart = true: player chose Restart on game-over (same level and grid slot, lives and clock reset)
export function startRace(G, restart = false) {
  if (restart) { G.score = G.score0; G.restarts++; }
  else { G.score0 = G.score; G.restarts = 0; }
  G.lives = CFG.lives; G.restartAt = null; G.gameOverAt = null; G.gameOver = false;
  G.mode = 'race'; G.phase = 'countdown'; G.countdown = 3.6; G.t = 0;
  const slot = G.grid - 1;
  G.p = newPlayer(-slot * SEG_LEN * 3 - SEG_LEN, slot % 2 ? 0.45 : -0.45);
  G.cars = makeCars(G, CFG.gridSize - 1, 'race', slot);
  G.timeLeft = CFG.raceStartTime; G.lapTimes = []; G.lapStart = 0; G.raceTime = 0;
  G.cpList = []; G.bestLapThis = null;
  for (let lap = 0; lap < CFG.laps; lap++) CFG.cpFracs.forEach((f) => G.cpList.push((lap + f) * G.L));
  G.nextCp = 0; G.passes = 0; G.msg = null; G.result = null;
  G.cpTimes = []; G.cpTotal = G.cpList.length; G.recordSplits = null; G.lastSplit = null; G.cpFlash = 0; G.flash = 0; G.float = null;
  G.stats = { crashes: 0, bumps: 0, checkpoints: 0, laps: 0, skidTime: 0 };
  G.cars.forEach((c) => { c.ahead = c.raceDist > G.p.raceDist; });
  if (restart) G.say('RACE RESTART', `Lives back to ${CFG.lives}. Same grid.`, 3);
  else G.say('RACE', `Starting P${G.grid}`, 3);
}

export function startAttract(G) {
  G.mode = 'attract'; G.phase = 'drive'; G.t = 0;
  G.p = newPlayer(SEG_LEN * 30, 0);
  G.p.speed = CFG.maxSpeed * 0.6; G.p.gear = 'HI';
  G.cars = makeCars(G, 6, 'qualify');
  G.cars.forEach((c) => { c.speed = c.top * 0.9; });
  G.msg = null;
}

export function position(G) {
  let pos = 1;
  for (const c of G.cars) if (c.raceDist > G.p.raceDist) pos++;
  return pos;
}
export function currentLap(G) {
  return clamp(Math.floor(Math.max(0, G.p.raceDist) / G.L) + 1, 1, CFG.laps);
}

// Simple driver used by attract mode and the headless tests.
export function autopilotInput(G) {
  const p = G.p;
  const sp = p.speed / CFG.maxSpeed;
  const segNow = findSegment(G.track, G.playerZ());
  let worst = 0;
  for (let i = 0; i < 26; i++) {
    const s = G.track.segs[(segNow.index + i) % G.track.segs.length];
    if (Math.abs(s.curve) > Math.abs(worst)) worst = s.curve;
  }
  // pick a lane away from cars just ahead
  let target = 0;
  const pz = G.playerZ();
  for (const c of G.cars) {
    const d = dzWrap(c.z, pz, G.L);
    if (d > 0 && d < SEG_LEN * 30 && Math.abs(c.offset - p.x) < 0.7) target = c.offset > 0 ? -0.55 : 0.55;
  }
  const ff = sp * segNow.curve * CFG.centrifugal;
  const steer = clamp(ff + (target - p.x) * 2.2, -1, 1);
  const demand = sp * Math.abs(worst) * CFG.centrifugal;
  const lift = demand > 0.95;
  const brake = demand > 1.25;
  return { steer, throttle: lift ? 0 : 1, brake: brake ? 1 : 0, gearToggle: false };
}

export function step(G, dt, inp) {
  G.t += dt;
  G.events.length = 0;
  const p = G.p;
  const L = G.L;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 3);
  if (G.cpFlash > 0) G.cpFlash = Math.max(0, G.cpFlash - dt);
  if (G.float && G.t >= G.float.until) G.float = null;
  if (G.gameOverAt != null && G.t >= G.gameOverAt) {
    G.gameOverAt = null;
    G.gameOver = true;
    G.phase = 'over';
    G.emit('gameover');
    return;
  }

  if (G.phase === 'countdown') {
    const before = Math.ceil(G.countdown - 0.6);
    G.countdown -= dt;
    const after = Math.ceil(G.countdown - 0.6);
    if (after !== before && after >= 1 && after <= 3) G.emit('beep', { n: after });
    p.rev = inp.throttle ? Math.min(1, p.rev + dt * 3) : Math.max(0, p.rev - dt * 2);
    if (G.countdown <= 0.6) {
      G.phase = 'drive'; G.emit('go'); G.lapStart = G.t;
      G.say('GO!', null, 1);
    }
    updateCars(G, dt, false);
    return;
  }

  const driving = G.phase === 'drive';
  if (driving && G.mode !== 'attract' && G.restartAt == null && G.gameOverAt == null) {
    G.timeLeft -= dt;
    G.raceTime += dt;
    if (G.timeLeft <= 0) {
      G.timeLeft = 0;
      if (G.mode === 'qualify') { G.dnq = true; G.qualTime = null; G.grid = CFG.gridSize; G.phase = 'over'; G.finishT = G.t; G.emit('timeup'); G.say('TIME UP', 'Starting from the back of the grid', 3); }
      else { G.phase = 'over'; G.finishT = G.t; G.emit('timeup'); G.say('TIME UP', null, 3); }
    }
  }
  let input = inp;
  if (G.mode === 'attract' || G.autopilot || G.phase === 'finish') input = autopilotInput(G);
  if (G.phase === 'over') input = { steer: 0, throttle: 0, brake: 0.4 };

  // R snaps the car back onto the tarmac at the current distance (cooldown CFG.resetCooldown).
  if (input.reset && driving && !p.crash && G.restartAt == null && G.gameOverAt == null && G.t >= (G.resetAt || 0) && G.mode !== 'attract') {
    p.x = 0; p.steer = 0;
    G.resetAt = G.t + CFG.resetCooldown;
    G.say('BACK ON TRACK', null, 1.2);
    G.emit('reset');
  }

  // --- player ---
  const max = CFG.maxSpeed;
  const seg = findSegment(G.track, G.playerZ());
  const sp = p.speed / max;
  p.rev = Math.max(0, p.rev - dt * 2);
  if (p.invuln > 0) p.invuln -= dt;
  if (p.crash) {
    p.crashT -= dt;
    p.speed = Math.max(0, p.speed - max * 1.5 * dt);
    p.spin += dt * 9;
    if (p.crashT <= 0) {
      p.crash = 0; p.x = clamp(p.x, -0.6, 0.6) * 0.3; p.speed = 0; p.invuln = CFG.invuln; p.gear = 'LO'; p.spin = 0;
      G.emit('recover');
    }
  } else {
    const steer = clamp(input.steer || 0, -1, 1);
    // Keyboard/gamepad keep a short steer lerp; touch snaps (no lag / smoothing).
    if (input.touchSteer) p.steer = steer;
    else p.steer = lerp(p.steer, steer, Math.min(1, dt * 10));
    const dx = dt * (input.touchSteer ? 2.2 : 2) * sp;
    p.x += dx * steer;
    p.x -= dx * sp * seg.curve * CFG.centrifugal;
    // gears
    if (input.gearToggle && G.manualGears) { p.gear = p.gear === 'LO' ? 'HI' : 'LO'; G.emit('gear', { gear: p.gear }); }
    if (!G.manualGears) {
      if (p.gear === 'LO' && sp > CFG.lo.top - 0.04) p.gear = 'HI';
      else if (p.gear === 'HI' && sp < 0.3) p.gear = 'LO';
    }
    const g = p.gear === 'LO' ? CFG.lo : CFG.hi;
    let accel = g.accel * max;
    if (p.gear === 'HI' && sp < CFG.hi.bogBelow) accel = CFG.hi.bogAccel * max;
    const thr = input.throttle || 0;
    if (input.brake) p.speed -= CFG.brake * input.brake * dt;
    else if (thr) p.speed += accel * thr * dt;
    else p.speed -= CFG.coast * dt;
    const topNow = g.top * max;
    if (p.speed > topNow) p.speed = Math.max(topNow, p.speed - CFG.brake * 0.6 * dt);
    p.offroad = Math.abs(p.x) > 1 ? 1 : 0;
    if (p.offroad && p.speed > CFG.offroadLimit) p.speed -= CFG.offroadDecel * dt;
    // skid: cornering beyond grip, or a hard stop at speed
    const demand = Math.abs(sp * seg.curve * CFG.centrifugal);
    let skid = 0;
    if (sp > 0.5 && demand > 0.55 && Math.abs(steer) > 0.3) skid = clamp((demand - 0.55) * 2, 0.2, 1);
    if (input.brake && sp > 0.45) skid = Math.max(skid, 0.7);
    p.skid = lerp(p.skid, skid, Math.min(1, dt * 12));
    if (p.skid > 0.3) { p.speed -= max * 0.05 * p.skid * dt; G.stats.skidTime += dt; }
    p.speed = clamp(p.speed, 0, max);
    if ((driving && G.restartAt == null && G.gameOverAt == null) || G.phase === 'finish') collide(G, seg, dt);
  }
  p.x = clamp(p.x, -3, 3);
  p.raceDist += p.speed * dt;
  if (G.mode === 'attract') G.score = 0;
  else if (driving) G.score += p.speed * dt * 0.01;

  updateCars(G, dt, true);

  // passes
  if (G.mode !== 'attract') {
    for (const c of G.cars) {
      const ahead = c.raceDist > p.raceDist;
      if (c.ahead && !ahead && driving) { const pts = G.mode === 'race' ? 500 : 200; G.passes++; G.score += pts; G.float = { text: 'PASSED +' + pts, until: G.t + 1.1 }; G.emit('pass'); }
      c.ahead = ahead;
    }
  }

  // checkpoints / laps
  if (driving && G.phase === 'drive' && G.restartAt == null && G.gameOverAt == null && G.mode !== 'attract') {
    while (G.nextCp < G.cpList.length && p.raceDist >= G.cpList[G.nextCp]) {
      const d = G.cpList[G.nextCp];
      G.nextCp++;
      const lapBoundary = Math.abs(d / L - Math.round(d / L)) < 1e-6;
      if (G.mode === 'qualify') {
        const split = G.raceTime;
        G.cpTimes.push(split);
        const rec = G.recordSplits && G.recordSplits[G.cpTimes.length - 1];
        const diff = rec != null ? split - rec : null;
        G.lastSplit = { cur: split, rec, diff, i: G.cpTimes.length, n: G.cpTotal };
        G.cpFlash = 0.7;
        const finished = G.nextCp >= G.cpList.length;
        if (finished) {
          const lt = split;
          G.qualTime = lt; G.lapTimes.push(lt);
          G.grid = gridFromTime(lt);
          G.phase = 'over'; G.finishT = G.t;
          G.score += [0, 4000, 2500, 2000, 1400, 1000, 800, 600, 400][G.grid];
          G.emit('qualified', { time: lt, grid: G.grid, splits: G.cpTimes.slice() });
          G.say('GRID SET', `Lap ${fmt(lt)} — grid P${G.grid}` + (diff != null ? `  ${fmtDiff(diff)}` : ''), 3);
          break;
        }
        G.stats.checkpoints++;
        G.emit('checkpoint', G.lastSplit);
        G.say('CHECKPOINT', `${G.lastSplit.i}/${G.cpTotal}` + (diff != null ? `  ${fmtDiff(diff)}` : ''), 1.8);
        continue;
      }
      if (lapBoundary) {
        const lt = G.t - G.lapStart; G.lapStart = G.t; G.lapTimes.push(lt);
        G.stats.laps++;
        if (G.bestLapThis == null || lt < G.bestLapThis) G.bestLapThis = lt;
        if (G.nextCp >= G.cpList.length) {
          G.phase = 'finish'; G.finishT = G.t;
          const pos = position(G);
          G.score += [0, 10000, 7000, 5000, 4000, 3000, 2000, 1500, 1000][pos] + Math.floor(G.timeLeft * 100);
          G.emit('finish', { pos });
          G.say('FINISH!', `P${pos}`, 4);
          break;
        }
        G.timeLeft += CFG.cpExtend; G.stats.checkpoints++;
        G.emit('lap', { lap: G.stats.laps + 1, time: lt });
        G.say(`LAP ${G.stats.laps + 1}`, `Lap ${fmt(lt)}  +${CFG.cpExtend}s`, 2.2);
      } else {
        G.timeLeft += CFG.cpExtend; G.stats.checkpoints++;
        G.cpTimes.push(G.raceTime);
        const rec = G.recordSplits && G.recordSplits[G.cpTimes.length - 1];
        const diff = rec != null ? G.raceTime - rec : null;
        G.lastSplit = { cur: G.raceTime, rec, diff, i: G.nextCp, n: G.cpTotal };
        G.cpFlash = 0.7;
        G.emit('checkpoint', G.lastSplit);
        G.say('CHECKPOINT', `+${CFG.cpExtend}s  ${G.nextCp}/${G.cpTotal}` + (diff != null ? `  ${fmtDiff(diff)}` : ''), 2);
      }
    }
  }

  if (!G.gameOver && ((G.phase === 'finish' && G.t - G.finishT > 3) || (G.phase === 'over' && G.t - G.finishT > 2.6 && G.p.speed < 50))) {
    if (!G.result) G.result = makeResult(G);
  }
}

function makeResult(G) {
  if (G.mode === 'qualify') return { mode: 'qualify', qualTime: G.qualTime, grid: G.grid, dnq: G.dnq, wrecked: G.wrecked, score: Math.floor(G.score), splits: (G.cpTimes || []).slice() };
  const finished = G.phase === 'finish';
  return {
    mode: 'race', finished, pos: position(G), laps: G.stats.laps, lapTimes: G.lapTimes.slice(),
    bestLap: G.bestLapThis, raceTime: G.raceTime, score: Math.floor(G.score), passes: G.passes,
    distance: Math.max(0, G.p.raceDist) / G.L, crashes: G.stats.crashes, grid: G.grid, restarts: G.restarts, lives: G.lives,
  };
}

function crash(G, why) {
  const p = G.p;
  p.crash = 1; p.crashT = CFG.crashTime; p.skid = 0; G.shake = 1; G.flash = 0.55;
  G.stats.crashes++;
  G.emit('crash', { why });
  if (G.phase !== 'drive') return;
  if (G.mode === 'qualify') {
    // v0.2.2: ANY wreck in the time trial puts you at the back of the grid; the trial ends there.
    G.wrecked = true; G.qualTime = null; G.grid = CFG.gridSize;
    G.phase = 'over'; G.finishT = G.t;
    G.emit('qualwreck');
    G.say('WRECKED!', 'Back of the grid', 3);
  } else if (G.mode === 'race') {
    // each race wreck costs one life; at zero the game-over screen is shown (no auto-restart)
    G.lives = Math.max(0, G.lives - 1);
    if (G.lives > 0) {
      G.emit('life', { lives: G.lives });
      G.say('WRECKED!', `${G.lives} ${G.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`, 2);
    } else {
      G.gameOverAt = G.t + CFG.crashTime + CFG.restartDelay;
      G.emit('lifeout');
      G.say('OUT OF LIVES', 'Restart or quit', CFG.crashTime + CFG.restartDelay);
    }
  }
}

function collide(G, seg, dt) {
  const p = G.p;
  const max = CFG.maxSpeed;
  const pw = CFG.carW / ROAD_W;
  if (Math.abs(p.x) > 1.05) {
    for (const s of seg.sprites) {
      const d = SPR[s.kind]; if (!d) continue;
      const sw = d.w / ROAD_W;
      if (Math.abs(p.x - s.offset) < (pw + sw) / 2 * 0.85) {
        if (d.hard) {
          if (p.speed > max * 0.16 && p.invuln <= 0) { crash(G, s.kind); return; }
          // slow tap: stop and nudge back toward the road
          p.speed = 0; p.x += p.x > s.offset ? 0.05 : -0.05; G.shake = Math.max(G.shake, 0.32); G.emit('bump'); G.stats.bumps++;
          return;
        }
        // bushes slow you down. CC-009: never pin a car at rest (0.6 * max/s is stronger than LO accel).
        const softDrag = p.speed <= max * 0.05 ? max * 0.2 : max * 0.6;
        p.speed = Math.max(0, p.speed - softDrag * dt);
        if (p.speed <= max * 0.05) p.x += (p.x > 0 ? -1 : 1) * 0.55 * dt;
      }
    }
  }
  const pz = G.playerZ();
  for (const c of G.cars) {
    const d = dzWrap(c.z, pz, G.L);
    if (Math.abs(d) > CFG.carLen) continue;
    if (Math.abs(p.x - c.offset) >= pw * 0.92) continue;
    if (d >= 0 && p.speed > c.speed) {
      const rel = p.speed - c.speed;
      if (rel > max * 0.3 && p.invuln <= 0) { crash(G, 'car'); c.speed *= 0.9; return; }
      p.speed = c.speed * 0.85; p.x += p.x >= c.offset ? 0.08 : -0.08;
      G.shake = Math.max(G.shake, 0.32); G.emit('bump'); G.stats.bumps++;
    } else if (d < 0 && c.speed > p.speed) {
      c.speed = p.speed * 0.9; c.offset += c.offset >= p.x ? 0.1 : -0.1;
    }
  }
}

function updateCars(G, dt, moving) {
  const max = CFG.maxSpeed;
  const L = G.L;
  const pz = G.playerZ();
  for (const c of G.cars) {
    c.z = wrap(G.lineZ + c.raceDist, L);
    if (!moving) continue;
    if (c.launchDelay > 0) { c.launchDelay -= dt; continue; }
    const seg = findSegment(G.track, c.z);
    let target = c.top * (1 - Math.min(0.32, Math.abs(seg.curve) * CFG.aiCurvePen));
    if (G.phase === 'finish' || G.phase === 'over') target = Math.min(target, max * 0.7);
    const acc = max / 4.5;
    c.speed = c.speed < target ? Math.min(target, c.speed + acc * dt) : Math.max(target, c.speed - acc * 1.5 * dt);
    // avoid the player and other cars just ahead
    let dir = 0;
    const dp = dzWrap(pz, c.z, L);
    if (dp > 0 && dp < SEG_LEN * 14 && Math.abs(G.p.x - c.offset) < 0.55 && c.speed > G.p.speed) dir = G.p.x > c.offset ? -1 : 1;
    for (const o of G.cars) {
      if (o === c) continue;
      const d = dzWrap(o.z, c.z, L);
      if (d > 0 && d < SEG_LEN * 10 && Math.abs(o.offset - c.offset) < 0.5 && c.speed > o.speed) {
        dir = o.offset > c.offset ? -1 : 1;
        if (d < SEG_LEN * 2) c.speed = Math.min(c.speed, o.speed);
      }
    }
    // later levels: rivals defend, drifting into the player's line when the player is closing from behind
    if (!dir && CFG.aiBlock && moving && G.mode === 'race') {
      const behind = dzWrap(c.z, pz, L); // >0: this car is ahead of the player
      if (behind > 0 && behind < SEG_LEN * 18 && G.p.speed > c.speed * 0.92 && Math.abs(G.p.x) < 1 && Math.abs(G.p.x - c.offset) > 0.08) {
        dir = (G.p.x > c.offset ? 1 : -1) * 0.6 * CFG.aiBlock;
      }
    }
    if (dir) c.offset += dir * dt * 0.9;
    else c.offset += (c.laneTarget - c.offset) * Math.min(1, dt * 0.3);
    if (Math.abs(c.offset) > 0.8) { c.offset = Math.sign(c.offset) * 0.8; c.laneTarget = -c.laneTarget * 0.5; }
    c.raceDist += c.speed * dt;
    c.z = wrap(G.lineZ + c.raceDist, L);
  }
}

export function fmt(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.--';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}
