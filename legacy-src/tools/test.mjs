// Headless checks for v0.2.7. Serves release/ on 127.0.0.1 and drives the builds with Playwright.
// node tools/test.mjs  -> JSON report in evidence/v0.2.7/test_report.json, screenshots in evidence/v0.2.7/
import { chromium, webkit, firefox, devices } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
import { execSync } from 'child_process';
const require_git_show = (spec) => execSync(`git show ${spec}`, { encoding: 'utf8' });
import { GAME_TITLE, SAVE_KEY, gameTitleParts } from './title.mjs';
const PORT = Number(process.env.TEST_PORT || 8131); // override when another worker holds 8131
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: 'release', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const EV = process.env.EVIDENCE_DIR || 'evidence/v0.2.7';
fs.mkdirSync(EV, { recursive: true });
const R = {};
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail }); if (!ok) console.log('FAIL:', name, detail ?? ''); };
const base = (b, q = '') => `http://127.0.0.1:${PORT}/${b}/${q}`;
const ev = (page, f, a) => page.evaluate(f, a);
// CC-004: overlay buttons are inert for 800ms and must not be clicked by the harness in that window.
const waitUnlock = (page, timeout = 2500) => page.waitForFunction(() => window.__cc && !__cc.uiLocked(), null, { timeout });


async function open(browserType, build, ctxOpts = {}, query = '') {
  const browser = await browserType.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...ctxOpts });
  const page = await ctx.newPage();
  const errors = [], warnings = [], external = [];
  await page.addInitScript(() => {
    window.__osc = 0;
    for (const C of [window.AudioContext, window.webkitAudioContext]) if (C && C.prototype.createOscillator) { const o = C.prototype.createOscillator; C.prototype.createOscillator = function () { window.__osc++; return o.apply(this, arguments); }; }
  });
  // headless Chromium really enters fullscreen on a touch tap and then refuses viewport changes: no-op it here (section 8e tests the calls)
  await page.addInitScript(() => { Element.prototype.requestFullscreen = function () { return Promise.resolve(); }; });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); else if (m.type() === 'warning') warnings.push(m.text()); });
  page.on('request', (rq) => { const u = rq.url(); if (!u.startsWith(`http://127.0.0.1:${PORT}/`) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  const t0 = Date.now();
  await page.goto(base(build, query));
  await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
  // Default to the normal time-trial path. The F8 test clears this flag itself.
  await ev(page, () => { if (__cc.save && __cc.save.hints) __cc.save.hints.firstRaceDone = true; });
  return { browser, page, errors, warnings, external, loadMs: Date.now() - t0 };
}

// Drive one level through trial -> race -> results with the autopilot. Returns metrics.
async function playLevel(page, i, shot) {
  const out = { level: i + 1 };
  // Keep the normal time-trial path in regression; first-play skip is tested separately.
  await ev(page, () => { if (__cc.save && __cc.save.hints) __cc.save.hints.firstRaceDone = true; });
  await ev(page, (n) => __cc.selectLevel(n), i);
  out.name = await ev(page, () => document.getElementById('lvlName').innerText);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${EV}/L${i + 1}_01_title.png` });
  await page.click('#startBtn');
  await page.waitForFunction(() => __cc.screen === 'play' && __cc.G.phase === 'drive', null, { timeout: 10000 });
  await ev(page, () => { __cc.setAutopilot(true); __cc.dbg.timeScale = 1; });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${EV}/L${i + 1}_02_trial.png` });
  await ev(page, () => { __cc.dbg.timeScale = 8; });
  await page.waitForFunction(() => __cc.screen === 'qual', null, { timeout: 90000 });
  out.trial = await ev(page, () => ({ time: __cc.G.result.qualTime, grid: __cc.G.result.grid, dnq: __cc.G.result.dnq }));
  await waitUnlock(page);
  await waitUnlock(page);
  await page.click('#raceBtn');
  await page.waitForFunction(() => __cc.G.phase === 'drive' && __cc.G.mode === 'race', null, { timeout: 15000 });
  await ev(page, () => { __cc.setAutopilot(true); __cc.dbg.timeScale = 1; });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${EV}/L${i + 1}_03_race.png` });
  await ev(page, () => { __cc.dbg.timeScale = 8; });
  await page.waitForFunction(() => __cc.G.stats.checkpoints >= 1 || __cc.screen === 'results', null, { timeout: 90000 });
  await ev(page, () => { __cc.dbg.timeScale = 1; });
  out.cp1 = await ev(page, () => ({ timeLeft: +__cc.G.timeLeft.toFixed(1), msg: __cc.G.msg && __cc.G.msg.text }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${EV}/L${i + 1}_04_checkpoint.png` });
  // forced crash: teleport just before an off-road hard sprite (hazard / scenery), drive into it
  const crash = await ev(page, () => {
    const G = __cc.G, segs = G.track.segs, N = segs.length;
    const pz = Math.floor(G.playerZ() / 200);
    for (let k = 6; k < 400; k++) {
      const s = segs[(pz + k) % N];
      const h = s.sprites.find((sp) => __cc.hard(sp.kind) && Math.abs(sp.offset) > 1.1 && Math.abs(sp.offset) < 2.6);
      if (h) { G.autopilot = false; G.p.raceDist += (k - 3) * 200; G.p.x = h.offset; G.p.speed = 9000; G.p.invuln = 0; G.p.crash = 0; return { kind: h.kind, offset: +h.offset.toFixed(2), before: G.stats.crashes }; }
    }
    return null;
  });
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => __cc.G.p.crash === 1, null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${EV}/L${i + 1}_05_crash.png` });
  out.crash = { ...crash, crashesNow: await ev(page, () => __cc.G.stats.crashes) };
  out.crash.ok = !!crash && out.crash.crashesNow > crash.before;
  await page.waitForFunction(() => __cc.G.p.crash === 0, null, { timeout: 6000 }).catch(() => {});
  await page.keyboard.up('ArrowUp');
  out.recovered = await ev(page, () => __cc.G.p.crash === 0);
  await ev(page, () => { __cc.setAutopilot(true); __cc.dbg.timeScale = 8; });
  await page.waitForFunction(() => __cc.screen === 'results', null, { timeout: 180000 });
  await ev(page, () => { __cc.dbg.timeScale = 1; });
  out.race = await ev(page, () => { const r = __cc.G.result; return { finished: r.finished, pos: r.pos, raceTime: +r.raceTime.toFixed(1), crashes: r.crashes, score: r.score, passes: r.passes }; });
  out.unlockedAfter = await ev(page, () => __cc.save.unlocked);
  out.nextBtnVisible = await page.isVisible('#nextBtn');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${EV}/L${i + 1}_06_results.png` });
  return out;
}

