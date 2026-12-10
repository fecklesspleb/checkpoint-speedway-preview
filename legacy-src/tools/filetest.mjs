import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file:///workspace/pixel/racer/release/checkpoint-comet-preview-v0.1.0.html');
await p.waitForFunction(()=>window.__cc&&__cc.screen==='title',null,{timeout:10000});
await p.click('#startBtn'); await p.waitForTimeout(4000);
console.log(JSON.stringify(await p.evaluate(()=>({s:__cc.screen,ph:__cc.G.phase,audio:__cc.audio(),save:!!__cc.save}))), errs.slice(0,3));
await b.close();
