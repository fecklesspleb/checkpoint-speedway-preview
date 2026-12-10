// Pseudo-3D renderer: segment projection, road, parallax backdrop, sprites, HUD.
import { SEG_LEN, ROAD_W, LANES, findSegment } from './track.js';
import { SPR } from './sprites.js';
import { CFG, position, currentLap, fmt, fmtDiff } from './game.js';
import { texImg } from './art.js';

export const CAM = { height: 1000, fov: 100, drawDist: 260, fogDensity: 4 };
CAM.depth = 1 / Math.tan((CAM.fov / 2) * Math.PI / 180);
CAM.playerZ = CAM.height * CAM.depth;

let COL = {
  fog: '#e07a8a', horizon: '#ffc46b',
  light: { road: '#5e5a66', grass: '#2f8f4a', rumble: '#f4f4f4', lane: '#f4f4f4' },
  dark: { road: '#56525e', grass: '#287c40', rumble: '#e8323a', lane: null },
};
export function setPalette(pal) { COL = pal; pats.key = ''; }

const pats = { key: '', grassL: null, grassD: null, roadL: null, roadD: null };
function tintPat(img, color) {
  if (!img) return null;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, 128, 128);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = color;
  x.fillRect(0, 0, 128, 128);
  return c;
}
function ensurePats(g) {
  const ground = COL.ground || 'grass';
  const key = ground + (COL.light.grass || '') + (COL.light.road || '');
  if (pats.key === key && pats.grassL) return;
  pats.key = key;
  const gimg = texImg(ground) || texImg('grass');
  const rimg = texImg('asphalt');
  pats.grassL = tintPat(gimg, COL.light.grass);
  pats.grassD = tintPat(gimg, COL.dark.grass);
  pats.roadL = tintPat(rimg, COL.light.road);
  pats.roadD = tintPat(rimg, COL.dark.road);
}


const bgOff = [0, 0, 0];
const particles = [];
let playerSkin = 0;

function project(p, cx, cy, cz, W, H) {
  p.camera.x = (p.world.x || 0) - cx;
  p.camera.y = p.world.y - cy;
  p.camera.z = p.world.z - cz;
  const s = (p.screen.scale = CAM.depth / p.camera.z);
  p.screen.x = Math.round(W / 2 + s * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - s * p.camera.y * H / 2);
  p.screen.w = Math.round(s * ROAD_W * W / 2);
}

function poly(g, x1, y1, x2, y2, x3, y3, x4, y4, c) {
  g.fillStyle = c; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4); g.closePath(); g.fill();
}