// 1) Chromium desktop, web build: level 1 by keyboard, Esc, pause, progression via NEXT LEVEL, persistence, v1 save migration
{
  const { browser, page, errors, warnings, external, loadMs } = await open(chromium, 'web');
  const out = { loadMs };
  out.version = await ev(page, () => __cc.version);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${EV}/00_title.png` });
  out.freshSave = await ev(page, () => ({ unlocked: __cc.save.unlocked, v: __cc.save.v }));
  // Esc is a no-op at title / howto / in play (CC-001: P and the II button pause)
  await page.keyboard.press('Escape');
  out.escTitle = await ev(page, () => __cc.screen);
  check('Esc at title keeps title', out.escTitle === 'title');
  await page.click('#howBtn'); await page.waitForTimeout(150);
  await page.screenshot({ path: `${EV}/00_howto.png` });
  out.howtoText = await ev(page, () => document.getElementById('howto').innerText);
  check('how-to does not mention Esc', !/\besc\b/i.test(out.howtoText), out.howtoText.match(/.{0,30}\besc\b.{0,30}/i));
  await page.keyboard.press('Escape');
  out.escHowto = await ev(page, () => __cc.screen);
  check('Esc in how-to does nothing', out.escHowto === 'howto');
  await page.click('#howBack');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => __cc.screen === 'play' && __cc.G.phase === 'drive', null, { timeout: 8000 });
  await page.keyboard.press('Escape');
  out.escPlay = await ev(page, () => __cc.screen);
  check('Esc in play does not pause', out.escPlay === 'play');
  await page.keyboard.press('KeyP');
  out.pauseP = await ev(page, () => __cc.screen);
  check('P pauses', out.pauseP === 'paused');
  await page.screenshot({ path: `${EV}/00_paused.png` });
  await page.keyboard.press('Escape');
  check('Esc while paused does not resume', await ev(page, () => __cc.screen) === 'paused');
  await page.keyboard.press('KeyP');
  check('P resumes', await ev(page, () => __cc.screen) === 'play');
  await page.click('#pauseBtn').catch(() => {});
  out.pauseBtn = await ev(page, () => __cc.screen);
  check('II button pauses', out.pauseBtn === 'paused', out.pauseBtn);
  await page.keyboard.press('KeyP');
  // basic controls
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2000);
  const s1 = await ev(page, () => ({ sp: __cc.G.p.speed, x: __cc.G.p.x }));
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(500);
  const s2 = await ev(page, () => ({ sp: __cc.G.p.speed, x: __cc.G.p.x }));
  await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp');
  out.controlsOk = s1.sp > 3000 && s2.x < s1.x;
  check('accelerate + steer', out.controlsOk);
  // fps
  await ev(page, () => { __cc.setAutopilot(true); __cc.dbg.frames = 0; });
  const f0 = Date.now(); await page.waitForTimeout(4000);
  out.fpsChromiumHeadless1280x720 = +(await ev(page, () => __cc.dbg.frames) / ((Date.now() - f0) / 1000)).toFixed(1);
  // grid thresholds (v0.2.2): on every level, slot k ends exactly at round(par * (1 + step*(k-1)), 3 s); +1 ms drops one slot
  out.gridEdgeAllLevels = await ev(page, () => __cc.levels.map((lv, i) => { __cc.selectLevel(i); const par = __cc.CFG.qualPar, st = __cc.CFG.qualStep; const edges = []; for (let k = 1; k <= 7; k++) { const t = Math.round(par * (1 + st * (k - 1)) * 1000) / 1000; edges.push({ k, t, at: __cc.gridFromTime(t), plus1ms: __cc.gridFromTime(t + 0.001) }); } return { level: i + 1, par, step: st, edges, none: __cc.gridFromTime(null), slow: __cc.gridFromTime(999) }; }));
  check('grid edges exact on all levels and slots', out.gridEdgeAllLevels.every((e) => e.edges.every((x) => x.at === x.k && x.plus1ms === x.k + 1) && e.none === 8 && e.slow === 8), out.gridEdgeAllLevels);
  out.tuning = await ev(page, () => __cc.levels.map((lv, i) => { __cc.selectLevel(i); return { level: i + 1, par: __cc.CFG.qualPar, step: __cc.CFG.qualStep, lives: __cc.CFG.lives }; }));
  const oldPar = [41, 41.5, 49, 52, 57];
  check('qualifying is tighter than v0.2.1 on every level (lower P1 time)', out.tuning.every((t, i) => i >= oldPar.length || t.par < oldPar[i]), out.tuning);
  check('grid step is wider than v0.2.1 (4%) and ramps by level', out.tuning.every((t, i) => t.step > 0.04 && (i === 0 || t.step >= out.tuning[i - 1].step)) && out.tuning[4].step > out.tuning[0].step, out.tuning);
  check('a clean lap 10% slower than P1 time is never P1 (any level)', await ev(page, () => __cc.levels.every((lv, i) => { __cc.selectLevel(i); return __cc.gridFromTime(__cc.CFG.qualPar * 1.1) > 1 && __cc.gridFromTime(__cc.CFG.qualPar + 0.001) > 1; })));
  check('L1 stays approachable: a lap 15% slower than the autopilot (38.67 s) still earns P4 or better', await ev(page, () => { __cc.selectLevel(0); return __cc.gridFromTime(38.67 * 1.15) <= 4; }));
  check('lives by level 5/4/3/3/3/3', JSON.stringify(out.tuning.map((t) => t.lives)) === '[5,4,3,3,3,3]', out.tuning);
  check('build version matches package.json', out.version === JSON.parse(fs.readFileSync('package.json', 'utf8')).version && out.version === '0.2.7', out.version);
  await ev(page, () => __cc.selectLevel(0));
  // fresh save: only level 1 playable
  await page.click('#lvlBtn'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${EV}/00_levels_fresh.png` });
  out.freshLevelCards = await ev(page, () => [...document.querySelectorAll('#levelGrid .card')].map((e) => ({ locked: e.classList.contains('locked') || e.disabled, text: e.innerText.replace(/\n+/g, ' | ') })));
  check('fresh save: 1 unlocked, 5 locked', out.freshLevelCards.length === 6 && out.freshLevelCards.filter((c) => !c.locked).length === 1, out.freshLevelCards);
  await waitUnlock(page);
  await page.click('#lvlBack');
  // play level 1 fully (full UI), expect unlock of level 2
  const l1 = await playLevel(page, 0);
  out.level1 = l1;
  check('L1 race finished', l1.race.finished, l1.race);
  check('L1 finish unlocks L2', l1.unlockedAfter === 2 && l1.nextBtnVisible, { unlocked: l1.unlockedAfter, next: l1.nextBtnVisible });
  out.resultsText = await ev(page, () => document.getElementById('results').innerText);
  check('results shows unlock line', /LEVEL 2 UNLOCKED/i.test(out.resultsText));
  // NEXT LEVEL button -> level 2 title
  await waitUnlock(page);
  await page.click('#nextBtn'); await page.waitForTimeout(400);
  out.afterNext = await ev(page, () => ({ screen: __cc.screen, level: __cc.levelIdx + 1 }));
  check('NEXT LEVEL goes to level 2', out.afterNext.level === 2, out.afterNext);
  await page.screenshot({ path: `${EV}/00_after_next_level.png` });
  // persistence
  const before = await ev(page, () => JSON.stringify(__cc.save));
  await page.reload();
  await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
  const after = await ev(page, () => JSON.stringify(__cc.save));
  out.savePersist = { ok: before === after, unlocked: JSON.parse(after).unlocked, levelsKeys: Object.keys(JSON.parse(after).levels) };
  check('save persists across reload', before === after);
  await page.click('#lvlBtn'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${EV}/00_levels_after_L1.png` });
  out.cardsAfter = await ev(page, () => [...document.querySelectorAll('#levelGrid .card')].map((e) => e.classList.contains('locked') || e.disabled));
  check('after L1: L1+L2 open, rest locked', JSON.stringify(out.cardsAfter) === '[false,false,true,true,true,true]', out.cardsAfter);
  await waitUnlock(page);
  await page.click('#lvlBack');
  await page.click('#credBtn'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${EV}/00_credits_web.png` });
  out.creditsText = await ev(page, () => document.getElementById('credits').innerText);
  out.docTitle = await page.title();
  out.h1 = await ev(page, () => document.querySelector('#title h1').textContent);
  check('credits lists every audio asset', ['MintoDog', 'Pure Raceway', 'Neon sign Circuit', 'domasx2', 'qubodup', 'Kenney', 'Dorian CLAIR', 'BigSoundBank', 'CC0 1.0'].every((k) => out.creditsText.includes(k)), out.creditsText);
  check('credits list third-party art', ['Poly Haven', 'ambientCG', 'Josh Maines'].every((k) => out.creditsText.includes(k)), out.creditsText);
  { // v0.2.7 credits: every third-party audio and art source is credited in-game and in LICENSES.txt
    const lic = fs.readFileSync('release/web/LICENSES.txt', 'utf8');
    const credSrc = fs.readFileSync('src/credits.js', 'utf8');
    const files = fs.readdirSync('assets/audio_src').filter((f) => /\.(wav|ogg|mp3)$/.test(f));
    const authorOf = (f) => (/^kenney_/.test(f) ? 'Kenney' : /^domasx2/.test(f) ? 'domasx2' : /^dorian/.test(f) ? 'Dorian CLAIR' : /^qubodup/.test(f) ? 'qubodup' : /^mintodog/.test(f) ? 'MintoDog' : null);
    const unmapped = files.filter((f) => !authorOf(f));
    const missingInGame = files.filter((f) => authorOf(f) && !out.creditsText.includes(authorOf(f)));
    const missingInLic = files.filter((f) => authorOf(f) && !lic.includes(authorOf(f)));
    const artOk = /Poly Haven|polyhaven/i.test(lic) && /ambientCG/i.test(lic) && /Josh Maines/i.test(lic) && /Neon sign Circuit/i.test(lic);
    out.creditsCheck = { files: files.length, unmapped, missingInGame, missingInLic, artOk };
    check('credits: every audio_src file has its author credited in-game and in LICENSES.txt', unmapped.length === 0 && missingInGame.length === 0 && missingInLic.length === 0, out.creditsCheck);
    check('credits/LICENSES list Poly Haven, ambientCG, Josh Maines and race music, and do not say Maplewind', artOk && !/maplewind/i.test(out.creditsText + lic), out.creditsCheck);
    check('LICENSES.txt notes original code-drawn art plus CC0 third-party art, and every build ships the same file', /original|drawn in code|made in code/i.test(lic) && /CC0/i.test(lic) && ['web', 'crazygames', 'playgama'].every((b) => fs.readFileSync(`release/${b}/LICENSES.txt`, 'utf8') === lic), lic.slice(0, 280));
  }
  check('credits do not require CC BY tyre squeal', !/audible-edge|CC BY 3\.0/.test(out.creditsText), out.creditsText);
  check('credits and title screen use GAME_TITLE', out.creditsText.includes(GAME_TITLE) && out.docTitle === GAME_TITLE && out.h1 === gameTitleParts().line1 + gameTitleParts().line2, { docTitle: out.docTitle, h1: out.h1, gameTitle: GAME_TITLE });

  const levelNames = await ev(page, () => __cc.levels.map((l) => l.name));
  check('level 5 is Cinder Crown', levelNames[4] === 'Cinder Crown', levelNames);
  check('level 6 is Beechfire Hollow', levelNames[5] === 'Beechfire Hollow' && levelNames.length === 6, levelNames);
  check('L6 rename: Maplewind Hollow and FOREST SERVICE are gone from level data and boards', await ev(page, () => {
    const names = __cc.levels.map((l) => l.name + ' ' + l.blurb).join('\n');
    const boards = Object.keys(__cc.SPR).filter((k) => k.startsWith('bb_')).map((k) => (__cc.SPR[k].c.__spec.text + ' ' + __cc.SPR[k].c.__spec.sub));
    return !/maplewind|forest service/i.test(names + '\n' + boards.join('\n')) && boards.some((t) => t.startsWith('RANGER STATION'));
  }));
  check('no leftover in-world Comet Ridge / Cola / Cup names', ['Comet Ridge', 'COMET COLA', 'COMET CUP', 'Basalt Crown'].every((s) => !out.creditsText.includes(s) && !levelNames.includes(s)), { levelNames, credits: out.creditsText });
  out.audio = await ev(page, () => __cc.audio());
  out.oscillatorsCreated = await ev(page, () => window.__osc);
  check('no oscillators created at runtime', out.oscillatorsCreated === 0);
  check('audio decoded (ready)', out.audio && out.audio.loadState === 'ready', out.audio);
  out.errors = errors; out.warnings = warnings; out.external = [...new Set(external)];
  check('web: no page errors', errors.length === 0, errors);
  check('web: no external requests', out.external.length === 0, out.external);
  R.chromium_web = out;
  await browser.close();
}

// 2) v1 (0.1.0) save migration, and the unlock rule via ?unlockall=1
{
  const { browser, page } = await open(chromium, 'web');
  const v1 = { bestLap: 61.25, highScore: 12345, bestPos: 3, bestQual: 44.4, races: 2, settings: { sfx: true, music: false, manualGears: true } };
  // SAVE_KEY is frozen; the literal must stay checkpointcomet_save_v1 even after a title rename.
  if (SAVE_KEY !== 'checkpointcomet_save_v1') throw new Error('SAVE_KEY must remain checkpointcomet_save_v1');
  await page.evaluate((s) => localStorage.setItem('checkpointcomet_save_v1', JSON.stringify(s)), v1);
  await page.reload();
  await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
  const m = await ev(page, () => ({ v: __cc.save.v, unlocked: __cc.save.unlocked, l1: __cc.save.levels[1], music: __cc.save.settings.music, gears: __cc.save.settings.manualGears, unlockedCount: __cc.unlockedCount() }));
  R.v1_migration = m;
  check('v1 save migrates into level 1 stats', m.v === 2 && m.l1 && m.l1.bestLap === 61.25 && m.l1.highScore === 12345 && m.l1.bestPos === 3 && m.music === false && m.gears === true, m);
  check('v1 save with a finished race unlocks L2', m.unlocked === 2, m);
  await page.goto(base('web', '?unlockall=1') );
  await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
  R.unlockall = await ev(page, () => __cc.unlockedCount());
  check('?unlockall=1 opens all 6 levels', R.unlockall === 6);
  await browser.close();
}

// 3) every level (web build, ?unlockall=1): trial -> grid -> race -> checkpoint -> forced crash -> results
{
  const { browser, page, errors, external } = await open(chromium, 'web', {}, '?unlockall=1');
  R.levels = [];
  for (let i = 0; i < 6; i++) {
    const t0 = Date.now();
    const o = await playLevel(page, i);
    o.wallSec = Math.round((Date.now() - t0) / 1000);
    R.levels.push(o);
    check(`L${i + 1}: trial lap completes`, o.trial.time > 20 && !o.trial.dnq, o.trial);
    check(`L${i + 1}: clean autopilot lap is still P1 (P1 time is reachable)`, o.trial.grid === 1, o.trial);
    check(`L${i + 1}: race starts, checkpoint reached`, !!o.cp1.msg || o.cp1.timeLeft > 0, o.cp1);
    check(`L${i + 1}: forced crash registers + recovers`, o.crash.ok && o.recovered, o.crash);
    check(`L${i + 1}: autopilot finishes the race`, o.race.finished, o.race);
  }
  R.levelsErrors = errors; R.levelsExternal = [...new Set(external)];
  check('levels: no page errors', errors.length === 0, errors);
  await browser.close();
}

