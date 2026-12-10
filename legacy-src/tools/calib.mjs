// Bot calibration per level on the dev server: node tools/calib.mjs [levelIndex...]
import { chromium } from 'playwright';
const real = process.env.REAL === '1';
const only = process.argv.slice(2).map(Number);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://127.0.0.1:${process.env.PORT || 8130}/?unlockall=1`);
await p.waitForFunction(() => window.__cc && __cc.screen === 'title');
const n = await p.evaluate(() => __cc.levels.length);
for (let i = 0; i < n; i++) {
  if (only.length && !only.includes(i)) continue;
  await p.evaluate((i) => { __cc.selectLevel(i); }, i);
  await p.evaluate((real) => { if (!real) { __cc.CFG.qualTime = 999; __cc.CFG.raceStartTime = 999; } __cc.start(); __cc.setAutopilot(true); __cc.dbg.timeScale = 8; window.__off = 0; }, real);
  await p.waitForFunction(() => __cc.screen === 'qual', null, { timeout: 200000 });
  const q = await p.evaluate(() => ({ t: __cc.G.result.qualTime, crashes: __cc.G.stats.crashes, len: __cc.G.track.segs.length }));
  await p.evaluate((real) => { __cc.G.grid = 8; __cc.race(); if (!real) __cc.G.timeLeft = 999; __cc.setAutopilot(true); __cc.dbg.timeScale = 8; }, real);
  await p.waitForFunction(() => __cc.screen === 'results' || (__cc.G.phase === 'over' && __cc.G.mode === 'race'), null, { timeout: 300000 });
  await p.waitForFunction(() => __cc.screen === 'results', null, { timeout: 60000 });
  const r = await p.evaluate(() => { const x = __cc.G.result; return { fin: x.finished, pos: x.pos, laps: x.lapTimes.map((v) => +v.toFixed(2)), crashes: x.crashes, passes: x.passes, left: +__cc.G.timeLeft.toFixed(1) }; });
  console.log(i + 1, JSON.stringify({ trial: q.t && +q.t.toFixed(2), trialCrashes: q.crashes, segs: q.len, ...r }));
}
console.log(errs.join('\n'));
await b.close();