function drawSegment(g, W, s, fog, isStart, checker) {
  const p1 = s.p1.screen, p2 = s.p2.screen;
  const c = isStart ? { ...(s.dark ? COL.dark : COL.light), road: '#f4f4f4', rumble: '#f4f4f4' } : (s.dark ? COL.dark : COL.light);
  ensurePats(g);
  const gh = p1.y - p2.y;
  const gtex = s.dark ? pats.grassD : pats.grassL;
  if (gtex && gh > 0) {
    g.save(); g.translate(0, p2.y);
    g.fillStyle = g.createPattern(gtex, 'repeat');
    g.fillRect(0, 0, W, gh);
    g.restore();
  } else {
    g.fillStyle = s.dark ? COL.dark.grass : COL.light.grass;
    g.fillRect(0, p2.y, W, gh);
  }
  const r1 = p1.w / 6, r2 = p2.w / 6;
  poly(g, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
  poly(g, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
  const rtex = isStart ? null : (s.dark ? pats.roadD : pats.roadL);
  if (rtex) {
    g.save();
    g.beginPath(); g.moveTo(p1.x - p1.w, p1.y); g.lineTo(p1.x + p1.w, p1.y); g.lineTo(p2.x + p2.w, p2.y); g.lineTo(p2.x - p2.w, p2.y); g.closePath();
    g.clip();
    g.translate(0, p2.y);
    g.fillStyle = g.createPattern(rtex, 'repeat');
    const top = Math.min(p1.y, p2.y), bot = Math.max(p1.y, p2.y);
    g.fillRect(-W, top - p2.y - 1, W * 3, bot - top + 2);
    g.restore();
  } else {
    poly(g, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
  }
  if (checker) {
    // checkered start/finish line
    const n = 10;
    for (let i = 0; i < n; i++) {
      for (let row = 0; row < 2; row++) {
        if ((i + row) % 2) continue;
        const a = i / n, b = (i + 1) / n, ya = row / 2, yb = (row + 1) / 2;
        const xa1 = p1.x - p1.w + 2 * p1.w * a, xb1 = p1.x - p1.w + 2 * p1.w * b;
        const xa2 = p2.x - p2.w + 2 * p2.w * a, xb2 = p2.x - p2.w + 2 * p2.w * b;
        const y1 = p1.y + (p2.y - p1.y) * ya, y2 = p1.y + (p2.y - p1.y) * yb;
        const lx = (x1, x2, t) => x1 + (x2 - x1) * t;
        poly(g, lx(xa1, xa2, ya), y1, lx(xb1, xb2, ya), y1, lx(xb1, xb2, yb), y2, lx(xa1, xa2, yb), y2, '#16161a');
      }
    }
  } else if (c.lane) {
    const l1 = p1.w / 32, l2 = p2.w / 32;
    const lw1 = (p1.w * 2) / LANES, lw2 = (p2.w * 2) / LANES;
    let lx1 = p1.x - p1.w + lw1, lx2 = p2.x - p2.w + lw2;
    for (let k = 1; k < LANES; k++, lx1 += lw1, lx2 += lw2) poly(g, lx1 - l1 / 2, p1.y, lx1 + l1 / 2, p1.y, lx2 + l2 / 2, p2.y, lx2 - l2 / 2, p2.y, c.lane);
  }
  if (fog < 0.99) { g.globalAlpha = 1 - fog; g.fillStyle = COL.fog; g.fillRect(0, p2.y, W, p1.y - p2.y); g.globalAlpha = 1; }
}

function drawSprite(g, img, destW, x, y, clipY, alpha = 1) {
  const destH = destW * img.height / img.width;
  const top = y - destH;
  if (destW < 1 || destW > 6000) return;
  let clipH = clipY ? Math.max(0, y - clipY) : 0;
  if (clipH >= destH) return;
  const frac = 1 - clipH / destH;
  if (alpha !== 1) g.globalAlpha = alpha;
  g.drawImage(img, 0, 0, img.width, img.height * frac, x - destW / 2, top, destW, destH * frac);
  if (alpha !== 1) g.globalAlpha = 1;
}

function drawGantry(g, s, W, kind, clipY) {
  const p = s.p1.screen;
  const unit = p.scale * W / 2;
  const left = p.x - 1.32 * ROAD_W * unit, right = p.x + 1.32 * ROAD_W * unit;
  const yTop = p.y - 2050 * unit, yBot = p.y - 1500 * unit;
  if (clipY && yBot > clipY) return;
  g.fillStyle = kind === 'start' ? '#16161a' : '#5a1a8a';
  g.fillRect(left, yTop, right - left, yBot - yTop);
  g.fillStyle = kind === 'start' ? '#f4f4f4' : '#ffd23a';
  const fs = Math.max(6, (yBot - yTop) * 0.62);
  g.font = `900 ${fs}px system-ui, Arial Black, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(kind === 'start' ? 'START  •  FINISH' : 'CHECKPOINT', (left + right) / 2, (yTop + yBot) / 2);
}

export function render(g, W, H, G, opts = {}) {
  const segs = G.track.segs;
  const N = segs.length;
  const p = G.p;
  const position0 = G.cameraZ(CAM.playerZ);
  const base = findSegment(G.track, position0);
  const basePct = (position0 % SEG_LEN) / SEG_LEN;
  const pz = G.playerZ();
  const pSeg = findSegment(G.track, pz);
  const pPct = (pz % SEG_LEN) / SEG_LEN;
  const playerY = pSeg.p1.world.y + (pSeg.p2.world.y - pSeg.p1.world.y) * pPct;
  const sp = p.speed / CFG.maxSpeed;

  // shake
  g.save();
  if (G.shake > 0) g.translate((Math.random() - 0.5) * 14 * G.shake, (Math.random() - 0.5) * 10 * G.shake);

  // backdrop (parallax with curves; hills nudge it vertically)
  const layers = opts.layers;
  if (opts.dt) for (let i = 0; i < 3; i++) bgOff[i] = (bgOff[i] + layers[i].speed * pSeg.curve * sp * opts.dt * 60 + 1) % 1;
  for (let i = 0; i < 3; i++) {
    const L = layers[i];
    const h = H * 0.62;
    const w = L.c.width * (h / L.c.height);
    const yOff = -playerY / 30000 * H * (0.03 + i * 0.03);
    let x = -bgOff[i] * w;
    while (x < W) { g.drawImage(L.c, x, yOff, w + 1, h); x += w; }
    if (i === 0) { g.fillStyle = COL.horizon; g.fillRect(0, yOff + h - 1, W, H); }
  }
  g.fillStyle = COL.fog; g.fillRect(0, H * 0.62 - 2 + (-playerY / 30000 * H * 0.09), W, H);

  // road
  let maxy = H;
  let x = 0, dx = -(base.curve * basePct);
  const camX = p.x * ROAD_W;
  const camY = playerY + CAM.height;
  for (let n = 0; n < CAM.drawDist; n++) {
    const s = segs[(base.index + n) % N];
    const looped = s.index < base.index;
    s.fog = Math.exp(-((n / CAM.drawDist) ** 2) * CAM.fogDensity);
    s.clip = maxy;
    const cz = position0 - (looped ? G.L : 0);
    project(s.p1, camX - x, camY, cz, W, H);
    project(s.p2, camX - x - dx, camY, cz, W, H);
    x += dx; dx += s.curve;
    if (s.p1.camera.z <= CAM.depth || s.p2.screen.y >= s.p1.screen.y || s.p2.screen.y >= maxy) { s.vis = false; continue; }
    s.vis = true;
    drawSegment(g, W, s, s.fog, s.gantry === 'start' && false, s.gantry === 'start');
    maxy = s.p2.screen.y;
  }

  // cars into segments
  for (let n = 0; n < N; n++) segs[n].cars.length = 0;
  for (const c of G.cars) findSegment(G.track, c.z).cars.push(c);

  // sprites back to front
  for (let n = CAM.drawDist - 1; n > 0; n--) {
    const s = segs[(base.index + n) % N];
    if (!s.p1.screen.scale || s.p1.camera.z <= CAM.depth) continue;
    const sc = s.p1.screen.scale, unit = sc * W / 2;
    for (const sp2 of s.sprites) {
      const d = SPR[sp2.kind]; if (!d) continue;
      const sx = s.p1.screen.x + sp2.offset * ROAD_W * unit;
      drawSprite(g, d.c, d.w * unit, sx, s.p1.screen.y, s.clip);
    }
    if (s.gantry) drawGantry(g, s, W, s.gantry, s.clip);
    for (const c of s.cars) {
      const pct = (c.z % SEG_LEN) / SEG_LEN;
      const scl = s.p1.screen.scale + (s.p2.screen.scale - s.p1.screen.scale) * pct;
      const cx = s.p1.screen.x + (s.p2.screen.x - s.p1.screen.x) * pct + scl * c.offset * ROAD_W * W / 2;
      const cy = s.p1.screen.y + (s.p2.screen.y - s.p1.screen.y) * pct;
      const lean = s.curve > 1.5 ? 2 : s.curve < -1.5 ? 0 : 1;
      drawSprite(g, SPR.cars[c.color][lean], CFG.carW * scl * W / 2, cx, cy, s.clip);
    }
  }

  playerSkin = opts.skin | 0;
  if (opts.hintCp) drawHintArrow(g, W, H, G, segs, base, N);
  if (!opts.noPlayer && (opts.dt || 0) && !p.crash && sp > 0.7) drawSpeedLines(g, W, H, sp);
  // player
  if (!opts.noPlayer) drawPlayer(g, W, H, G, pSeg, opts.dt || 0);
  g.restore();
  if (opts.hud) {
    const sf = opts.safe || { t: 0, r: 0, b: 0, l: 0 }; // keep the HUD inside the notch / rounded-corner safe area
    if (sf.t || sf.r || sf.b || sf.l) { g.save(); g.translate(sf.l, sf.t); drawHud(g, W - sf.l - sf.r, H - sf.t - sf.b, G, opts); g.restore(); }
    else drawHud(g, W, H, G, opts);
    if (G.float && G.float.text) {
      const u = H / 540;
      txt(g, G.float.text, W / 2, H * 0.30, 28 * u, '#ffd23a', 'center');
    }
  }
  if (G.flash > 0) {
    g.fillStyle = 'rgba(255,255,255,' + Math.min(0.72, G.flash).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
  }
}

function drawPlayer(g, W, H, G, seg, dt) {
  const p = G.p;
  const carW = CFG.carW * (CAM.depth / CAM.playerZ) * W / 2 * 0.72; // drawn a bit smaller than true scale for visibility
  const sp = p.speed / CFG.maxSpeed;
  const bounce = sp > 0.05 ? (Math.random() - 0.5) * 2 * sp : 0;
  const y = H - H * 0.02 + bounce;
  const cx = W / 2;
  const steer = p.steer + (seg.curve * sp * 0.15);
  const lean = steer < -0.3 ? 0 : steer > 0.3 ? 2 : 1;
  if (p.crash) {
    const fr = Math.min(SPR.boom.length - 1, Math.floor((1 - p.crashT / CFG.crashTime) * SPR.boom.length * 1.3));
    g.save(); g.translate(cx, y - carW * 0.2); g.rotate(Math.sin(p.spin) * 0.6);
    const skin = (SPR.skins && SPR.skins[playerSkin]) || SPR.cars[0];
    if (p.crashT > CFG.crashTime * 0.35) drawSprite(g, skin[1], carW, 0, carW * 0.2, 0, 0.9);
    g.restore();
    drawSprite(g, SPR.boom[fr], carW * 1.4, cx, y, 0);
  } else {
    const blink = p.invuln > 0 && Math.floor(G.t * 12) % 2 === 0;
    const skin = (SPR.skins && SPR.skins[playerSkin]) || SPR.cars[0];
    drawSprite(g, skin[lean], carW, cx, y, 0, blink ? 0.35 : 1);
  }
  // particles: tyre smoke / dirt
  if (dt && !p.crash && (p.skid > 0.3 || (p.offroad && sp > 0.15))) {
    for (let k = 0; k < 2; k++) particles.push({
      x: cx + (k ? 1 : -1) * carW * 0.38, y: y - carW * 0.04, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40,
      life: 0.6, r: carW * 0.06, c: p.offroad ? 'rgba(140,110,70,' : 'rgba(230,230,235,',
    });
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i]; q.life -= dt; if (q.life <= 0) { particles.splice(i, 1); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.r += dt * carW * 0.12;
    g.fillStyle = q.c + (q.life * 0.8).toFixed(2) + ')'; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.fill();
  }
  if (particles.length > 120) particles.splice(0, particles.length - 120);
}


function drawSpeedLines(g, W, H, sp) {
  g.save();
  g.strokeStyle = `rgba(255,255,255,${((sp - 0.7) * 0.7).toFixed(2)})`;
  g.lineWidth = 2;
  const n = 10;
  for (let i = 0; i < n; i++) {
    const y = H * (0.55 + (i / n) * 0.4);
    const len = 20 + (sp - 0.7) * 80;
    const side = i % 2 ? 1 : -1;
    const x = W / 2 + side * (W * 0.28 + (i * 13) % 80);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + side * len, y + 8); g.stroke();
  }
  g.restore();
}

function drawHintArrow(g, W, H, G, segs, base, N) {
  // Point at the next checkpoint gantry ahead of the camera.
  const start = base.index;
  let target = null;
  for (let n = 8; n < CAM.drawDist; n++) {
    const s = segs[(start + n) % N];
    if (s.gantry === 'cp' || s.gantry === 'start') { if (s.vis && s.p1.screen) { target = s; break; } }
  }
  g.save();
  const u = H / 540;
  if (target) {
    const x = target.p1.screen.x, y = target.p1.screen.y - 90 * u;
    const bob = Math.sin((G.t || 0) * 6) * 6;
    g.fillStyle = '#ffd23a';
    g.beginPath(); g.moveTo(x, y + bob + 18 * u); g.lineTo(x - 14 * u, y + bob); g.lineTo(x + 14 * u, y + bob); g.closePath(); g.fill();
    txt(g, 'CHECKPOINT', x, y + bob - 18 * u, 12 * u, '#ffd23a', 'center', 800);
  } else {
    txt(g, 'CHECKPOINT ▲', W / 2, 28 * u, 14 * u, '#ffd23a', 'center', 800);
  }
  g.restore();
}

function txt(g, s, x, y, size, color, align = 'left', weight = 900) {
  g.font = `${weight} ${size}px system-ui, Arial Black, sans-serif`;
  g.textAlign = align; g.textBaseline = 'top';
  g.lineWidth = Math.max(2, size / 7); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineJoin = 'round';
  g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
}

function heart(g, x, y, r, fill, stroke) {
  g.beginPath();
  g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
  g.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.lineWidth = Math.max(1.5, r * 0.25); g.strokeStyle = stroke; g.stroke();
}

// Lives (race only): one heart per life, empty outlines for lives already lost.
function drawLives(g, u, G) {
  const n = CFG.lives, r = 8 * u, step = 20 * u;
  const w = 88 * u + (n - 1) * step;
  g.fillStyle = 'rgba(16,10,40,.62)'; g.fillRect(10 * u, 90 * u, w, 26 * u);
  const low = G.lives <= 1;
  txt(g, 'LIVES', 18 * u, 96 * u, 11 * u, low ? '#ff8a8a' : '#7ff0ff', 'left', 800);
  for (let i = 0; i < n; i++) {
    const on = i < G.lives;
    heart(g, 70 * u + i * step, 104 * u, r, on ? (low && Math.floor(G.t * 4) % 2 ? '#ffffff' : '#ff3a5a') : null, on ? '#ffffff' : 'rgba(255,255,255,.35)');
  }
}

function drawHud(g, W, H, G, opts) {
  const u = H / 540;
  const p = G.p;
  const kmh = Math.round(p.speed / CFG.maxSpeed * CFG.kmh);
  // Original HUD: clock panel top-left, score/lap timing top-right, race standing bottom-left,
  // speed + gear bottom-centre.
  if (G.mode !== 'attract') {
    const tl = Math.ceil(G.timeLeft);
    const low = G.timeLeft < 10 && G.phase === 'drive';
    g.fillStyle = 'rgba(16,10,40,.62)'; g.fillRect(10 * u, 10 * u, 128 * u, 74 * u);
    g.fillStyle = (G.cpFlash > 0) ? '#ffd23a' : (low ? '#ff4a4a' : '#7ff0ff'); g.fillRect(10 * u, 10 * u, 6 * u, 74 * u);
    txt(g, 'CLOCK', 24 * u, 14 * u, 13 * u, '#7ff0ff', 'left', 800);
    txt(g, String(tl), 24 * u, 28 * u, 48 * u, low && Math.floor(G.t * 4) % 2 ? '#ff4a4a' : '#ffffff', 'left');
    txt(g, String(Math.floor(G.score)).padStart(6, '0') + ' PTS', W - 14 * u, 12 * u, 22 * u, '#fff', 'right');
    txt(g, 'HI ' + String(opts.highScore || 0).padStart(6, '0'), W - 14 * u, 38 * u, 12 * u, '#c9c4ff', 'right', 800);
    const lapT = G.phase === 'countdown' ? 0 : G.t - G.lapStart;
    txt(g, (G.mode === 'qualify' ? 'TRIAL ' : 'LAP ') + fmt(G.phase === 'drive' ? lapT : (G.lapTimes[G.lapTimes.length - 1] || 0)), W - 14 * u, 54 * u, 16 * u, '#ffd23a', 'right');
    txt(g, 'BEST ' + fmt(opts.bestLap), W - 14 * u, 74 * u, 12 * u, '#c9c4ff', 'right', 800);
    if (G.mode === 'race' && G.phase !== 'finish') drawLives(g, u, G);
    if (G.mode === 'qualify') {
      const rec = opts.bestLap;
      const cur = G.phase === 'countdown' ? 0 : G.raceTime;
      const last = G.lastSplit;
      const diff = last && last.diff != null ? last.diff : null;
      const n = G.cpTotal || 3, i = Math.min(n, (G.cpTimes && G.cpTimes.length) || 0);
      g.fillStyle = 'rgba(16,10,40,.62)'; g.fillRect(10 * u, 90 * u, 148 * u, 72 * u);
      txt(g, 'RECORD  ' + fmt(rec), 18 * u, 94 * u, 12 * u, '#c9c4ff', 'left', 800);
      txt(g, 'CURRENT ' + fmt(cur), 18 * u, 110 * u, 12 * u, '#fff', 'left', 800);
      const dc = diff == null ? '#c9c4ff' : diff <= 0 ? '#7ff0ff' : '#ff6a6a';
      txt(g, 'DIFF    ' + fmtDiff(diff), 18 * u, 126 * u, 12 * u, dc, 'left', 800);
      txt(g, 'CP ' + i + '/' + n + '   P1 ' + fmt(CFG.qualPar), 18 * u, 142 * u, 11 * u, '#ffd23a', 'left', 800);
    }
    if (G.mode === 'race') {
      const yb = H - (opts.touch ? 210 * u : 70 * u);
      txt(g, `P${position(G)}`, 14 * u, yb, 40 * u, '#ffd23a');
      txt(g, `of ${CFG.gridSize}   LAP ${currentLap(G)}/${CFG.laps}`, 14 * u, yb + 42 * u, 15 * u, '#fff', 'left', 800);
    }
  }
  // speed + gear: bottom-right on keyboard, under the score on touch (buttons own the bottom)
  if (G.mode !== 'attract') {
    const rx = opts.touch ? W / 2 + 80 * u : W - 14 * u;
    const ry = opts.touch ? 30 * u : H - 64 * u;
    g.fillStyle = 'rgba(16,10,40,.55)'; g.fillRect(rx - 160 * u, ry, 160 * u, 50 * u);
    txt(g, `${kmh}`, rx - 58 * u, ry + 4 * u, 36 * u, '#fff', 'right');
    txt(g, 'km/h', rx - 54 * u, ry + 26 * u, 12 * u, '#ffd23a', 'left', 800);
    const gearCol = p.gear === 'HI' ? '#7ff0ff' : '#ffd23a';
    txt(g, p.gear, rx - 8 * u, ry + 8 * u, 16 * u, gearCol, 'right');
    if (G.manualGears && p.gear === 'LO' && p.speed / CFG.maxSpeed > CFG.lo.top - 0.03 && Math.floor(G.t * 3) % 2) txt(g, 'SHIFT ▲', rx - 80 * u, ry - 22 * u, 16 * u, '#ff4a4a', 'center');
    // progress bar
    const bw = W * 0.36, bx = W / 2 - bw / 2, byy = 14 * u;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(bx, byy, bw, 6 * u);
    const tot = G.mode === 'qualify' ? G.L : G.L * CFG.laps;
    const pr = Math.max(0, Math.min(1, p.raceDist / tot));
    g.fillStyle = '#ffd23a'; g.fillRect(bx, byy, bw * pr, 6 * u);
    const ticks = G.mode === 'qualify' ? (G.cpTotal || 3) : CFG.laps * CFG.cpFracs.length;
    for (let k = 1; k < ticks; k++) { g.fillStyle = '#fff'; g.fillRect(bx + bw * k / ticks - 1, byy - 2 * u, 2, 10 * u); }
  }
  // countdown lights
  if (G.phase === 'countdown') {
    const lit = 3 - Math.max(0, Math.ceil(G.countdown - 0.6));
    for (let k = 0; k < 4; k++) {
      const on = k < 3 ? k < lit : false;
      g.fillStyle = '#111'; g.beginPath(); g.arc(W / 2 + (k - 1.5) * 50 * u, H * 0.32, 20 * u, 0, 7); g.fill();
      g.fillStyle = k < 3 ? (on ? '#ff3030' : '#3a1010') : '#103a10';
      g.beginPath(); g.arc(W / 2 + (k - 1.5) * 50 * u, H * 0.32, 15 * u, 0, 7); g.fill();
    }
  }
  if (G.restartAt != null) { // out of lives: fade to black until the race restarts
    const left = G.restartAt - G.t;
    const a2 = Math.max(0, Math.min(0.85, (1.3 - left) / 1.3 * 0.85));
    g.fillStyle = `rgba(0,0,0,${a2.toFixed(3)})`; g.fillRect(0, 0, W, H);
  }
  if (G.msg && G.t < G.msg.until) {
    txt(g, G.msg.text, W / 2, H * 0.4, 44 * u, '#ffd23a', 'center');
    if (G.msg.sub) txt(g, G.msg.sub, W / 2, H * 0.4 + 50 * u, 20 * u, '#fff', 'center', 800);
  }
  if (opts.fps) txt(g, `${opts.fps.toFixed(0)} fps`, W / 2, H - 20 * u, 11 * u, '#fff', 'center', 600);
}