// 3b) Beechfire Hollow (L6): data, difficulty curve, content safety, unlock progression, finale
{
  const { browser, page, errors } = await open(chromium, 'web', {}, '');
  const d = await ev(page, () => ({
    lv: __cc.levels.map((l) => ({ id: l.id, name: l.name, blurb: l.blurb, stars: l.stars, boards: l.scenery.boards, cfg: l.cfg, pieces: l.layout.length })),
    kinds: __cc.levels.map((l) => { const s = l.scenery; return [...new Set([...s.trees, s.bush, s.rock, ...(s.hazards ? s.hazards.kinds : []), ...(s.rows || []).map((r) => r.kind), ...s.boards, ...(s.lampEvery ? ['lamp'] : [])])]; }),
    have: Object.keys(__cc.SPR || {}),
  }));
  R.l6data = d;
  check('L6: ids run 1..6 and L6 has the top star rating', d.lv.map((l) => l.id).join() === '1,2,3,4,5,6' && d.lv[5].stars === 6, d.lv.map((l) => [l.id, l.stars]));
  check('every scenery kind used by every level (incl. L6 maple/birch/fern/mossrock/logpile) has a sprite', d.kinds.every((ks) => ks.every((k) => d.have.includes(k))), d.kinds.map((ks) => ks.filter((k) => !d.have.includes(k))));
  check('L6 uses its own 6 billboards, none shared with other levels', d.lv[5].boards.length === 6 && d.lv[5].boards.every((b) => !d.lv.slice(0, 5).some((l) => l.boards.includes(b))), d.lv[5].boards);
  const c5 = d.lv[4].cfg, c6 = d.lv[5].cfg;
  check('L6 difficulty: not easier than L5 (par, grid step, AI pace/pen/block, traffic) and 3 lives', c6.qualPar >= c5.qualPar && c6.qualStep >= c5.qualStep && c6.aiBase >= c5.aiBase && c6.aiCurvePen <= c5.aiCurvePen && c6.aiBlock >= c5.aiBlock && c6.trafficCars >= c5.trafficCars && c6.lives === 3 && c6.raceStartTime <= c5.raceStartTime, { c5, c6 });
  check('L6 clock is consistent with L1-L5 (qualifying time limit = 1.4x-1.56x the P1 time, inside the L2-L5 range)', d.lv.slice(1).every((l) => { const r = l.cfg.qualTime / l.cfg.qualPar; return r > 1.4 && r < 1.56; }), d.lv.map((l) => l.cfg.qualTime / (l.cfg.qualPar || 39.8)));
  const geo = await ev(page, () => __cc.levels.map((l, i) => { __cc.selectLevel(i); const s = __cc.G.track.segs; const hard = s.filter((x) => Math.abs(x.curve) >= 6).length; const ys = s.map((x) => x.p2.world.y / 200); return { id: l.id, segs: s.length, hard, relief: Math.round(Math.max(...ys)) }; }));
  R.l6geo = geo;
  check('L6 road: at least as many hard-curve segments as L5, with hills (relief >= 80) and a similar lap length (1800-2200 segs)', geo[5].hard >= geo[4].hard && geo[5].relief >= 80 && geo[5].segs >= 1800 && geo[5].segs <= 2200 && geo.every((g, i) => i === 0 || g.hard >= geo[i - 1].hard), geo);
  const text = JSON.stringify(d.lv.map((l) => [l.name, l.blurb])) + JSON.stringify(await ev(page, () => Object.keys(__cc.SPR || {}).filter((k) => k.startsWith('bb_')).map((k) => __cc.SPR[k].c.__spec.text + ' ' + __cc.SPR[k].c.__spec.sub)));
  check('content safety: no racing marks / real tracks / real brands in level names, blurbs or billboards', !/pole position|outrun|out run|namco|sega|nascar|indianapolis|indy ?500|daytona|monaco|le mans|silverstone|suzuka|nurburg|n[uü]rburg|laguna|talladega|spa-?francor|ferrari|porsche|coca|pepsi|red bull|inspired by/i.test(text), text.slice(0, 400));
  check('"Speedway" never appears alone in level data or boards (always Checkpoint Speedway)', !/(?<!Checkpoint )speedway/i.test(text), text.slice(0, 200));
  await browser.close();
}
{
  // progression without ?unlockall: L5 finish unlocks L6; L6 finish is the finale
  const { browser, page, errors } = await open(chromium, 'web', {}, '');
  const res = { mode: 'race', finished: true, pos: 2, laps: 3, lapTimes: [55, 55, 55], bestLap: 55, raceTime: 165, score: 5000, passes: 3, distance: 3, crashes: 0, grid: 2, restarts: 0, lives: 3 };
  await ev(page, (r) => { __cc.save.unlocked = 5; __cc.selectLevel(4); __cc.onResultForTest(r); }, res);
  await waitUnlock(page);
  const a = await ev(page, () => ({ txt: document.getElementById('results').innerText, unlocked: __cc.save.unlocked, next: !document.getElementById('nextBtn').classList.contains('hidden') }));
  check('L5 finish unlocks L6 by name and offers NEXT LEVEL (no finale yet)', a.unlocked === 6 && /LEVEL 6 UNLOCKED: Beechfire Hollow/.test(a.txt) && !/ALL LEVELS CLEARED/.test(a.txt) && a.next, a);
  await page.click('#nextBtn'); await page.waitForTimeout(400);
  const t6 = await ev(page, () => ({ lv: __cc.levelIdx + 1, name: __cc.levels[__cc.levelIdx].name, gameLevel: __cc.G.level.name, screen: __cc.screen }));
  check('NEXT LEVEL after L5 starts Beechfire Hollow', t6.lv === 6 && t6.name === 'Beechfire Hollow' && t6.gameLevel === 'Beechfire Hollow', t6);
  await ev(page, () => __cc.selectLevel(5)); await page.waitForTimeout(300);
  const pips = await ev(page, () => document.getElementById('lvlName').innerText);
  check('L6 title line shows LEVEL 6, its name and 6 pips (all filled)', /LEVEL 6 · Beechfire Hollow ★{6}$/.test(pips.trim()), pips);
  await page.screenshot({ path: `${EV}/60_L6_title.png` });
  await ev(page, (r) => __cc.onResultForTest(r), res);
  await waitUnlock(page);
  const b = await ev(page, () => ({ txt: document.getElementById('results').innerText, unlocked: __cc.save.unlocked, next: !document.getElementById('nextBtn').classList.contains('hidden') }));
  check('L6 finish shows ALL LEVELS CLEARED, no unlock line, no NEXT LEVEL', /ALL LEVELS CLEARED/.test(b.txt) && !/UNLOCKED/.test(b.txt) && !b.next && b.unlocked === 6, b);
  await page.screenshot({ path: `${EV}/61_L6_allclear.png` });
  await waitUnlock(page);
  // a v0.2.3 save (5 levels unlocked, L5 records) loads untouched and L6 opens only after L5 is cleared
  await ev(page, () => { localStorage.setItem('checkpointcomet_save_v1', JSON.stringify({ v: 2, unlocked: 5, lastLevel: 5, levels: { 5: { bestLap: 54.9, bestQual: 54.9, highScore: 7000, bestPos: 2 } }, races: 4, settings: { sfx: true, music: false, manualGears: false } })); });
  await page.reload(); await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
  const m = await ev(page, () => ({ unlocked: __cc.save.unlocked, count: __cc.unlockedCount(), l5: __cc.save.levels[5], music: __cc.save.settings.music, lvl: __cc.levelIdx + 1 }));
  check('v0.2.3 save with 5 unlocked loads unchanged on the 6-level build (L6 still locked, L5 records kept)', m.unlocked === 5 && m.count === 5 && m.l5.bestLap === 54.9 && m.l5.bestPos === 2 && m.music === false && m.lvl === 5, m);
  await ev(page, () => { localStorage.setItem('checkpointcomet_save_v1', JSON.stringify({ v: 2, unlocked: 6, lastLevel: 6, levels: { 6: { bestLap: 58.8, bestQual: 58.8, highScore: 8000, bestPos: 4 } }, races: 5, settings: { sfx: true, music: true, manualGears: false } })); });
  await page.reload(); await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
  const v025 = await ev(page, () => ({ unlocked: __cc.save.unlocked, count: __cc.unlockedCount(), l6: __cc.save.levels[6], lvl: __cc.levelIdx + 1, name: __cc.levels[__cc.levelIdx].name, cards: [...document.querySelectorAll('#levelGrid .card')].map((e) => e.innerText) }));
  // level grid is only built when the LEVELS screen opens
  await page.click('#lvlBtn'); await page.waitForTimeout(200);
  const cards6 = await ev(page, () => [...document.querySelectorAll('#levelGrid .card')].map((e) => ({ locked: e.classList.contains('locked') || e.disabled, text: e.innerText.replace(/\n+/g, ' | ') })));
  check('v0.2.5 save with 6 unlocked loads unchanged and shows Beechfire Hollow (not Maplewind Hollow) as L6', v025.unlocked === 6 && v025.count === 6 && v025.l6.bestLap === 58.8 && v025.l6.bestPos === 4 && v025.lvl === 6 && v025.name === 'Beechfire Hollow' && cards6.length === 6 && !cards6[5].locked && /Beechfire Hollow/.test(cards6[5].text) && !/Maplewind/.test(cards6.map((c) => c.text).join(' ')), { v025, cards6 });
  await waitUnlock(page); await page.click('#lvlBack');
  check('L6 progression: no page errors', errors.length === 0, errors);
  await browser.close();
}

// 4) Mobile landscape touch (web build)
{
  const dev = devices['iPhone 13 landscape'] || devices['Pixel 7 landscape'];
  const { browser, page, errors, external } = await open(chromium, 'web', { ...dev, viewport: dev.viewport });
  const out = { device: 'Chromium emulating ' + (devices['iPhone 13 landscape'] ? 'iPhone 13 landscape' : 'Pixel 7 landscape') };
  await page.tap('#startBtn');
  await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
  out.touchVisible = await page.isVisible('#touch');
  const vp = page.viewportSize();
  out.buttons = {};
  for (const t of ['left', 'right', 'gas', 'brake']) {
    const bb = await page.locator(`#touch [data-t=${t}]`).boundingBox();
    out.buttons[t] = bb && { x: Math.round(bb.x), y: Math.round(bb.y), w: Math.round(bb.width), h: Math.round(bb.height), inView: bb.x >= 0 && bb.y >= 0 && bb.x + bb.width <= vp.width && bb.y + bb.height <= vp.height };
  }
  await page.waitForFunction(() => __cc.G.phase === 'drive', null, { timeout: 8000 });
  const gas = await page.locator('#touch [data-t=gas]').boundingBox();
  const right = await page.locator('#touch [data-t=right]').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const g0 = { x: gas.x + gas.width / 2, y: gas.y + gas.height / 2, id: 1 };
  const r0 = { x: right.x + right.width / 2, y: right.y + right.height / 2, id: 2 };
  await tp('touchStart', [g0]); await page.waitForTimeout(1800);
  const a = await ev(page, () => ({ sp: __cc.G.p.speed, x: __cc.G.p.x }));
  await tp('touchStart', [g0, r0]); await page.waitForTimeout(600);
  const b = await ev(page, () => ({ sp: __cc.G.p.speed, x: __cc.G.p.x }));
  await page.screenshot({ path: `${EV}/10_mobile_touch.png` });
  await tp('touchEnd', []);
  out.touchOk = a.sp > 2000 && b.x > a.x;
  check('web touch: gas + steer', out.touchOk);
  check('web touch: buttons in view', Object.values(out.buttons).every((x) => x && x.inView), out.buttons);
  // pause button reachable by touch
  out.pauseBtnInView = await page.locator('#pauseBtn').boundingBox().then((bb) => !!bb && bb.x >= 0 && bb.y >= 0 && bb.x + bb.width <= vp.width);
  out.errors = errors; out.external = [...new Set(external)];
  await page.setViewportSize({ width: dev.viewport.height, height: dev.viewport.width });
  await page.waitForTimeout(300);
  out.portraitRotateHint = await page.isVisible('#rotate');
  await page.screenshot({ path: `${EV}/11_mobile_portrait_hint.png` });
  R.chromium_mobile = out;
  await browser.close();
}

