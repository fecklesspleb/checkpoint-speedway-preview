// Billboard evidence: node tools/boardshots.mjs <baseUrl> <outDir> <label>
// Writes <label>_sheet.png (every board, 2x, with the safe text band outlined) and in-game shots of the long-name
// boards at three draw distances. Works on any version served over http (uses the module's exported SPR).
import { chromium } from 'playwright';
import fs from 'fs';
const [base, out, label] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
await p.goto(base + '/?unlockall=1');
await p.waitForFunction(() => window.__cc && __cc.screen === 'title');
const sheet = await p.evaluate(async () => {
  const m = await import('/src/sprites.js');
  const keys = Object.keys(m.SPR).filter((k) => k.startsWith('bb_'));
  const cols = 4, cw = 330, ch = 150, rows = Math.ceil(keys.length / cols);
  const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch + 30;
  const g = c.getContext('2d'); g.fillStyle = '#d9d9e3'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#111'; g.font = '16px sans-serif'; g.fillText('billboards ' + location.href + ' (red = lit panel edge)', 8, 20);
  keys.forEach((k, i) => {
    const x = (i % cols) * cw + 5, y = Math.floor(i / cols) * ch + 30;
    g.drawImage(m.SPR[k].c, 0, 0, 320, 140, x, y, 320, 140);
    g.strokeStyle = 'rgba(255,0,0,.9)'; g.lineWidth = 1; g.strokeRect(x + 10.5, y + 10.5, 299, 119);
    g.fillStyle = '#111'; g.font = '10px monospace'; g.fillText(k, x + 2, y + 148);
  });
  return c.toDataURL('image/png');
});
fs.writeFileSync(`${out}/${label}_sheet.png`, Buffer.from(sheet.split(',')[1], 'base64'));
const targets = [[0, 'bb_cola'], [0, 'bb_tacos'], [2, 'bb_tours'], [2, 'bb_jerky'], [3, 'bb_fuel'], [4, 'bb_finals'], [4, 'bb_gas'], [1, 'bb_harbor']];
for (const [lvl, kind] of targets) {
  for (const [dn, D] of [['far', 5200], ['mid', 2800], ['near', 1700]]) {
    const ok = await p.evaluate(({ lvl, kind, D }) => {
      __cc.selectLevel(lvl); __cc.start(); __cc.dbg.timeScale = 0;
      const G = __cc.G, segs = G.track.segs;
      const s = segs.find((s) => s.sprites.some((sp) => sp.kind === kind));
      if (!s) return false;
      const sp = s.sprites.find((sp) => sp.kind === kind);
      G.phase = 'drive'; G.countdown = 0; G.msg = null; G.cars = [];
      G.p.raceDist = s.index * 200 - G.lineZ - D; G.p.x = Math.max(-0.6, Math.min(0.6, sp.offset * 0.45)); G.p.speed = 0;
      return true;
    }, { lvl, kind, D });
    if (!ok) { console.log('no board', kind); continue; }
    await p.waitForTimeout(250);
    await p.screenshot({ path: `${out}/${label}_L${lvl + 1}_${kind}_${dn}.png` });
  }
}
await b.close();
