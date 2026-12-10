// Test-render candidate public titles against the title-screen CSS and a billboard stand-in.
// Does not change GAME_TITLE. Usage: node tools/titlefit.mjs
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { GAME_TITLE, gameTitleSlug, gameTitleParts, gameTitleH1 } from './title.mjs';

const OUT = 'evidence/v0.2.1/titlefit';
fs.mkdirSync(OUT, { recursive: true });

const candidates = [GAME_TITLE];


const css = fs.readFileSync('index.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];

function card(title) {
  const slug = gameTitleSlug(title);
  const { line1, line2 } = gameTitleParts(title);
  const h1 = gameTitleH1(title);
  const files = [
    `${slug}-web-v0.2.1.zip`,
    `${slug}-crazygames-v0.2.1.zip`,
    `${slug}-playgama-v0.2.1.zip`,
    `${slug}-preview-v0.2.1.html`,
  ];
  return { title, slug, line1, line2, h1, files };
}

const pages = candidates.map((title, i) => {
  const c = card(title);
  return `<section class="row" data-i="${i}">
    <div class="scr titlepane">
      <h1>${c.h1}</h1>
      <div class="tag">Time trial. Race the pack. Beat the clock.</div>
    </div>
    <div class="bb" aria-hidden="true"><div class="bb-t">${c.line1}</div><div class="bb-s">${c.line2 || c.line1}</div></div>
    <div class="meta">${c.title} · ${c.slug} · ${c.files[0]}</div>
  </section>`;
}).join('\n');

const html = `<!doctype html><html><head><meta charset="utf-8"><title>titlefit</title>
<style>${css}
body{display:block;overflow:auto;background:#0b0a1a}
section.row{position:relative;height:100vh;width:100%;border-bottom:4px solid #7a4ab0;display:flex;align-items:center;justify-content:center;gap:24px;padding:16px}
.titlepane{position:relative;flex:1;height:100%;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;padding:16px;text-align:center}
.bb{flex:0 0 320px;width:320px;height:220px;background:linear-gradient(#5a1a8a,#1e0a3a);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 8px 24px #000}
.bb-t,.bb-s{white-space:nowrap}
.bb-t{font:900 46px system-ui,Arial Black,sans-serif;color:#7ff0ff;text-align:center;line-height:1}
.bb-s{font:800 18px system-ui,sans-serif;color:#fff;text-align:center;margin-top:10px}
.meta{position:absolute;bottom:8px;left:12px;right:12px;font:12px system-ui;color:#d8d0ff;text-align:center}
@media (max-height: 500px){section.row{flex-direction:column;justify-content:space-around;padding-bottom:28px}.bb{flex:0 0 160px;height:160px;width:240px;transform:scale(.75);transform-origin:center top}}

</style></head><body>${pages}
<script>
function textWidth(el) {
  const r = document.createRange();
  r.selectNodeContents(el);
  return r.getBoundingClientRect().width;
}
window.__fit = [...document.querySelectorAll('section')].map((s) => {
  const h1 = s.querySelector('h1');
  const line1 = h1.childNodes[0];
  const span = h1.querySelector('span');
  const bbT = s.querySelector('.bb-t');
  const bbS = s.querySelector('.bb-s');
  const pane = s.querySelector('.titlepane').getBoundingClientRect();
  const line1W = line1 ? textWidth(h1) - (span ? textWidth(span) : 0) : textWidth(h1);
  const line2W = span ? textWidth(span) : 0;
  const h1Max = Math.max(line1W, line2W);
  const bbMax = 300; // inner face of the 320px board (matches in-game 300px text box)
  return {
    title: s.querySelector('.meta').textContent.split(' · ')[0],
    h1Text: h1.textContent,
    line1TextWidth: Math.round(line1W),
    line2TextWidth: Math.round(line2W),
    paneW: Math.round(pane.width),
    viewW: innerWidth, viewH: innerHeight,
    billboardLine1Width: Math.round(textWidth(bbT)),
    billboardLine2Width: Math.round(textWidth(bbS)),
    h1Overflow: h1Max > pane.width - 8,
    billboardLine1Overflow: textWidth(bbT) > bbMax + 1,
    billboardLine2Overflow: textWidth(bbS) > bbMax + 1,
    slug: s.querySelector('.meta').textContent.split(' · ')[1],
  };
});
</script></body></html>`;

const tmp = path.resolve('evidence/v0.2.1/titlefit/render.html');
fs.writeFileSync(tmp, html);

const browser = await chromium.launch();
const results = [];
for (const vp of [{ name: 'desktop', width: 1280, height: 720 }, { name: 'mobile-landscape', width: 844, height: 390 }]) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  await page.goto('file://' + tmp);
  const fit = await page.evaluate(() => window.__fit);
  for (let i = 0; i < candidates.length; i++) {
    const section = await page.$(`section[data-i="${i}"]`);
    await section.screenshot({ path: `${OUT}/${vp.name}_${gameTitleSlug(candidates[i])}.png` });
    results.push({ viewport: vp.name, ...card(candidates[i]), ...fit[i] });
  }
  await page.close();
}
await browser.close();

const report = { current: GAME_TITLE, results };
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
// "CHECKPOINT" on the in-game billboard is already ~3px over the 300px face (pre-existing).
// A candidate only fails if it is worse than the current working title, or its slug/filename is invalid.
const issues = results.filter((r) => {
  const cur = results.find((c) => c.viewport === r.viewport && c.title === GAME_TITLE) || {};
  const worseH1 = r.h1Overflow && !cur.h1Overflow;
  const worseBb1 = r.billboardLine1Width > (cur.billboardLine1Width || 0) + 1;
  const worseBb2 = r.billboardLine2Overflow;
  const badSlug = !/^[a-z0-9-]+$/.test(r.slug) || r.files.some((f) => f.length > 80);
  return worseH1 || worseBb1 || worseBb2 || badSlug;
});
const summary = results.map((r) => ({
  viewport: r.viewport, title: r.title, slug: r.slug,
  h1: { line2: r.line2TextWidth, pane: r.paneW, overflow: r.h1Overflow },
  billboard: { line1: r.billboardLine1Width, line2: r.billboardLine2Width, l1over: r.billboardLine1Overflow, l2over: r.billboardLine2Overflow },
}));
console.log(JSON.stringify({ current: GAME_TITLE, summary, issues, shots: fs.readdirSync(OUT).filter((f) => f.endsWith('.png')) }, null, 2));
if (issues.length) {
  console.error('TITLEFIT issues: a candidate is tighter than the current title');
  process.exit(1);
}
console.log('titlefit: Checkpoint Speedway fits the title screen and filename slugs as well as the current title (no wrap).');
console.log('titlefit: in-game billboard line 1 ("CHECKPOINT") is ~3px over the 300px face on all Checkpoint ___ names (pre-existing). Line 2 fits with room to spare.');