// 5) Playgama + CrazyGames builds
for (const build of ['playgama', 'crazygames']) {
  const { browser, page, errors, warnings, external } = await open(chromium, build);
  const out = {};
  out.platform = await ev(page, () => __cc.platform());
  if (build === 'playgama') out.bridge = await ev(page, () => ({ ok: !!window.bridge, platform: window.bridge && bridge.platform && bridge.platform.id, version: window.bridge && bridge.version, deviceType: bridge.device && bridge.device.type }));
  if (build === 'crazygames') out.cg = await ev(page, () => ({ sdk: !!(window.CrazyGames && CrazyGames.SDK), env: window.CrazyGames && CrazyGames.SDK && CrazyGames.SDK.environment }));
  await page.screenshot({ path: `${EV}/20_${build}_title.png` });
  await page.click('#startBtn');
  await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
  await page.keyboard.press('Escape');
  out.escPlay = await ev(page, () => __cc.screen);
  check(`${build}: Esc does not pause`, out.escPlay === 'play');
  await ev(page, () => { __cc.setAutopilot(true); __cc.dbg.timeScale = 8; });
  await page.waitForFunction(() => __cc.screen === 'qual', null, { timeout: 60000 });
  out.trialDone = true;
  await waitUnlock(page);
  await page.click('#raceBtn');
  await page.waitForFunction(() => __cc.G.mode === 'race' && __cc.G.phase === 'drive', null, { timeout: 15000 });
  await ev(page, () => { __cc.setAutopilot(true); __cc.dbg.timeScale = 8; });
  await page.waitForFunction(() => __cc.screen === 'results', null, { timeout: 180000 });
  out.race = await ev(page, () => ({ finished: __cc.G.result.finished, pos: __cc.G.result.pos, unlocked: __cc.save.unlocked }));
  check(`${build}: L1 race finishes, L2 unlocked`, out.race.finished && out.race.unlocked === 2, out.race);
  await page.screenshot({ path: `${EV}/21_${build}_results.png` });
  await waitUnlock(page);
  await page.click('#nextBtn').catch(() => {});
  await page.waitForFunction(() => __cc.levelIdx === 1 || __cc.screen !== 'results', null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  out.nextLevel = await ev(page, () => __cc.levelIdx + 1);
  check(`${build}: NEXT LEVEL -> L2`, out.nextLevel === 2, out.nextLevel);
  await page.click('#credBtn').catch(() => {});
  out.credits = await ev(page, () => document.getElementById('credits').innerText);
  check(`${build}: credits list audio + SDK`, ['MintoDog', 'Dorian CLAIR'].every((k) => out.credits.includes(k)) && (build === 'playgama' ? /Playgama Bridge/.test(out.credits) : /CrazyGames/.test(out.credits)), out.credits);
  await page.screenshot({ path: `${EV}/22_${build}_credits.png` });
  out.audio = await ev(page, () => __cc.audio());
  out.oscillatorsCreated = await ev(page, () => window.__osc);
  check(`${build}: no oscillators`, out.oscillatorsCreated === 0);
  out.errors = errors; out.warnings = warnings.slice(0, 5); out.external = [...new Set(external)];
  check(`${build}: no page errors`, errors.length === 0, errors);
  if (build === 'playgama') check('playgama: no external requests', out.external.length === 0, out.external);
  R[build] = out;
  await browser.close();
}

// 6) Playgama touch gating (CC-002): bridge.device.type decides; web/CG fall back to pointer detection
{
  const res = {};
  const iphone = devices['iPhone 13 landscape'];
  for (const [label, opts] of [['desktop_mouse', {}], ['desktop_with_touchscreen', { hasTouch: true }], ['iphone_landscape', { ...iphone }]]) {
    const { browser, page } = await open(chromium, 'playgama', opts);
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
    res[label] = await ev(page, () => ({ deviceType: bridge.device.type, touchUiVisible: !document.getElementById('touch').classList.contains('hidden') }));
    await browser.close();
  }
  // forced device types on a desktop context (the mock reports desktop; override the getter before game boot)
  for (const type of ['mobile', 'tablet', 'tv']) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    // test-only: append a device.type override to the (unmodified-on-disk) bridge script as the browser receives it
    await page.route('**/playgama/playgama-bridge.js', async (route) => {
      const resp = await route.fetch(); const body = await resp.text();
      await route.fulfill({ response: resp, body: body + `\n;try{(function(){var real=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window.bridge),'device');Object.defineProperty(window.bridge,'device',{configurable:true,get:function(){var d=real&&real.get?real.get.call(window.bridge):null;return {type:'${type}',orig:d&&d.type};}});})();}catch(e){}\n` });
    });
    await page.goto(base('playgama'));
    await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
    await page.evaluate(() => document.getElementById('startBtn').click());
    await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
    res['forced_' + type] = await ev(page, () => ({ deviceType: bridge.device.type, touchUiVisible: !document.getElementById('touch').classList.contains('hidden') }));
    await browser.close();
  }
  R.playgama_touch_gating = res;
  check('playgama: desktop mouse -> no touch UI', res.desktop_mouse.touchUiVisible === false, res.desktop_mouse);
  check('playgama: desktop type + touchscreen -> no touch UI (gated by device.type)', res.desktop_with_touchscreen.deviceType !== 'desktop' || res.desktop_with_touchscreen.touchUiVisible === false, res.desktop_with_touchscreen);
  check('playgama: mobile/tablet device.type -> touch UI', res.forced_mobile.touchUiVisible && res.forced_tablet.touchUiVisible, res);
  check('playgama: tv device.type -> no touch UI', res.forced_tv.touchUiVisible === false, res.forced_tv);
}

// 7) GitHub Pages preview folder (web only): PREVIEW label visible, boots, no SDK
{
  const { browser, page, errors, external } = await open(chromium, 'pages-preview');
  const out = {};
  out.badge = await page.isVisible('#previewBadge');
  out.badgeText = out.badge ? await page.innerText('#previewBadge') : null;
  out.title = await page.title();
  out.platform = await ev(page, () => __cc.platform());
  await page.screenshot({ path: `${EV}/30_pages_preview_title.png` });
  check('pages-preview: PREVIEW label visible on title', out.badge && out.badgeText === 'PREVIEW', out);
  check('pages-preview: document title is GAME_TITLE (PREVIEW)', out.title === GAME_TITLE + ' (PREVIEW)', out.title);
  check('pages-preview: web platform (no SDK)', out.platform === 'web');
  out.hasNojekyll = fs.existsSync('release/pages-preview/.nojekyll');
  await page.click('#startBtn');
  await page.waitForFunction(() => __cc.screen === 'play' && __cc.G.phase === 'drive', null, { timeout: 8000 });
  out.boots = true;
  out.errors = errors; out.external = [...new Set(external)];
  check('pages-preview: no errors / external requests', errors.length === 0 && out.external.length === 0, { errors, external: out.external });
  R.pages_preview = out;
  await browser.close();
}

