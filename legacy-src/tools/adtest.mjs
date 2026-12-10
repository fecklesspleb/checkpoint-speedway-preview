import { chromium } from 'playwright';
import { spawn } from 'child_process';
const srv = spawn('python3', ['-m', 'http.server', '8132', '--bind', '127.0.0.1'], { cwd: 'release', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const out = {};
for (const build of ['playgama', 'crazygames']) {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://127.0.0.1:8132/${build}/`);
  await p.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 20000 });
  await p.evaluate(() => {
    window.__adCalls = [];
    if (window.bridge) { const a = bridge.advertisement; const o = a.showInterstitial.bind(a); a.showInterstitial = (pl) => { __adCalls.push({ pl, screen: __cc.screen, inGame: __cc.G.phase }); return o(pl); }; }
    if (window.CrazyGames) { const a = CrazyGames.SDK.ad; const o = a.requestAd.bind(a); a.requestAd = (t, cb) => { __adCalls.push({ t, screen: __cc.screen }); return o(t, cb); }; }
  });
  await p.click('#startBtn');
  await p.evaluate(() => { __cc.setAutopilot(true); __cc.dbg.timeScale = 10; });
  await p.waitForFunction(() => __cc.screen === 'qual', null, { timeout: 60000 });
  const duringPlay = await p.evaluate(() => __adCalls.length);
  await p.click('#raceBtn'); await p.evaluate(() => { __cc.setAutopilot(true); __cc.dbg.timeScale = 10; });
  await p.waitForFunction(() => __cc.screen === 'results', null, { timeout: 120000 });
  const beforeLeave = await p.evaluate(() => __adCalls.length);
  const t0 = Date.now();
  await p.click('#menuBtn');
  await p.waitForFunction(() => __cc.screen === 'title', null, { timeout: 70000 }).catch(() => {});
  out[build] = { adCallsDuringTrialAndRace: duringPlay + beforeLeave, calls: await p.evaluate(() => __adCalls), backToTitleMs: Date.now() - t0, screen: await p.evaluate(() => __cc.screen), errors: errs };
  await b.close();
}
srv.kill();
console.log(JSON.stringify(out, null, 1));
