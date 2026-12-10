// Real-browser repro: node tools/geartap_repro.mjs <baseUrl> [timeScale]
// Taps Space N times with the sim running slowly (timeScale < 1 -> many rendered frames run 0 sim steps, like a 144/240 Hz display),
// then counts how many taps flipped the gear.
import { chromium } from 'playwright';
const [base, ts = '0.3'] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 800, height: 450 } });
await p.goto(base + '/?unlockall=1'); await p.waitForFunction(() => window.__cc && __cc.screen === 'title');
await p.evaluate(() => { __cc.save.settings.manualGears = true; __cc.start(); __cc.dbg.timeScale = 1; });
await p.waitForFunction(() => __cc.G.phase === 'drive', null, { timeout: 10000 });
await p.evaluate((ts) => { __cc.G.timeLeft = 9999; __cc.dbg.timeScale = +ts; }, ts);
let flips = 0; const N = 30;
for (let i = 0; i < N; i++) {
  const g0 = await p.evaluate(() => __cc.G.p.gear);
  await p.keyboard.press(i % 2 ? 'ShiftLeft' : 'Space');
  await p.waitForTimeout(400);
  const g1 = await p.evaluate(() => __cc.G.p.gear);
  if (g0 !== g1) flips++;
}
console.log(base, 'timeScale', ts, 'taps', N, 'gear flips', flips);
await b.close();