// 8) v0.2.2 fixes (web build, ?unlockall=1). Frames are driven by hand (__cc.tick) so frame rates are exact and repeatable.
{
  const { browser, page, errors, external } = await open(chromium, 'web', {}, '?unlockall=1');
  const out = {};
  const tick = (ms, n = 1) => ev(page, ([ms, n]) => { for (let i = 0; i < n; i++) __cc.tick(ms); }, [ms, n]);
  // set up a manual-gear qualifying run, parked in the drive phase on a given level
  const setup = async (level, mode = 'qualify', manual = true) => {
    await ev(page, ([level, mode, manual]) => {
      __cc.dbg.manual = false; __cc.save.settings.manualGears = manual; __cc.selectLevel(level);
      if (mode === 'race') { __cc.G.grid = 3; __cc.race(); } else __cc.start();
      __cc.dbg.manual = true; __cc.dbg.timeScale = 1; __cc.setAutopilot(false);
    }, [level, mode, manual]);
    for (let i = 0; i < 400 && (await ev(page, () => __cc.G.phase)) !== 'drive'; i++) await tick(100, 1);
    await ev(page, () => { __cc.G.timeLeft = 9999; __cc.G.cars = []; });
  };
  const key = async (code, repeat = false) => {
    if (repeat) await ev(page, (c) => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, repeat: true })), code);
    else { await page.keyboard.down(code); await page.keyboard.up(code); }
  };
  const toggles = () => ev(page, () => __cc.dbg.gearToggles);

  // 8a) gear toggles: one toggle per Space / Shift press, no drops, no doubles, at any frame rate
  out.gear = {};
  const patterns = { '30Hz': [1000 / 30], '60Hz': [1000 / 60], '144Hz': [1000 / 144], '240Hz': [1000 / 240], 'mixed 240/30/100ms/144/60': [1000 / 240, 1000 / 30, 100, 1000 / 144, 1000 / 60], '4ms (0 steps) then 100ms (6 steps)': [4, 100] };
  for (const [name, dts] of Object.entries(patterns)) {
    await setup(0);
    const t0 = await toggles(), g0 = await ev(page, () => __cc.G.p.gear);
    let taps = 0, f = 0;
    const keys = ['Space', 'ShiftLeft', 'ShiftRight'];
    for (let i = 0; i < 45; i++) {
      const group = i % 4 === 3 ? 2 : 1; // every 4th event is two presses inside one frame window
      for (let j = 0; j < group; j++) { await key(keys[(i + j) % 3]); taps++; }
      // gap to the next press: 50..200 ms of frame time (10-20 presses/s is faster than people tap), in whole frames of this pattern
      let gap = [50, 70, 120, 50, 200][i % 5];
      while (gap > 0) { const d = dts[f++ % dts.length]; await tick(d); gap -= d; }
    }
    await tick(1000 / 60, 40); // drain
    const n = (await toggles()) - t0, g1 = await ev(page, () => __cc.G.p.gear);
    out.gear[name] = { taps, toggles: n, queue: await ev(page, () => __cc.inputQueueDepth()), flipsToOriginal: (g0 === g1) === (taps % 2 === 0) };
    check(`gear: ${taps} Space/Shift presses -> ${taps} toggles @ ${name}`, n === taps && out.gear[name].queue === 0 && out.gear[name].flipsToOriginal, out.gear[name]);
  }
  // key repeat (holding Space/Shift) must not toggle again; one press = one toggle even if the key stays down
  await setup(0);
  { const t0 = await toggles();
    await page.keyboard.down('Space'); await tick(1000 / 144, 3);
    for (let i = 0; i < 6; i++) { await key('Space', true); await tick(1000 / 60); }
    await page.keyboard.up('Space'); await tick(1000 / 60, 5);
    out.gearHold = (await toggles()) - t0;
    check('gear: holding Space (key repeat) = one toggle', out.gearHold === 1, out.gearHold); }
  // queue is dropped while paused (a press made during pause must not toggle on resume)
  { const t0 = await toggles();
    await page.keyboard.press('KeyP'); await tick(1000 / 60, 2);
    check('P pauses (manual frames)', await ev(page, () => __cc.screen) === 'paused');
    await key('Space'); await tick(1000 / 60, 3);
    await ev(page, () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', repeat: true })));
    check('holding P (key repeat) does not resume', await ev(page, () => __cc.screen) === 'paused');
    await page.keyboard.press('KeyP'); await tick(1000 / 60, 10);
    out.gearPause = (await toggles()) - t0;
    check('gear: press while paused is not applied on resume', out.gearPause === 0 && await ev(page, () => __cc.screen) === 'play', out.gearPause); }
  // Auto gears: presses are consumed (no toggle, nothing queued)
  await setup(0, 'qualify', false);
  { const t0 = await toggles(); await key('Space'); await key('ShiftLeft'); await tick(1000 / 60, 10);
    check('gear: Auto mode ignores Space/Shift and leaves nothing queued', (await toggles()) === t0 && await ev(page, () => __cc.inputQueueDepth()) === 0); }
  // held-key taps shorter than a frame still reach the sim (gas tap between two zero-step frames)
  await setup(0);
  { await ev(page, () => { __cc.G.p.speed = 0; });
    await tick(4); // 0 steps
    await page.keyboard.down('ArrowUp'); await page.keyboard.up('ArrowUp'); // down+up before any step
    await tick(4); await tick(4); await tick(1000 / 60, 2);
    const sp = await ev(page, () => __cc.G.p.speed);
    check('gas tap shorter than a frame still accelerates the car', sp > 0, sp); }

  // 8b) billboards: every board's text is inside its lit panel (pixel diff against a text-free copy) at every scale
  out.boards = await ev(page, () => __cc.boardAudit());
  const nBoards = await ev(page, () => new Set(__cc.levels.flatMap((l) => l.scenery.boards)).size);
  check(`billboards: all ${nBoards} boards audited`, out.boards.length === nBoards && nBoards === 35, out.boards.length);
  check('billboards: measured text boxes inside the safe band', out.boards.every((b) => b.boxesOk), out.boards.filter((b) => !b.boxesOk));
  check('billboards: text ink never leaves the lit panel', out.boards.every((b) => b.inside && b.insideSafe), out.boards.filter((b) => !(b.inside && b.insideSafe)).map((b) => ({ k: b.key, ink: b.ink })));
  check('billboards: still inside at scales 0.1x-3.5x', out.boards.every((b) => b.scaleOk), out.boards.filter((b) => !b.scaleOk).map((b) => ({ k: b.key, s: b.scaleFail })));
  check('billboards: shrink or wrap actually used (longest names)', out.boards.find((b) => b.key === 'bb_tours').lines === 2 && out.boards.find((b) => b.key === 'bb_fuel').mainPx < 46);
  check('billboards: every sub line fits at >= 10 px', out.boards.every((b) => b.subPx >= 10));

  // 8c) qualifying: ANY wreck puts the player last; trial ends; no lives are involved
  const forceCrash = () => ev(page, () => {
    const G = __cc.G, segs = G.track.segs, N = segs.length, pz = Math.floor(G.playerZ() / 200);
    for (let k = 6; k < 400; k++) {
      const s = segs[(pz + k) % N];
      const h = s.sprites.find((sp) => __cc.hard(sp.kind) && Math.abs(sp.offset) > 1.1 && Math.abs(sp.offset) < 2.6);
      if (h) { G.autopilot = false; G.p.raceDist += (k - 3) * 200; G.p.x = h.offset; G.p.speed = 9000; G.p.invuln = 0; G.p.crash = 0; return true; }
    }
    return false;
  });
  out.qualWreck = [];
  for (let lvl = 0; lvl < 6; lvl++) {
    await setup(lvl);
    await ev(page, () => { __cc.setAutopilot(true); }); await tick(100, 30); // a few clean seconds, ahead of the field
    check(`L${lvl + 1}: trial is running clean before the wreck`, await ev(page, () => __cc.G.mode === 'qualify' && __cc.G.phase === 'drive' && !__cc.G.wrecked));
    const found = await forceCrash();
    await tick(1000 / 60, 40);
    for (let i = 0; i < 300 && (await ev(page, () => __cc.screen)) !== 'qual'; i++) await tick(100, 1);
    const r = await ev(page, () => ({ res: __cc.G.result, title: document.getElementById('qualTitle').textContent, body: document.getElementById('qualBody').innerText, grid: __cc.G.grid, lives: __cc.G.lives, bestQual: __cc.curStat().bestQual }));
    out.qualWreck.push({ level: lvl + 1, found, ...r });
    check(`L${lvl + 1}: any wreck in qualifying -> last grid slot (P8), no lap time, WRECKED screen`, found && r.res && r.res.wrecked === true && r.res.grid === 8 && r.res.qualTime === null && r.grid === 8 && /WRECKED/.test(r.title) && /back of the grid/.test(r.body), r);
    if (lvl === 0) await page.screenshot({ path: `${EV}/50_qual_wrecked_L1.png` });
    check(`L${lvl + 1}: qualifying wreck takes no lives and saves no best qualifying time`, r.lives === 0 && r.bestQual == null, r);
    if (lvl === 0) { await waitUnlock(page); await page.click('#raceBtn'); await tick(100, 5); check('L1: race after a qualifying wreck starts from P8', await ev(page, () => __cc.G.mode === 'race' && __cc.G.grid === 8)); }
  }
  // clean-but-slow lap: autopilot with a reduced top speed finishes the lap without a wreck and must not be P1
  await setup(0, 'qualify', false); // Auto gears (the autopilot never shifts in Manual mode)
  await ev(page, () => { __cc.CFG.hi.top = 0.8; __cc.CFG.lo.top = 0.45; __cc.setAutopilot(true); });
  for (let i = 0; i < 2000 && (await ev(page, () => __cc.screen)) !== 'qual'; i++) await tick(100, 3);
  out.slowLap = await ev(page, () => ({ res: __cc.G.result, crashes: __cc.G.stats.crashes }));
  check('clean slow lap (reduced top speed) finishes without a wreck and is not P1', out.slowLap.res && out.slowLap.res.qualTime > 39.8 && out.slowLap.crashes === 0 && !out.slowLap.res.wrecked && out.slowLap.res.grid > 1, out.slowLap);
  // a clean autopilot lap on the same level is still P1 (restore the speeds the slow-lap check lowered; CFG.hi / CFG.lo are shared objects)
  await ev(page, () => { __cc.CFG.hi.top = 1.0; __cc.CFG.lo.top = 0.56; __cc.selectLevel(0); });
  await setup(0, 'qualify', false);
  await ev(page, () => { __cc.setAutopilot(true); });
  for (let i = 0; i < 2000 && (await ev(page, () => __cc.screen)) !== 'qual'; i++) await tick(100, 3);
  out.cleanLap = await ev(page, () => __cc.G.result);
  check('clean fast lap (autopilot) is still P1 on L1', out.cleanLap && out.cleanLap.grid === 1 && !out.cleanLap.wrecked, out.cleanLap);

  // 8d) race lives: each wreck costs one life; out of lives opens game-over (no auto-restart)
  out.lives = [];
  for (let lvl = 0; lvl < 6; lvl++) {
    await ev(page, () => { __cc.dbg.manual = false; });
    await setup(lvl, 'race');
    const info = await ev(page, () => ({ lives: __cc.G.lives, cfg: __cc.CFG.lives, grid: __cc.G.grid, level: __cc.levelIdx, score: __cc.G.score }));
    check(`L${lvl + 1}: race starts with ${info.cfg} lives`, info.lives === info.cfg && info.cfg === [5, 4, 3, 3, 3, 3][lvl], info);
    await tick(100, 20);
    const rec = [];
    for (let w = 1; w <= info.cfg; w++) {
      for (let i = 0; i < 200 && (await ev(page, () => __cc.G.p.crash === 1 || __cc.G.p.invuln > 0)); i++) await tick(100, 1);
      const before = await ev(page, () => __cc.G.lives);
      await forceCrash(); await tick(1000 / 60, 6);
      const st = await ev(page, () => ({ lives: __cc.G.lives, crashes: __cc.G.stats.crashes, restarts: __cc.G.restarts, pending: __cc.G.restartAt != null, gameOverAt: __cc.G.gameOverAt != null, msg: __cc.G.msg && __cc.G.msg.text }));
      rec.push({ wreck: w, before, ...st });
      if (w === 2 && lvl === 0) await page.screenshot({ path: `${EV}/51_race_lives_L1.png` });
      if (w < info.cfg) check(`L${lvl + 1}: wreck ${w} costs exactly one life (${before} -> ${st.lives}), race continues`, st.lives === before - 1 && st.restarts === 0 && !st.pending, rec[w - 1]);
    }
    const last = rec[rec.length - 1];
    check(`L${lvl + 1}: wreck ${info.cfg} (last life) arms game-over with OUT OF LIVES (no auto-restart)`, last.lives === 0 && !last.pending && last.msg === 'OUT OF LIVES' && last.gameOverAt, last);
    for (let i = 0; i < 300 && (await ev(page, () => __cc.screen)) !== 'gameover'; i++) await tick(100, 1);
    const over = await ev(page, () => ({ screen: __cc.screen, restarts: __cc.G.restarts, lives: __cc.G.lives, grid: __cc.G.grid, focus: document.activeElement && document.activeElement.id, title: (document.getElementById('gameover') || {}).innerText, ads: (__cc.dbg.ads || []).slice() }));
    check(`L${lvl + 1}: out of lives shows game-over and does not auto-restart`, over.screen === 'gameover' && over.restarts === 0 && over.lives === 0 && over.grid === info.grid, over);
    if (lvl === 0) {
      await page.screenshot({ path: `${EV}/52_race_out_of_lives_L1.png` });
      check('game-over default focus is Restart', over.focus === 'goRestart', over);
      check('game-over lists Restart and Quit shortcuts', /RESTART/i.test(over.title) && /QUIT/i.test(over.title) && /Enter/i.test(over.title), over.title && over.title.slice(0, 400));
      await ev(page, () => { __cc.dbg.ads = []; });
      await waitUnlock(page);
      // wait a bit longer to prove it still does not auto-restart
      await tick(100, 30);
      check('game-over does not auto-restart while waiting', await ev(page, () => __cc.screen === 'gameover' && __cc.G.restarts === 0));
      await ev(page, () => document.getElementById('goRestart').click());
      for (let i = 0; i < 200 && (await ev(page, () => __cc.screen)) !== 'play'; i++) await tick(100, 1);
      const after = await ev(page, () => ({ restarts: __cc.G.restarts, lives: __cc.G.lives, grid: __cc.G.grid, level: __cc.levelIdx, mode: __cc.G.mode, phase: __cc.G.phase, raceDist: __cc.G.p.raceDist, timeLeft: __cc.G.timeLeft, raceStart: __cc.CFG.raceStartTime, crashes: __cc.G.stats.crashes, msg: __cc.G.msg && __cc.G.msg.text, screen: __cc.screen, ads: (__cc.dbg.ads || []).slice() }));
      out.lives.push({ level: lvl + 1, info, rec, over, after });
      check('L1: Restart from game-over resets lives, same grid, countdown, and may request an ad', after.restarts === 1 && after.lives === info.cfg && after.grid === info.grid && after.level === 0 && after.mode === 'race' && after.phase === 'countdown' && after.raceDist < 0 && after.timeLeft === after.raceStart && after.crashes === 0 && after.msg === 'RACE RESTART' && after.screen === 'play' && after.ads.includes('game_over'), after);
      await page.screenshot({ path: `${EV}/53_race_restarted_L1.png` });
      await tick(100, 60);
      await page.screenshot({ path: `${EV}/54_race_after_restart_L1.png` });
    } else {
      out.lives.push({ level: lvl + 1, info, rec, over });
    }
  }
  // game-over Quit and keyboard shortcuts (fresh L1 race)
  {
    await ev(page, () => { __cc.dbg.manual = false; __cc.dbg.ads = []; });
    await setup(0, 'race');
    const lives = await ev(page, () => __cc.CFG.lives);
    for (let w = 0; w < lives; w++) {
      for (let i = 0; i < 200 && (await ev(page, () => __cc.G.p.crash === 1 || __cc.G.p.invuln > 0)); i++) await tick(100, 1);
      await forceCrash(); await tick(1000 / 60, 6);
    }
    for (let i = 0; i < 300 && (await ev(page, () => __cc.screen)) !== 'gameover'; i++) await tick(100, 1);
    await waitUnlock(page);
    await ev(page, () => { __cc.dbg.ads = []; });
    await ev(page, () => document.getElementById('goQuit').click());
    for (let i = 0; i < 100 && (await ev(page, () => __cc.screen)) !== 'title'; i++) await tick(100, 1);
    const q = await ev(page, () => ({ screen: __cc.screen, ads: (__cc.dbg.ads || []).slice() }));
    check('game-over Quit returns to the title and does not request an ad', q.screen === 'title' && q.ads.length === 0, q);
    // keyboard R restarts
    await setup(0, 'race');
    const lives2 = await ev(page, () => __cc.CFG.lives);
    for (let w = 0; w < lives2; w++) {
      for (let i = 0; i < 200 && (await ev(page, () => __cc.G.p.crash === 1 || __cc.G.p.invuln > 0)); i++) await tick(100, 1);
      await forceCrash(); await tick(1000 / 60, 6);
    }
    for (let i = 0; i < 300 && (await ev(page, () => __cc.screen)) !== 'gameover'; i++) await tick(100, 1);
    await waitUnlock(page);
    await ev(page, () => { __cc.dbg.ads = []; });
    await ev(page, () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r', bubbles: true })));
    for (let i = 0; i < 200 && (await ev(page, () => __cc.screen)) !== 'play'; i++) await tick(100, 1);
    const kr = await ev(page, () => ({ screen: __cc.screen, mode: __cc.G.mode, restarts: __cc.G.restarts, lives: __cc.G.lives, ads: (__cc.dbg.ads || []).slice() }));
    check('game-over KeyR restarts the same race and may request an ad', kr.screen === 'play' && kr.mode === 'race' && kr.restarts === 1 && kr.lives === 5 && kr.ads.includes('game_over'), kr);
  }

  // a restarted race can still be finished; a wreck after the finish line is crossed does not cost a life or restart
  await ev(page, () => { __cc.dbg.manual = false; });
  await setup(0, 'race', false);
  await ev(page, () => { __cc.G.timeLeft = 9999; __cc.setAutopilot(true); });
  for (let i = 0; i < 3000 && (await ev(page, () => __cc.screen)) !== 'results'; i++) await tick(100, 3);
  out.raceNoCrash = await ev(page, () => ({ finished: __cc.G.result.finished, restarts: __cc.G.result.restarts, lives: __cc.G.lives }));
  check('race: clean autopilot finish keeps all lives and never restarts', out.raceNoCrash.finished && out.raceNoCrash.restarts === 0 && out.raceNoCrash.lives === 5, out.raceNoCrash);

  // CC-009: a car at rest inside a soft roadside sprite must be able to move again; R resets onto the track
  {
    const findSoft = () => ev(page, () => {
      const G = __cc.G, segs = G.track.segs, N = segs.length, ROAD_W = 2000;
      const pz = Math.floor(G.playerZ() / 200);
      const reach = (kind, x, off) => {
        const d = __cc.SPR[kind]; if (!d) return false;
        const pw = __cc.CFG.carW / ROAD_W, sw = d.w / ROAD_W;
        return Math.abs(x - off) < (pw + sw) / 2 * 0.85;
      };
      const hardNear = (i, off) => {
        for (let d = -2; d <= 6; d++) {
          const spr = segs[(i + d + N) % N].sprites;
          if (spr.some((sp) => __cc.hard(sp.kind) && reach(sp.kind, off, sp.offset))) return true;
        }
        return false;
      };
      for (let k = 8; k < N - 10; k++) {
        const i = (pz + k) % N;
        const spr = segs[i].sprites;
        const h = spr.find((sp) => !__cc.hard(sp.kind) && Math.abs(sp.offset) > 1.15 && Math.abs(sp.offset) < 2.2);
        if (!h) continue;
        if (!hardNear(i, h.offset)) return { i, kind: h.kind, off: h.offset };
      }
      // Plant an isolated fern so the soft-lock check is not poisoned by a nearby tree.
      const i = (pz + 20) % N;
      for (let d = -2; d <= 6; d++) {
        const s = segs[(i + d + N) % N];
        s.sprites = s.sprites.filter((sp) => __cc.hard(sp.kind) ? Math.abs(sp.offset) > 2.4 : true);
      }
      segs[i].sprites.push({ kind: 'fern', offset: 1.6 });
      return { i, kind: 'fern', off: 1.6, planted: true };
    });
    await ev(page, () => { __cc.dbg.manual = false; __cc.save.settings.manualGears = false; __cc.selectLevel(5); });
    await ev(page, () => { __cc.CFG.qualTime = 999; __cc.start(); });
    await page.waitForFunction(() => __cc.G && __cc.G.phase === 'drive', null, { timeout: 8000 });
    await ev(page, () => { __cc.dbg.manual = true; });
    const soft = await findSoft();
    check('CC-009: L6 has a soft roadside sprite to stand in', !!(soft && soft.kind), soft);
    await ev(page, (s) => {
      const G = __cc.G, segs = G.track.segs, N = segs.length, z0 = G.playerZ(), targetZ = s.i * 200;
      let d = targetZ - z0; const L = G.L; d = ((d % L) + L) % L; if (d > L / 2) d -= L;
      // Clear hard scenery well ahead so a short acceleration does not become a tree crash.
      for (let k = -2; k <= 80; k++) {
        const seg = segs[(s.i + k + N) % N];
        seg.sprites = seg.sprites.filter((sp) => !__cc.hard(sp.kind));
      }
      G.p.raceDist += d; G.p.x = s.off; G.p.speed = 0; G.p.invuln = 0; G.p.crash = 0; G.autopilot = false; G.cars = [];
    }, soft);
    const parked = await ev(page, () => ({ x: +__cc.G.p.x.toFixed(3), speed: __cc.G.p.speed, kindHit: true }));
    check('CC-009: car is at rest off-road inside the soft sprite', parked.speed === 0 && Math.abs(parked.x) > 1.1, parked);
    await page.keyboard.up('ArrowUp').catch(() => {});
    await page.keyboard.down('ArrowUp');
    // ~2 s is enough to prove net acceleration; a 6 s run would leave the cleared stretch.
    for (let i = 0; i < 60; i++) await ev(page, () => { for (let k = 0; k < 2; k++) __cc.tick(1000 / 60); });
    const moved = await ev(page, () => ({ speed: __cc.G.p.speed, x: +__cc.G.p.x.toFixed(3), crash: __cc.G.p.crash }));
    await page.keyboard.up('ArrowUp');
    check('CC-009: holding gas inside a soft sprite at rest produces speed (no soft-lock)', moved.speed > 200 && !moved.crash, moved);
    // high-speed bush still slows (park just before a fern at speed and overlap one step)
    await ev(page, () => { __cc.dbg.manual = false; __cc.selectLevel(0); __cc.CFG.qualTime = 999; __cc.start(); });
    await page.waitForFunction(() => __cc.G && __cc.G.phase === 'drive', null, { timeout: 8000 });
    await ev(page, () => { __cc.dbg.manual = true; });
    const bush = await findSoft();
    const slowed = bush && await ev(page, (s) => {
      const G = __cc.G, max = __cc.CFG.maxSpeed, z0 = G.playerZ(), targetZ = s.i * 200;
      let d = targetZ - z0; const L = G.L; d = ((d % L) + L) % L; if (d > L / 2) d -= L;
      G.p.raceDist += d; G.p.x = s.off; G.p.speed = max * 0.8; G.p.invuln = 0; G.p.crash = 0; G.autopilot = false;
      const before = G.p.speed;
      for (let i = 0; i < 12; i++) __cc.tick(1000 / 60);
      return { before, after: G.p.speed, kind: s.kind };
    }, bush);
    check('CC-009: a soft sprite still slows a car that hits it at speed', !!(slowed && slowed.after < slowed.before * 0.98), slowed);
    // R: snap onto the track, cooldown 2 s, howto lists it
    await ev(page, () => { __cc.dbg.manual = false; __cc.selectLevel(5); __cc.CFG.qualTime = 999; __cc.start(); });
    await page.waitForFunction(() => __cc.G && __cc.G.phase === 'drive', null, { timeout: 8000 });
    await ev(page, () => { __cc.dbg.manual = true; const G = __cc.G; G.p.x = 1.45; G.p.speed = 0; G.p.crash = 0; G.autopilot = false; G.resetAt = 0; });
    const beforeR = await ev(page, () => ({ x: __cc.G.p.x, dist: __cc.G.p.raceDist, lives: __cc.G.lives, t: __cc.G.t }));
    await page.keyboard.press('KeyR');
    await ev(page, () => __cc.tick(1000 / 60));
    const afterR = await ev(page, () => ({ x: +__cc.G.p.x.toFixed(3), dist: __cc.G.p.raceDist, lives: __cc.G.lives, msg: __cc.G.msg && __cc.G.msg.text, resetAt: __cc.G.resetAt }));
    check('R snaps the car onto the track at the same distance, BACK ON TRACK, lives unchanged', Math.abs(afterR.x) < 0.05 && Math.abs(afterR.dist - beforeR.dist) < 200 && afterR.lives === beforeR.lives && afterR.msg === 'BACK ON TRACK', { beforeR, afterR });
    await ev(page, () => { __cc.G.p.x = 1.4; });
    await page.keyboard.press('KeyR');
    for (let i = 0; i < 8; i++) await ev(page, () => __cc.tick(1000 / 60));
    const blocked = await ev(page, () => +__cc.G.p.x.toFixed(3));
    check('R is ignored during the 2 s cooldown', Math.abs(blocked) > 1, blocked);
    await ev(page, () => { __cc.G.resetAt = __cc.G.t; __cc.G.p.x = 1.4; });
    await page.keyboard.press('KeyR');
    for (let i = 0; i < 8; i++) await ev(page, () => __cc.tick(1000 / 60));
    const again = await ev(page, () => +__cc.G.p.x.toFixed(3));
    check('R works again after the cooldown', Math.abs(again) < 0.05, again);
    const how = await ev(page, () => { document.getElementById('howBtn').click(); return document.getElementById('howto').innerText; });
    check('How to play lists R as reset onto the track', /R reset onto the track/i.test(how), how.slice(0, 400));
    await ev(page, () => document.getElementById('howBack').click());
  }
  out.errors = errors; out.external = [...new Set(external)];
  check('v0.2.2 section: no page errors / external requests', errors.length === 0 && out.external.length === 0, { errors, external: out.external });
  R.v022 = out;
  await browser.close();
}

// 8e) Fullscreen + landscape lock (web build only). Stubs count the calls; real fullscreen is not entered in headless.
{
  const stub = () => {
    window.__fs = { req: [], lock: [] };
    Element.prototype.requestFullscreen = function (o) { window.__fs.req.push(JSON.stringify(o || null)); return Promise.resolve(); };
    try { Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => true }); } catch (e) { /* ignore */ }
    try { screen.orientation.lock = (m) => { window.__fs.lock.push(m); return Promise.resolve(); }; } catch (e) { /* ignore */ }
  };
  const stubMissing = () => {
    window.__fs = { req: [], lock: [] };
    delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen;
    try { Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => undefined }); } catch (e) { /* ignore */ }
    try { screen.orientation.lock = undefined; } catch (e) { /* ignore */ }
  };
  const mobile = devices['Pixel 7 landscape'] || devices['iPhone 13 landscape'];
  const fsOpen = async (build, init, ctxOpts) => {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...ctxOpts });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(init);
    return { browser, page, ctx, errors };
  };
  const state = (page) => ev(page, () => ({ req: window.__fs.req.slice(), lock: window.__fs.lock.slice(), btnHidden: [...document.querySelectorAll('.fsToggle')].map((b) => b.classList.contains('hidden')) }));
  const R8 = {};
  // touch phone, web build: first tap -> exactly one fullscreen request (navigationUI hide) + one landscape lock; later taps add none
  {
    const { browser, page, errors } = await fsOpen('web', stub, mobile);
    await page.goto(base('web')); await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
    const s0 = await state(page);
    check('fullscreen: nothing requested before any gesture', s0.req.length === 0 && s0.lock.length === 0, s0);
    check('fullscreen: toggle button visible on web (API available)', s0.btnHidden[0] === false, s0);
    await page.tap('#howBtn'); await page.waitForTimeout(150);
    const s1 = await state(page);
    await page.tap('#howBack'); await page.tap('#startBtn'); await page.waitForTimeout(250);
    await page.tap('#pauseBtn').catch(() => {}); await page.waitForTimeout(150);
    const s2 = await state(page);
    R8.firstTap = { s1, s2 };
    check('fullscreen: first tap requests fullscreen once with navigationUI hide, then locks landscape once', s1.req.length === 1 && s1.req[0] === '{"navigationUI":"hide"}' && s1.lock.length === 1 && s1.lock[0] === 'landscape', s1);
    check('fullscreen: later taps (Play, pause) do not request again', s2.req.length === 1 && s2.lock.length === 1, s2);
    // toggle button works as a manual fallback (works after the auto attempt)
    await ev(page, () => { __cc.dbg.manual = false; });
    await page.keyboard.press('KeyP').catch(() => {}); await page.waitForTimeout(150);
    const before = (await state(page)).req.length;
    await page.evaluate(() => document.getElementById('fsBtn2').click()); await page.waitForTimeout(150);
    const s3 = await state(page);
    check('fullscreen: toggle button requests fullscreen on demand', s3.req.length === before + 1 && s3.lock.length === 2, s3);
    check('fullscreen: no page errors (touch)', errors.length === 0, errors);
    await browser.close();
  }
  // desktop mouse: no automatic fullscreen
  {
    const { browser, page, errors } = await fsOpen('web', stub, {});
    await page.goto(base('web')); await page.waitForFunction(() => window.__cc && __cc.screen === 'title');
    await page.click('#startBtn'); await page.waitForTimeout(200);
    const s = await state(page);
    check('fullscreen: desktop mouse click does not auto-enter fullscreen (button only)', s.req.length === 0 && s.lock.length === 0 && s.btnHidden[0] === false, s);
    await browser.close();
  }
  // inside an iframe: skipped, and the toggle is hidden
  {
    const { browser, page, errors } = await fsOpen('web', stub, mobile);
    await page.route(`http://127.0.0.1:${PORT}/__host.html`, (r) => r.fulfill({ contentType: 'text/html', body: `<iframe id="f" src="/web/" style="width:1000px;height:500px;border:0" allow="fullscreen"></iframe>` }));
    await page.goto(`http://127.0.0.1:${PORT}/__host.html`);
    const fr = await (await page.waitForSelector('#f')).contentFrame();
    await fr.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
    await fr.tap('#startBtn'); await page.waitForTimeout(300);
    const s = await fr.evaluate(() => ({ req: window.__fs.req.length, lock: window.__fs.lock.length, btnHidden: [...document.querySelectorAll('.fsToggle')].map((b) => b.classList.contains('hidden')), framed: window.self !== window.top }));
    check('fullscreen: skipped inside an iframe (no request, no lock, toggle hidden)', s.framed && s.req === 0 && s.lock === 0 && s.btnHidden.every(Boolean), s);
    check('fullscreen: iframe case has no page errors', errors.length === 0, errors);
    await browser.close();
  }
  // portal builds at top level: no auto fullscreen / lock, toggle hidden
  for (const build of ['crazygames', 'playgama']) {
    const { browser, page, errors } = await fsOpen(build, stub, mobile);
    await page.goto(base(build)); await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
    await page.tap('#startBtn'); await page.waitForTimeout(300);
    const s = await state(page);
    check(`fullscreen: ${build} build skips auto fullscreen and orientation lock`, s.req.length === 0 && s.lock.length === 0 && s.btnHidden.every(Boolean), s);
    check(`fullscreen: ${build} no page errors`, errors.length === 0, errors);
    await browser.close();
  }
  // API missing (iPhone-like): no throw, game still starts, toggle hidden
  {
    const { browser, page, errors } = await fsOpen('web', stubMissing, mobile);
    await page.goto(base('web')); await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
    await page.tap('#startBtn'); await page.waitForTimeout(400);
    const s = await state(page);
    check('fullscreen: missing API -> no error, game starts, toggle hidden', errors.length === 0 && await ev(page, () => __cc.screen) === 'play' && s.btnHidden.every(Boolean), { errors, s });
    await browser.close();
  }
  // static checks on the shipped files
  {
    const webHtml = fs.readFileSync('release/web/index.html', 'utf8');
    const man = JSON.parse(fs.readFileSync('release/web/manifest.webmanifest', 'utf8'));
    const iconOk = (icons) => Array.isArray(icons) && icons.some((i) => i.sizes === '192x192') && icons.some((i) => i.sizes === '512x512');
    check('manifest: display fullscreen, orientation landscape, named GAME_TITLE, 192 and 512 icons', man.display === 'fullscreen' && man.orientation === 'landscape' && man.name === GAME_TITLE && iconOk(man.icons) && fs.existsSync('release/web/icon-192.png') && fs.existsSync('release/web/icon-512.png'), man.icons);
    check('web index links apple-touch-icon', /rel="apple-touch-icon" href="icon-192.png"/.test(webHtml));
    const webCss = webHtml;
    check('CC-006: bottom pads use safe-area-inset-bottom (via --safe-bottom)', /--safe-bottom:\s*env\(safe-area-inset-bottom/.test(webCss) && /bottom:\s*calc\(var\(--safe-bottom\) \+ 16px\)/.test(webCss) && /#gearBtn[^}]*safe-bottom/.test(webCss));
    check('web index links the manifest + viewport-fit=cover, no zoom lock', /<link rel="manifest" href="manifest\.webmanifest">/.test(webHtml) && /name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/.test(webHtml));
    check('web index uses 100dvh and safe-area insets', /100dvh/.test(webHtml) && /safe-area-inset-left/.test(webHtml));
    check('portal builds do not ship the manifest', ['crazygames', 'playgama'].every((b) => !/manifest/i.test(fs.readFileSync(`release/${b}/index.html`, 'utf8')) && !fs.existsSync(`release/${b}/manifest.webmanifest`)));
    const ver = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
    const prev = fs.readFileSync(`release/checkpoint-speedway-preview-v${ver}.html`, 'utf8');
    const m = prev.match(/<link rel="manifest" href="data:application\/manifest\+json,([^"]+)">/);
    const pm = m && JSON.parse(decodeURIComponent(m[1]));
    check('single-file preview inlines the manifest (data: URL, fullscreen + landscape + icons)', pm && pm.display === 'fullscreen' && pm.orientation === 'landscape' && iconOk(pm.icons) && pm.icons.every((i) => String(i.src).startsWith('data:image/png')), pm && pm.icons && pm.icons.map((i) => i.sizes));
    const fav = (prev.match(/<link rel="icon" href="([^"]+)"/) || [])[1];
    const apple = (prev.match(/<link rel="apple-touch-icon" href="([^"]+)"/) || [])[1];
    const dataUri = (u) => typeof u === 'string' && u.startsWith('data:image/png;base64,') && u.length > 100;
    check('CC-007: single-file preview inlines favicon and apple-touch-icon as data URIs (no icon-*.png file href)', dataUri(fav) && dataUri(apple) && !/\bhref="icon-\d+\.png"/.test(prev), { favPrefix: fav && fav.slice(0, 32), applePrefix: apple && apple.slice(0, 32), favLen: fav && fav.length, appleLen: apple && apple.length });
    check('web and pages-preview still link packaged icon-192.png (files present)', /rel="icon" href="icon-192.png"/.test(webHtml) && /rel="apple-touch-icon" href="icon-192.png"/.test(webHtml) && fs.existsSync('release/web/icon-192.png') && fs.existsSync('release/pages-preview/icon-192.png') && /rel="icon" href="icon-192.png"/.test(fs.readFileSync('release/pages-preview/index.html', 'utf8')));
    check('portal builds ship neither icon files nor icon links', ['crazygames', 'playgama'].every((b) => !fs.existsSync(`release/${b}/icon-192.png`) && !fs.existsSync(`release/${b}/icon-512.png`) && !/icon-192|apple-touch-icon|rel="icon"/.test(fs.readFileSync(`release/${b}/index.html`, 'utf8'))));
  }
  R.fullscreen = R8;
}


