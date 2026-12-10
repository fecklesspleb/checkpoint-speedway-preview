import { chromium } from 'playwright';
import { spawn } from 'child_process';
const srv = spawn('python3', ['-m', 'http.server', '8133', '--bind', '127.0.0.1'], { cwd: '/workspace/pixel/racer/release', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const b = await chromium.launch(); const p = await b.newPage();
await p.goto('http://127.0.0.1:8133/playgama/');
await p.waitForFunction(() => window.__cc && __cc.screen === 'title');
console.log(await p.evaluate(() => ({ sup: bridge.advertisement.isInterstitialSupported, st: bridge.advertisement.interstitialState, pid: bridge.platform.id, msgs: typeof bridge.platform.sendMessage })));
await b.close(); srv.kill();
