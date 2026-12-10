import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = '/workspace/pixel/racer';
const PORTAL = path.join(ROOT, 'portal');
const WORK = path.join(PORTAL, '_work');
const PORT = 8142;
const WEB = `http://127.0.0.1:${PORT}/web/index.html`;
fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(path.join(PORTAL, 'crazygames/covers'), { recursive: true });

const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], {
  cwd: path.join(ROOT, 'release'), stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 800));

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function grab(w, h, dest, waitMs) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = `*{cursor:none!important}#ver,#previewBadge,#loading,#rotate,.brand,#pauseBtn,#touch,#hintKeys,#hintFocus,#resetTip{display:none!important}`;
      document.head.appendChild(s);
    });
  });
  await page.goto(WEB, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__cc && __cc.screen === 'title', null, { timeout: 25000 });
  await page.evaluate(() => { __cc.selectLevel(0); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { __cc.race ? __cc.race() : __cc.start(); });
  // If we landed in qualifying, skip to a mid-grid race for a pack shot
  await page.waitForFunction(() => __cc.screen === 'play' && __cc.G, null, { timeout: 15000 });
  await page.evaluate(() => {
    __cc.setAutopilot(true);
    __cc.dbg.timeScale = 1;
    if (__cc.G.mode === 'qualify' && __cc.race) {
      // jump to race mid-pack once countdown/drive starts
    }
  });
  await page.waitForFunction(() => __cc.G && __cc.G.phase === 'drive', null, { timeout: 12000 });
  // Prefer a mid-grid race frame if we can start the race without finishing the trial
  await page.evaluate(() => {
    if (__cc.G.mode === 'qualify' && typeof __cc.race === 'function') {
      __cc.G.grid = 3;
      __cc.G.qualTime = 40;
      __cc.race();
    }
  });
  await page.waitForFunction(() => __cc.G && __cc.G.mode === 'race' && __cc.G.phase === 'drive', null, { timeout: 12000 }).catch(() => {});
  await page.evaluate(() => { __cc.setAutopilot(true); __cc.dbg.timeScale = 1; });
  await page.waitForTimeout(waitMs);
  await page.locator('canvas').first().screenshot({ path: dest });
  const st = await page.evaluate(() => ({ mode: __cc.G.mode, phase: __cc.G.phase, speed: Math.round(__cc.G.p.speed), pos: __cc.position && __cc.position() }));
  console.log('shot', dest, st);
  await page.close();
}

await grab(1920, 1080, path.join(WORK, 'v027_land_raw.png'), 4500);
await grab(1080, 1920, path.join(WORK, 'v027_port_raw.png'), 4500);
await grab(1280, 1280, path.join(WORK, 'v027_sq_raw.png'), 4500);
await browser.close();
srv.kill();
console.log('raw frames ready');