// 8f) CC-004 tap-through guard + layout on landscape phones; CC-005 gear during wreck; CC-006 safe-area bottom
{
  const VPS = [
    { w: 851, h: 393, name: '851x393' },
    { w: 740, h: 360, name: '740x360' },
    { w: 915, h: 412, name: '915x412' },
  ];
  const raceResult = { mode: 'race', finished: true, pos: 1, laps: 3, lapTimes: [40, 40, 40], bestLap: 40, raceTime: 120, score: 9000, passes: 3, distance: 3, crashes: 0, grid: 1, restarts: 0, lives: 5 };
  const openPhone = async (vp) => {
    const ctxOpts = { viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: true };
    const { browser, page, errors } = await open(chromium, 'web', ctxOpts, '?unlockall=1');
    return { browser, page, errors };
  };
  const showResults = (page) => ev(page, (r) => { __cc.save.unlocked = 5; __cc.onResultForTest(r); }, raceResult);
  const padBand = (w, h) => {
    const band = 16 + Math.min(0.34 * h, 160);
    return { y: h - band, h: band };
  };
  const btnBoxes = (page) => ev(page, () => [...document.querySelectorAll('#results button, #qual button')].filter((b) => !b.classList.contains('hidden') && b.offsetParent).map((b) => {
    const r = b.getBoundingClientRect();
    return { id: b.id, x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom, right: r.right, text: b.textContent.trim() };
  }));
  const overlapsBand = (boxes, band) => boxes.filter((b) => b.bottom > band.y + 0.5);

  const pointerDown = (page, x, y, id = 42) => ev(page, ({ x, y, id }) => {
    const el = document.elementFromPoint(x, y) || document.body;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, buttons: 1 }));
  }, { x, y, id });
  const pointerUp = (page, x, y, id = 42) => ev(page, ({ x, y, id }) => {
    const el = document.elementFromPoint(x, y) || document.body;
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons: 0 }));
  }, { x, y, id });

  R.cc004 = {};

  for (const vp of VPS) {
    const { browser, page, errors } = await openPhone(vp);
    const out = { vp: vp.name };
    // get into play so touch pads exist, then hold GAS and trip the results screen
    await ev(page, () => { if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); } });
    // force touchMode via a touch tap on START
    await page.tap('#startBtn');
    await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 10000 });
    out.touchVisible = await page.isVisible('#touch');
    const gas = await page.locator('#touch [data-t=gas]').boundingBox();
    const brake = await page.locator('#touch [data-t=brake]').boundingBox();
    const left = await page.locator('#touch [data-t=left]').boundingBox();
    const right = await page.locator('#touch [data-t=right]').boundingBox();
    out.pads = { gas, brake, left, right };
    check(`CC-004 ${vp.name}: touch pads visible in play`, !!(gas && brake && left && right && out.touchVisible), out.pads);

    // (b) layout: results buttons stay clear of the pad band
    await showResults(page);
    await page.waitForFunction(() => __cc.screen === 'results', null, { timeout: 8000 });
    const band = padBand(vp.w, vp.h);
    out.band = band;
    out.btns = await btnBoxes(page);
    out.overlap = overlapsBand(out.btns, band);
    check(`CC-004 ${vp.name}: results buttons sit above the pad band`, out.btns.length >= 3 && out.overlap.length === 0, { band, overlap: out.overlap, btns: out.btns });

    // relayout check also for the qualifying overlay
    await ev(page, () => __cc.onResultForTest({ mode: 'qualify', qualTime: 40, grid: 1, dnq: false, wrecked: false, score: 100 }));
    await page.waitForFunction(() => __cc.screen === 'qual', null, { timeout: 8000 });
    out.qualBtns = await btnBoxes(page);
    out.qualOverlap = overlapsBand(out.qualBtns, band);
    check(`CC-004 ${vp.name}: qual RACE button sits above the pad band`, out.qualBtns.length >= 1 && out.qualOverlap.length === 0, { overlap: out.qualOverlap, btns: out.qualBtns });

    // back to a race-results screen for the tap-through cases
    await ev(page, () => { __cc.selectLevel(0); });
    await page.tap('#startBtn').catch(() => {});
    // startBtn may be hidden; go through play again
    const scr = await ev(page, () => __cc.screen);
    if (scr !== 'play') {
      await ev(page, () => { __cc.start(); });
      await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 }).catch(() => {});
    }
    await page.waitForTimeout(200);
    const gas2 = await page.locator('#touch [data-t=gas]').boundingBox();
    const gx = gas2 ? gas2.x + gas2.width / 2 : vp.w - 80;
    const gy = gas2 ? gas2.y + gas2.height / 2 : vp.h - 80;

    // (a) held GAS: pointer down in play, results appear, release immediately — must stay on results
    await pointerDown(page, gx, gy);
    await page.waitForTimeout(50);
    await showResults(page);
    await page.waitForFunction(() => __cc.screen === 'results', null, { timeout: 8000 });
    const lockedNow = await ev(page, () => __cc.uiLocked());
    await pointerUp(page, gx, gy);
    await page.waitForTimeout(100);
    out.heldImmediate = await ev(page, () => __cc.screen);
    check(`CC-004 ${vp.name}: held GAS release when results appear does not click a button`, out.heldImmediate === 'results' && lockedNow === true, { screen: out.heldImmediate, lockedNow });

    // held GAS released well after the time lock (900ms): still ignored because the pointer started before the screen
    await ev(page, () => { __cc.selectLevel(0); __cc.start(); });
    await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
    const gas3 = await page.locator('#touch [data-t=gas]').boundingBox();
    const gx3 = gas3 ? gas3.x + gas3.width / 2 : gx;
    const gy3 = gas3 ? gas3.y + gas3.height / 2 : gy;
    await pointerDown(page, gx3, gy3);
    await showResults(page);
    await page.waitForFunction(() => __cc.screen === 'results');
    await page.waitForFunction(() => __cc.uiLocked() === false, null, { timeout: 2500 });
    const lockExpired = await ev(page, () => __cc.uiLocked());
    await pointerUp(page, gx3, gy3);
    await page.waitForTimeout(100);
    out.heldLate = await ev(page, () => __cc.screen);
    check(`CC-004 ${vp.name}: held GAS release after the time lock still does not click (started before)`, out.heldLate === 'results' && lockExpired === false, { screen: out.heldLate, lockExpired });

    // fresh taps at 0, 100, 200, 400, 800 ms at pad positions AND on each visible button — none may activate
    const tapPts = [];
    if (gas) tapPts.push([gas.x + gas.width / 2, gas.y + gas.height / 2, 'gas']);
    if (brake) tapPts.push([brake.x + brake.width / 2, brake.y + brake.height / 2, 'brake']);
    if (left) tapPts.push([left.x + left.width / 2, left.y + left.height / 2, 'left']);
    if (right) tapPts.push([right.x + right.width / 2, right.y + right.height / 2, 'right']);
    const fresh = [];
    const sampleTargets = async () => {
      const boxes = await btnBoxes(page);
      const pts = tapPts.slice();
      for (const b of boxes) pts.push([b.x + b.w / 2, b.y + b.h / 2, b.id]);
      return pts;
    };
    for (const delay of [0, 100, 200, 400, 800]) {
      const boxes = await btnBoxes(page);
      const menu = boxes.find((b) => b.id === 'menuBtn') || boxes[boxes.length - 1];
      const next = boxes.find((b) => b.id === 'nextBtn' || b.id === 'againBtn');
      const targets = [];
      if (gas) targets.push([gas.x + gas.width / 2, gas.y + gas.height / 2, 'gas']);
      if (menu) targets.push([menu.x + menu.w / 2, menu.y + menu.h / 2, menu.id]);
      if (next) targets.push([next.x + next.w / 2, next.y + next.h / 2, next.id]);
      for (const [x, y, label] of targets) {
        await ev(page, () => { __cc.selectLevel(0); __cc.start(); });
        await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
        await showResults(page);
        await page.waitForFunction(() => __cc.screen === 'results');
        const appeared = await ev(page, () => performance.now());
        const wait = delay - 16; // small slack so a 800ms tap still lands inside a 1000ms lock
        if (wait > 0) await page.waitForTimeout(wait);
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(40);
        const after = await ev(page, () => __cc.screen);
        fresh.push({ delay, label, after, locked: await ev(page, () => __cc.uiLocked()) });
        if (after !== 'results') break;
      }
    }
    out.fresh = { n: fresh.length, bad: fresh.filter((t) => t.after !== 'results') };
    check(`CC-004 ${vp.name}: fresh taps 0-800ms (pads and buttons) do not activate`, out.fresh.n > 0 && out.fresh.bad.length === 0, out.fresh);

    // after the lock, a new tap on a button DOES work (the lock expires)
    await ev(page, () => { __cc.selectLevel(0); __cc.start(); });
    await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
    await showResults(page);
    await page.waitForFunction(() => __cc.screen === 'results');
    await page.waitForFunction(() => __cc.uiLocked() === false, null, { timeout: 2000 });
    // tap RACE AGAIN (stays in flow, no need for next level)
    const again = (await btnBoxes(page)).find((b) => b.id === 'againBtn');
    await page.touchscreen.tap(again.x + again.w / 2, again.y + again.h / 2);
    await page.waitForTimeout(400);
    out.afterLock = await ev(page, () => __cc.screen);
    check(`CC-004 ${vp.name}: a fresh tap after the lock activates the button`, out.afterLock === 'play' || out.afterLock === 'qual', out.afterLock);

    out.errors = errors;
    check(`CC-004 ${vp.name}: no page errors`, errors.length === 0, errors);
    R.cc004[vp.name] = out;
    await browser.close();
  }

  // CC-005: a Space press during the wreck animation is applied on recover (not dropped)
  {
    const { browser, page, errors } = await open(chromium, 'web', {}, '?unlockall=1');
    await ev(page, () => {
      __cc.save.settings.manualGears = true; __cc.selectLevel(0);
      __cc.start();
      __cc.G.manualGears = true;
      __cc.dbg.manual = true; __cc.dbg.timeScale = 1; __cc.setAutopilot(false);
    });
    for (let i = 0; i < 400 && (await ev(page, () => __cc.G.phase)) !== 'drive'; i++) await ev(page, () => __cc.tick(100));
    await ev(page, () => { __cc.G.timeLeft = 9999; __cc.G.cars = []; __cc.G.p.gear = 'LO'; __cc.dbg.gearToggles = 0; });
    // force a crash and wait until crash === 1
    await ev(page, () => {
      const G = __cc.G, segs = G.track.segs, N = segs.length, pz = Math.floor(G.playerZ() / 200);
      for (let k = 6; k < 400; k++) {
        const s = segs[(pz + k) % N];
        const h = s.sprites.find((sp) => __cc.hard(sp.kind) && Math.abs(sp.offset) > 1.1 && Math.abs(sp.offset) < 2.6);
        if (h) { G.p.raceDist += (k - 3) * 200; G.p.x = h.offset; G.p.speed = 9000; G.p.invuln = 0; G.p.crash = 0; return true; }
      }
    });
    for (let i = 0; i < 40 && (await ev(page, () => __cc.G.p.crash)) !== 1; i++) await ev(page, () => __cc.tick(1000 / 60));
    const mid = await ev(page, () => ({ crash: __cc.G.p.crash, gear: __cc.G.p.gear }));
    await page.keyboard.press('Space');
    await ev(page, () => { for (let i = 0; i < 3; i++) __cc.tick(1000 / 60); });
    const queued = await ev(page, () => ({ crash: __cc.G.p.crash, gear: __cc.G.p.gear, q: __cc.inputQueueDepth(), toggles: __cc.dbg.gearToggles }));
    // drain the crash animation
    for (let i = 0; i < 200 && (await ev(page, () => __cc.G.p.crash)) === 1; i++) await ev(page, () => __cc.tick(1000 / 60));
    await ev(page, () => { for (let i = 0; i < 5; i++) __cc.tick(1000 / 60); });
    const after = await ev(page, () => ({ crash: __cc.G.p.crash, gear: __cc.G.p.gear, q: __cc.inputQueueDepth(), toggles: __cc.dbg.gearToggles }));
    R.cc005 = { mid, queued, after };
    check('CC-005: press during wreck stays queued (no toggle mid-crash)', mid.crash === 1 && queued.crash === 1 && queued.gear === 'LO' && queued.toggles === 0 && queued.q >= 1, R.cc005);
    check('CC-005: queued press applies after recover (LO -> HI)', after.crash === 0 && after.gear === 'HI' && after.toggles === 1 && after.q === 0, R.cc005);
    check('CC-005: no page errors', errors.length === 0, errors);
    await browser.close();
  }

  // CC-006: with a 21px bottom inset the pads stay above the unsafe area
  {
    const { browser, page, errors } = await open(chromium, 'web', { viewport: { width: 851, height: 393 }, hasTouch: true, isMobile: true }, '?unlockall=1');
    await page.tap('#startBtn');
    await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 10000 });
    await page.addStyleTag({ content: ':root{--safe-bottom:21px !important}' });
    await ev(page, () => { window.dispatchEvent(new Event('resize')); });
    await page.waitForTimeout(100);
    const inset = 21, h = 393;
    const boxes = {};
    for (const t of ['left', 'right', 'gas', 'brake']) {
      boxes[t] = await page.locator(`#touch [data-t=${t}]`).boundingBox();
    }
    R.cc006 = boxes;
    const clear = Object.entries(boxes).every(([k, b]) => b && Math.round(b.y + b.height) <= h - inset + 1);
    check('CC-006: with 21px bottom inset every pad stays out of the unsafe area', clear, boxes);
    check('CC-006: no page errors', errors.length === 0, errors);
    await browser.close();
  }
}

