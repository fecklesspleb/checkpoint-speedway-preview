import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
await p.goto(process.argv[2] || 'http://127.0.0.1:8130/'); await p.waitForTimeout(2500); await b.close();