// 8b) F7: no midgame ad on QUIT / MENU / LEVELS; ads stay on RACE AGAIN / NEXT LEVEL
//     F8: first title START skips the time trial (P4 race); later starts qualify.
try {
  const { browser, page, errors } = await open(chromium, 'web');
  await ev(page, () => { __cc.save.hints.firstRaceDone = false; __cc.save.races = 0; __cc.dbg.ads = []; });
  const first = await ev(page, () => ({ done: !!(__cc.save.hints && __cc.save.hints.firstRaceDone), races: __cc.save.races, mode: __cc.G && __cc.G.mode }));
  await page.click('#startBtn');
  await page.waitForFunction(() => __cc.screen === 'play' && __cc.G && __cc.G.phase === 'drive', null, { timeout: 10000 });
  const skip = await ev(page, () => ({ mode: __cc.G.mode, grid: __cc.G.grid, firstRaceDone: !!(__cc.save.hints && __cc.save.hints.firstRaceDone) }));
  check('F8: first title START skips the time trial and starts a race at P4', skip.mode === 'race' && skip.grid === 4 && skip.firstRaceDone === true, { first, skip });
  await ev(page, () => { __cc.dbg.ads = []; document.getElementById('pauseBtn').click(); });
  await page.waitForFunction(() => __cc.screen === 'paused', null, { timeout: 8000 });
  await waitUnlock(page);
  await ev(page, () => document.getElementById('quitBtn').click());
  await page.waitForFunction(() => __cc.screen === 'title', null, { timeout: 8000 });
  const afterQuit = await ev(page, () => ({ screen: __cc.screen, ads: (__cc.dbg.ads || []).slice() }));
  check('F7: QUIT TO MENU does not request an ad', afterQuit.screen === 'title' && afterQuit.ads.length === 0, afterQuit);
  await page.click('#startBtn');
  await page.waitForFunction(() => __cc.screen === 'play' && __cc.G && __cc.G.phase === 'drive', null, { timeout: 10000 });
  const second = await ev(page, () => ({ mode: __cc.G.mode, grid: __cc.G.grid }));
  check('F8: a later title START is a time trial', second.mode === 'qualify', second);
  // results-screen MENU / LEVELS / RACE AGAIN / NEXT LEVEL
  await ev(page, () => {
    __cc.G.grid = 3;
    __cc.onResultForTest({
      mode: 'race', finished: true, wrecked: false, dnq: false, qualTime: null,
      grid: 3, pos: 3, raceTime: 90, distance: 3, score: 1000, passes: 2, crashes: 0,
      restarts: 0, lives: 5, checkpoints: 3, laps: 3, bestLap: 30, timeLeft: 20,
      lapTimes: [30, 30, 30], splits: [],
    });
  });
  await page.waitForFunction(() => __cc.screen === 'results', null, { timeout: 4000 });
  await waitUnlock(page);
  await ev(page, () => { __cc.dbg.ads = []; });
  await page.click('#menuBtn');
  await page.waitForFunction(() => __cc.screen === 'title', null, { timeout: 4000 });
  const afterMenu = await ev(page, () => ({ screen: __cc.screen, ads: (__cc.dbg.ads || []).slice() }));
  check('F7: results MENU does not request an ad', afterMenu.screen === 'title' && afterMenu.ads.length === 0, afterMenu);
  // back to results
  await ev(page, () => {
    __cc.onResultForTest({
      mode: 'race', finished: true, wrecked: false, dnq: false, qualTime: null,
      grid: 3, pos: 3, raceTime: 90, distance: 3, score: 1000, passes: 2, crashes: 0,
      restarts: 0, lives: 5, checkpoints: 3, laps: 3, bestLap: 30, timeLeft: 20,
      lapTimes: [30, 30, 30], splits: [],
    });
  });
  await page.waitForFunction(() => __cc.screen === 'results', null, { timeout: 4000 });
  await waitUnlock(page);
  await ev(page, () => { __cc.dbg.ads = []; });
  await page.click('#levelsBtn');
  await page.waitForFunction(() => __cc.screen === 'levels', null, { timeout: 4000 });
  const afterLevels = await ev(page, () => ({ screen: __cc.screen, ads: (__cc.dbg.ads || []).slice() }));
  check('F7: results LEVELS does not request an ad', afterLevels.screen === 'levels' && afterLevels.ads.length === 0, afterLevels);
  await ev(page, () => {
    __cc.onResultForTest({
      mode: 'race', finished: true, wrecked: false, dnq: false, qualTime: null,
      grid: 3, pos: 3, raceTime: 90, distance: 3, score: 1000, passes: 2, crashes: 0,
      restarts: 0, lives: 5, checkpoints: 3, laps: 3, bestLap: 30, timeLeft: 20,
      lapTimes: [30, 30, 30], splits: [],
    });
  });
  await page.waitForFunction(() => __cc.screen === 'results', null, { timeout: 8000 });
  await waitUnlock(page);
  await ev(page, () => { __cc.dbg.ads = []; });
  await page.click('#againBtn');
  await page.waitForFunction(() => __cc.screen === 'play', null, { timeout: 8000 });
  const afterAgain = await ev(page, () => ({ screen: __cc.screen, mode: __cc.G.mode, ads: (__cc.dbg.ads || []).slice() }));
  check('F7: RACE AGAIN still requests a game_over ad', afterAgain.ads.includes('game_over'), afterAgain);
  check('F8/F7 section: no page errors', errors.length === 0, errors);
  await browser.close();
} catch (e) {
  check('F8/F7 section completed without a timeout', false, String(e.message || e).slice(0, 300));
}

// 9) Firefox + WebKit smoke
for (const [name, bt] of [['firefox', firefox], ['webkit', webkit]]) {
  try {
    const { browser, page, errors, external } = await open(bt, 'web', {}, '?unlockall=1');
    await ev(page, () => __cc.selectLevel(2));
    await page.click('#startBtn');
    await page.waitForFunction(() => __cc.screen === 'play' && __cc.G.phase === 'drive', null, { timeout: 10000 });
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2000); await page.keyboard.up('ArrowUp');
    const sp = await ev(page, () => __cc.G.p.speed);
    await ev(page, () => { __cc.dbg.frames = 0; }); const f0 = Date.now(); await page.waitForTimeout(3000);
    const fps = await ev(page, () => __cc.dbg.frames) / ((Date.now() - f0) / 1000);
    await page.screenshot({ path: `${EV}/40_${name}_L3.png` });
    R[name] = { drove: sp > 2000, kmh: Math.round(sp / 12000 * 290), fps: +fps.toFixed(1), audio: await ev(page, () => __cc.audio()), errors, external: [...new Set(external)] };
    check(`${name}: level 3 loads and drives`, R[name].drove && errors.length === 0, errors);
    await browser.close();
  } catch (e) { R[name] = { failed: String(e.message || e).slice(0, 300) }; check(`${name}: smoke`, false, R[name]); }
}

srv.kill();
R.checks = checks;
R.summary = { total: checks.length, passed: checks.filter((c) => c.ok).length, failed: checks.filter((c) => !c.ok).map((c) => c.name) };
fs.writeFileSync(`${EV}/test_report.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R.summary, null, 1));
