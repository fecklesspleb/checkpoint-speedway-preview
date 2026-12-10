import { gameTitleParts } from './config.js';
import { sprImg, texImg, skyImg } from './art.js';
import { SKINS } from './skins.js';
// Billboards, cars, props and fallback scenery are drawn in code.
// Roadside plants and some rocks use CC0 sprites/textures when loadArt() has run.
// w = world width in road units; hard = crash on contact.
export const SPR = {};

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function stamp(img, W, H, filter) {
  if (!img) return null;
  const [c, g] = mk(W, H);
  if (filter) g.filter = filter;
  const s = Math.min(W / img.width, H / img.height);
  const dw = img.width * s, dh = img.height * s;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, (W - dw) / 2, H - dh, dw, dh);
  g.filter = 'none';
  return c;
}
function textured(base, kind, alpha, tint) {
  const img = texImg(kind);
  if (!img || !base) return base;
  const g = base.getContext('2d');
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = alpha == null ? 0.5 : alpha;
  g.drawImage(img, 0, 0, base.width, base.height);
  g.restore();
  if (tint) { g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.3; g.fillStyle = tint; g.fillRect(0, 0, base.width, base.height); g.restore(); }
  return base;
}
function withSnow(c) {
  if (!c) return c;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,.82)';
  const w = c.width, h = c.height;
  [[0.5, 0.18, 0.22], [0.32, 0.28, 0.14], [0.68, 0.26, 0.14], [0.5, 0.08, 0.12]].forEach(([x, y, r]) => {
    g.beginPath(); g.ellipse(w * x, h * y, w * r, h * r * 0.45, 0, 0, 7); g.fill();
  });
  return c;
}

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// Billboard layout (canvas px, 320x220). The lit panel is x 10..310, y 10..130; the accent bar sits at y 98..106.
// Text must stay inside BOARD_FIT (panel inset by a margin that also covers the outline stroke).
export const BOARD = { panel: { x0: 10, y0: 10, x1: 310, y1: 130 } };
export const BOARD_FIT = {
  x0: 18, x1: 302,                 // safe horizontal band for any text (incl. stroke)
  main: { y0: 14, y1: 96, maxPx: 46, minPx: 22, stroke: 6 },   // headline area, above the accent bar
  sub: { y0: 108, y1: 128, maxPx: 18, minPx: 10, stroke: 0 },  // sub line, below the accent bar
};
const MAIN_FONT = (px) => `900 ${px}px system-ui, Arial Black, sans-serif`;
const SUB_FONT = (px) => `800 ${px}px system-ui, sans-serif`;

// Measured ink extents of a centred string at cx (uses the real font on this machine, so no platform can overflow).
function inkExtent(g, text, cx, stroke) {
  const m = g.measureText(text);
  const l = m.actualBoundingBoxLeft != null ? m.actualBoundingBoxLeft : m.width / 2;
  const r = m.actualBoundingBoxRight != null ? m.actualBoundingBoxRight : m.width / 2;
  const half = stroke / 2; // lineWidth grows the outline by half the width on each side
  return { x0: cx - Math.max(l, m.width / 2) - half, x1: cx + Math.max(r, m.width / 2) + half };
}

// Largest font size (<= maxPx) at which every line fits the safe band; returns { size, lines } or null if it cannot.
function fitLines(g, lines, fontOf, spec, cx) {
  const maxW = BOARD_FIT.x1 - BOARD_FIT.x0;
  for (let px = spec.maxPx; px >= spec.minPx; px--) {
    g.font = fontOf(px);
    if (lines.every((t) => { const e = inkExtent(g, t, cx, spec.stroke); return e.x1 - e.x0 <= maxW; })) return { size: px, lines };
  }
  return null;
}

// Wrap on spaces into at most two lines, trying each split and keeping the one that allows the largest font.
function bestWrap(g, text, fontOf, spec, cx) {
  const w = text.split(' ');
  let best = null;
  for (let k = 1; k < w.length; k++) {
    const f = fitLines(g, [w.slice(0, k).join(' '), w.slice(k).join(' ')], fontOf, spec, cx);
    if (f && (!best || f.size > best.size)) best = f;
  }
  return best;
}

// Choose single line (shrunk down to 30 px) first; wrap to two lines only when a single line would be smaller than that.
function layoutMain(g, text, cx) {
  const spec = BOARD_FIT.main;
  const one = fitLines(g, [text], MAIN_FONT, { ...spec, minPx: 30 }, cx);
  if (one) return one;
  const two = text.includes(' ') ? bestWrap(g, text, MAIN_FONT, { ...spec, maxPx: 36, minPx: 18 }, cx) : null;
  if (two) return two;
  return fitLines(g, [text], MAIN_FONT, { ...spec, minPx: 10 }, cx) || { size: 10, lines: [text] };
}

function billboard(text, sub, bg, fg, accent, noText) {
  const [c, g] = mk(320, 220);
  g.fillStyle = '#3a3036';
  g.fillRect(60, 120, 16, 100); g.fillRect(244, 120, 16, 100);
  g.fillStyle = '#241c22'; g.fillRect(56, 118, 208, 6);
  g.fillStyle = '#1a1418'; rr(g, 4, 4, 312, 132, 10); g.fill();
  const grd = g.createLinearGradient(0, 10, 0, 130); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
  g.fillStyle = grd; rr(g, 10, 10, 300, 120, 8); g.fill();
  g.fillStyle = accent; g.fillRect(10, 98, 300, 8);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const cx = 160;
  const main = layoutMain(g, text, cx);
  const subFit = fitLines(g, [sub], SUB_FONT, BOARD_FIT.sub, cx) || { size: BOARD_FIT.sub.minPx, lines: [sub] };
  const fit = { main, sub: subFit, boxes: [] };
  // headline: 1 or 2 lines centred in the area above the accent bar
  const my0 = BOARD_FIT.main.y0, my1 = BOARD_FIT.main.y1;
  g.font = MAIN_FONT(main.size);
  const lineH = main.lines.length > 1 ? main.size * 1.02 : 0;
  const midY = (my0 + my1) / 2;
  main.lines.forEach((t, i) => {
    const y = midY + (i - (main.lines.length - 1) / 2) * lineH;
    const e = inkExtent(g, t, cx, BOARD_FIT.main.stroke);
    fit.boxes.push({ text: t, role: 'main', x0: e.x0, x1: e.x1, y0: y - main.size * 0.55, y1: y + main.size * 0.55, size: main.size });
    if (noText) return;
    g.fillStyle = fg; g.lineWidth = BOARD_FIT.main.stroke; g.lineJoin = 'round'; g.miterLimit = 2; g.strokeStyle = 'rgba(0,0,0,.45)'; // round joins: the default miter join throws spikes past the panel on sharp letters
    g.strokeText(t, cx, y); g.fillText(t, cx, y);
  });
  g.font = SUB_FONT(subFit.size);
  const se = inkExtent(g, sub, cx, 0);
  fit.boxes.push({ text: sub, role: 'sub', x0: se.x0, x1: se.x1, y0: 118 - subFit.size * 0.55, y1: 118 + subFit.size * 0.55, size: subFit.size });
  if (!noText) { g.fillStyle = '#fff'; g.fillText(sub, cx, 118); }
  c.__fit = fit;
  c.__spec = { text, sub, bg, fg, accent };
  return c;
}
// Rebuilds a board without any text, for the pixel audit below.
export function boardBlank(spec) { return billboard(spec.text, spec.sub, spec.bg, spec.fg, spec.accent, true); }

function palm() {
  const [c, g] = mk(200, 360);
  g.strokeStyle = '#6b4a2a'; g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath(); g.moveTo(100, 356); g.quadraticCurveTo(80, 220, 112, 92); g.stroke();
  g.strokeStyle = '#8a6438'; g.lineWidth = 4;
  for (let y = 340; y > 100; y -= 18) { g.beginPath(); g.moveTo(88, y); g.lineTo(108, y - 4); g.stroke(); }
  const leaf = (a, len, col) => {
    g.save(); g.translate(112, 92); g.rotate(a);
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.5, -32, len, 14); g.quadraticCurveTo(len * 0.5, -8, 0, 0); g.fill(); g.restore();
  };
  const angs = [-2.9, -2.3, -1.7, -1.1, -0.5, 0.1, 0.6, -3.5];
  angs.forEach((a, i) => leaf(a, 92 + (i % 3) * 8, i % 2 ? '#1f7a3e' : '#2d9a4e'));
  g.fillStyle = '#5a3a1e'; g.beginPath(); g.arc(108, 98, 9, 0, 7); g.arc(120, 102, 8, 0, 7); g.fill();
  return c;
}

function bush() {
  const [c, g] = mk(200, 110);
  const cols = ['#1d6b34', '#2a8a44', '#3aa455'];
  [[40, 80, 38], [100, 62, 50], [160, 82, 38], [70, 78, 34], [130, 76, 36]].forEach(([x, y, r], i) => {
    g.fillStyle = cols[i % 3]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  });
  g.fillStyle = '#e8577a'; [[60, 60], [118, 40], [150, 70], [92, 74]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); });
  return c;
}

function rock() {
  const [c, g] = mk(200, 130);
  g.fillStyle = '#7d6a66';
  g.beginPath(); g.moveTo(10, 128); g.lineTo(30, 50); g.lineTo(80, 14); g.lineTo(140, 24); g.lineTo(186, 80); g.lineTo(194, 128); g.closePath(); g.fill();
  g.fillStyle = '#9b8781'; g.beginPath(); g.moveTo(40, 60); g.lineTo(80, 22); g.lineTo(120, 30); g.lineTo(90, 70); g.closePath(); g.fill();
  g.fillStyle = '#5a4a48'; g.beginPath(); g.moveTo(140, 128); g.lineTo(186, 84); g.lineTo(194, 128); g.closePath(); g.fill();
  return c;
}


function building() {
  const [c, g] = mk(260, 420);
  const grd = g.createLinearGradient(0, 0, 0, 420); grd.addColorStop(0, '#2a2060'); grd.addColorStop(1, '#14103a');
  g.fillStyle = grd; g.fillRect(20, 30, 220, 390);
  g.fillStyle = '#ff3fa0'; g.fillRect(20, 30, 220, 8);
  const r = mulberry(5);
  for (let y = 56; y < 400; y += 30) for (let x = 36; x < 226; x += 30) {
    g.fillStyle = r() < 0.6 ? (r() < 0.5 ? '#ffd27a' : '#7fe8ff') : '#251c55'; g.fillRect(x, y, 16, 16);
  }
  g.fillStyle = '#7ff0ff'; g.shadowColor = '#7ff0ff'; g.shadowBlur = 12; g.fillRect(110, 4, 40, 6); g.shadowBlur = 0;
  return c;
}
function bollard() {
  const [c, g] = mk(70, 130);
  g.fillStyle = '#e0d040'; rr(g, 12, 10, 46, 118, 10); g.fill();
  g.fillStyle = '#222'; for (let y = 28; y < 120; y += 36) g.fillRect(12, y, 46, 14);
  return c;
}
function cone() {
  const [c, g] = mk(90, 110);
  g.fillStyle = '#ff6a1a'; g.beginPath(); g.moveTo(45, 6); g.lineTo(80, 100); g.lineTo(10, 100); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(37, 34); g.lineTo(53, 34); g.lineTo(60, 58); g.lineTo(30, 58); g.closePath(); g.fill();
  g.fillStyle = '#1a1a1a'; g.fillRect(4, 98, 82, 10);
  return c;
}
function barrel() {
  const [c, g] = mk(110, 140);
  g.fillStyle = '#d8402a'; rr(g, 10, 8, 90, 126, 14); g.fill();
  g.fillStyle = '#f4f4f4'; g.fillRect(10, 40, 90, 18); g.fillRect(10, 88, 90, 18);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(70, 8, 30, 126);
  return c;
}
function roadsign() {
  const [c, g] = mk(120, 220);
  g.fillStyle = '#9a9aa4'; g.fillRect(54, 90, 12, 130);
  g.save(); g.translate(60, 60); g.rotate(Math.PI / 4);
  g.fillStyle = '#ffd23a'; g.fillRect(-40, -40, 80, 80); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(-36, -36, 72, 72);
  g.restore();
  g.fillStyle = '#111'; g.beginPath(); g.moveTo(40, 64); g.lineTo(62, 40); g.lineTo(62, 54); g.lineTo(80, 54); g.lineTo(80, 74); g.lineTo(62, 74); g.lineTo(62, 88); g.closePath(); g.fill();
  return c;
}
function cactus() {
  const [c, g] = mk(180, 340);
  g.fillStyle = '#3a8a4a';
  rr(g, 70, 20, 44, 318, 20); g.fill();
  rr(g, 14, 120, 30, 100, 14); g.fill(); rr(g, 14, 196, 84, 30, 14); g.fill();
  rr(g, 138, 80, 30, 110, 14); g.fill(); rr(g, 86, 164, 80, 30, 14); g.fill();
  g.fillStyle = '#2a6a38'; g.fillRect(96, 20, 6, 318);
  g.fillStyle = '#e8d8b8'; for (let y = 40; y < 320; y += 24) { g.fillRect(76, y, 4, 2); g.fillRect(106, y + 8, 4, 2); }
  return c;
}
function deadtree() {
  const [c, g] = mk(200, 320);
  g.strokeStyle = '#4a3a30'; g.lineCap = 'round';
  const br = (x, y, x2, y2, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); };
  br(100, 318, 100, 140, 18); br(100, 190, 40, 100, 10); br(100, 150, 160, 60, 10); br(100, 120, 90, 20, 8); br(60, 130, 30, 80, 6); br(140, 100, 176, 80, 6);
  return c;
}
function tumble() {
  const [c, g] = mk(160, 120);
  g.strokeStyle = '#a08050'; g.lineWidth = 3;
  const r = mulberry(9);
  for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(80 + (r() - 0.5) * 20, 66 + (r() - 0.5) * 16, 20 + r() * 34, r() * 6, r() * 6 + 3); g.stroke(); }
  return c;
}
function redrock() {
  const [c, g] = mk(220, 190);
  g.fillStyle = '#b8502a';
  g.beginPath(); g.moveTo(8, 188); g.lineTo(22, 70); g.lineTo(70, 66); g.lineTo(84, 12); g.lineTo(150, 12); g.lineTo(160, 80); g.lineTo(210, 100); g.lineTo(214, 188); g.closePath(); g.fill();
  g.fillStyle = '#d8703a'; g.fillRect(84, 12, 66, 20); g.fillRect(22, 70, 48, 14);
  g.fillStyle = '#8a3a1e'; g.fillRect(150, 90, 62, 98); g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 40; y < 188; y += 28) g.fillRect(8, y, 206, 4);
  return c;
}
function pine(snow = true) {
  const [c, g] = mk(200, 380);
  g.fillStyle = '#5a3a20'; g.fillRect(90, 300, 20, 78);
  const tier = (y, w, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(100, y - 90); g.lineTo(100 + w, y); g.lineTo(100 - w, y); g.closePath(); g.fill(); };
  tier(140, 56, '#1e5a3a'); tier(210, 72, '#256a44'); tier(290, 90, '#2d7a50');
  if (snow) {
    g.fillStyle = '#f4f8ff'; g.beginPath(); g.moveTo(100, 50); g.lineTo(122, 88); g.lineTo(78, 88); g.closePath(); g.fill();
    g.fillRect(56, 196, 40, 10); g.fillRect(110, 270, 56, 10);
  }
  return c;
}
function snowbush() {
  const [c, g] = mk(200, 100);
  [[40, 74, 34], [100, 56, 46], [160, 76, 34]].forEach(([x, y, r]) => { g.fillStyle = '#f4f8ff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#c8d8ec'; g.beginPath(); g.arc(x + 6, y + 8, r * 0.7, 0, 7); g.fill(); });
  return c;
}
function snowrock() {
  const [c, g] = mk(200, 130);
  g.fillStyle = '#6a7894';
  g.beginPath(); g.moveTo(10, 128); g.lineTo(34, 54); g.lineTo(84, 16); g.lineTo(140, 26); g.lineTo(184, 80); g.lineTo(194, 128); g.closePath(); g.fill();
  g.fillStyle = '#f4f8ff'; g.beginPath(); g.moveTo(34, 54); g.lineTo(84, 16); g.lineTo(140, 26); g.lineTo(120, 50); g.lineTo(80, 44); g.closePath(); g.fill();
  return c;
}
function crystal() {
  const [c, g] = mk(180, 260);
  const shard = (x, w, h, col, col2) => {
    const gr = g.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, col); gr.addColorStop(1, col2);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, 258 - h); g.lineTo(x + w, 250 - h * 0.2); g.lineTo(x + w * 0.7, 258); g.lineTo(x - w * 0.7, 258); g.lineTo(x - w, 250 - h * 0.2); g.closePath(); g.fill();
  };
  g.shadowColor = '#7ff0ff'; g.shadowBlur = 14;
  shard(60, 30, 150, '#7ff0ff', '#2a8aff'); shard(110, 36, 230, '#b08aff', '#5a3ad8'); shard(150, 22, 110, '#7ff0ff', '#2a8aff');
  g.shadowBlur = 0;
  return c;
}
function lavarock() {
  const [c, g] = mk(220, 150);
  g.fillStyle = '#2a2230';
  g.beginPath(); g.moveTo(8, 148); g.lineTo(30, 60); g.lineTo(90, 14); g.lineTo(150, 30); g.lineTo(204, 90); g.lineTo(212, 148); g.closePath(); g.fill();
  g.strokeStyle = '#ff6a1a'; g.lineWidth = 4; g.shadowColor = '#ff6a1a'; g.shadowBlur = 10;
  g.beginPath(); g.moveTo(60, 148); g.lineTo(80, 90); g.lineTo(110, 70); g.lineTo(130, 110); g.lineTo(150, 148); g.stroke();
  g.shadowBlur = 0;
  return c;
}

function post() {
  const [c, g] = mk(60, 420);
  g.fillStyle = '#d8d8e0'; g.fillRect(14, 0, 32, 420);
  g.fillStyle = '#e8323a'; for (let y = 0; y < 420; y += 60) g.fillRect(14, y, 32, 30);
  return c;
}

function lamp() {
  const [c, g] = mk(80, 400);
  g.fillStyle = '#c9c4cf'; g.fillRect(36, 40, 8, 360);
  g.fillRect(20, 34, 40, 10);
  g.fillStyle = '#fff6c8'; g.shadowColor = '#ffe680'; g.shadowBlur = 18; g.fillRect(14, 42, 52, 8); g.shadowBlur = 0;
  g.fillStyle = '#8f8a96'; g.fillRect(30, 380, 20, 20);
  return c;
}

// Original open-wheel racer seen from behind. lean: -1 left, 0, 1 right.
function car(body, trim, lean, player) {
  const W = 220, Hh = 120;
  const [c, g] = mk(W, Hh);
  g.save();
  g.translate(W / 2, Hh);
  g.transform(1, 0, lean * -0.18, 1, 0, 0);
  // shadow
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, -6, 104, 10, 0, 0, 7); g.fill();
  // rear tyres
  g.fillStyle = '#16161a';
  rr(g, -104, -62, 46, 58, 8); g.fill(); rr(g, 58, -62, 46, 58, 8); g.fill();
  g.fillStyle = '#2c2c34'; for (let y = -56; y < -8; y += 9) { g.fillRect(-100, y, 38, 3); g.fillRect(62, y, 38, 3); }
  // body / engine cover
  g.fillStyle = body;
  g.beginPath(); g.moveTo(-56, -14); g.lineTo(-44, -66); g.lineTo(44, -66); g.lineTo(56, -14); g.closePath(); g.fill();
  g.fillStyle = trim; g.fillRect(-10, -66, 20, 52);
  // cockpit + helmet
  g.fillStyle = '#101014'; g.beginPath(); g.ellipse(0, -70, 22, 10, 0, 0, 7); g.fill();
  g.fillStyle = player ? '#ffd43a' : '#f4f4f4'; g.beginPath(); g.arc(0, -78, 13, Math.PI, 0); g.fill();
  g.fillStyle = '#222'; g.fillRect(-12, -80, 24, 4);
  // rear wing
  g.fillStyle = '#1b1b22'; g.fillRect(-6, -98, 4, 30); g.fillRect(2, -98, 4, 30);
  g.fillStyle = body; rr(g, -84, -110, 168, 18, 4); g.fill();
  g.fillStyle = trim; g.fillRect(-84, -104, 168, 5);
  g.fillStyle = '#1b1b22'; g.fillRect(-88, -114, 8, 28); g.fillRect(80, -114, 8, 28);
  // tail light + diffuser
  g.fillStyle = '#ff3b3b'; g.shadowColor = '#ff2020'; g.shadowBlur = 8; g.fillRect(-8, -24, 16, 8); g.shadowBlur = 0;
  g.fillStyle = '#26262e'; g.fillRect(-50, -12, 100, 8);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-40, -62, 18, 40);
  g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(-50, -64, 100, 6);
  g.restore();
  return c;
}

function explosion(frame, n) {
  const [c, g] = mk(260, 220);
  const p = frame / (n - 1);
  const r = 30 + p * 90;
  const rnd = mulberry(frame * 77 + 3);
  g.globalAlpha = 1 - p * 0.8;
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r * 0.7;
    const x = 130 + Math.cos(a) * d, y = 150 - Math.abs(Math.sin(a)) * d - p * 40;
    const rr2 = r * (0.3 + rnd() * 0.35);
    const grd = g.createRadialGradient(x, y, 0, x, y, rr2);
    grd.addColorStop(0, p < 0.5 ? '#fff6b0' : '#ffb347');
    grd.addColorStop(0.5, p < 0.6 ? '#ff7a1a' : '#9a3a1a');
    grd.addColorStop(1, 'rgba(60,30,30,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, rr2, 0, 7); g.fill();
  }
  g.fillStyle = '#222';
  for (let i = 0; i < 10; i++) {
    const a = rnd() * Math.PI * 2, d = 20 + p * 110 * rnd();
    g.fillRect(130 + Math.cos(a) * d, 150 - Math.abs(Math.sin(a)) * d, 8, 6);
  }
  return c;
}

export function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function maple() {
  const [c, g] = mk(220, 380);
  g.fillStyle = '#4a2e1a'; g.fillRect(94, 250, 32, 128);
  g.fillStyle = '#6a4224'; g.fillRect(94, 250, 10, 128);
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  [[110, 190, 78, '#a8321a'], [60, 170, 52, '#c8481c'], [162, 168, 54, '#d8641c'], [110, 110, 66, '#e0801f'], [74, 98, 40, '#c8481c'], [150, 96, 42, '#e8a22a']]
    .forEach(([x, y, r, col]) => blob(x, y, r, col));
  g.fillStyle = 'rgba(255,230,140,.35)'; [[96, 92, 26], [140, 130, 20], [70, 170, 18]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
  return c;
}
function birch() {
  const [c, g] = mk(160, 380);
  g.fillStyle = '#ece8dc'; g.fillRect(66, 140, 26, 238);
  g.fillStyle = '#2a2622'; [[70, 180, 14], [76, 230, 10], [68, 280, 16], [78, 330, 10]].forEach(([x, y, w]) => g.fillRect(x, y, w, 5));
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(84, 140, 8, 238);
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  [[80, 120, 56, '#e8c838'], [40, 150, 34, '#d8ae2a'], [122, 148, 36, '#f0d850'], [82, 70, 38, '#f2dc60']].forEach(([x, y, r, col]) => blob(x, y, r, col));
  return c;
}
function fern() {
  const [c, g] = mk(200, 110);
  const cols = ['#5a6a1e', '#7a7a22', '#9a8a2a'];
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + (i / 8) * Math.PI, x = 100 + Math.cos(a) * 74, y = 100 + Math.sin(a) * 84;
    g.strokeStyle = cols[i % 3]; g.lineWidth = 12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(100, 104); g.quadraticCurveTo(100 + Math.cos(a) * 30, 100 + Math.sin(a) * 90, x, y); g.stroke();
  }
  g.fillStyle = '#e0701c'; [[58, 80], [142, 74], [100, 90]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 16, 20, 0, 0, 7); g.fill(); });
  g.strokeStyle = '#4a6a1e'; g.lineWidth = 4; [[58, 62, 58, 54], [142, 56, 142, 48], [100, 72, 100, 64]].forEach(([a, b, x, y]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); });
  return c;
}
function mossrock() {
  const [c, g] = mk(220, 170);
  g.fillStyle = '#6a6860'; g.beginPath(); g.moveTo(8, 168); g.lineTo(26, 74); g.lineTo(84, 24); g.lineTo(150, 36); g.lineTo(206, 92); g.lineTo(214, 168); g.closePath(); g.fill();
  g.fillStyle = '#4a4842'; g.beginPath(); g.moveTo(130, 40); g.lineTo(206, 92); g.lineTo(214, 168); g.lineTo(120, 168); g.closePath(); g.fill();
  g.fillStyle = '#5c7a2a'; g.beginPath(); g.moveTo(26, 74); g.lineTo(84, 24); g.lineTo(150, 36); g.lineTo(170, 62); g.lineTo(110, 52); g.lineTo(70, 84); g.lineTo(40, 100); g.closePath(); g.fill();
  g.fillStyle = '#8aa23a'; g.fillRect(70, 34, 40, 8);
  return c;
}
function logpile() {
  const [c, g] = mk(240, 170);
  const log = (x, y, w, h) => {
    g.fillStyle = '#6a4224'; rr(g, x, y, w, h, h / 2); g.fill();
    g.fillStyle = '#8a5a30'; rr(g, x, y, w, h * 0.42, h / 2); g.fill();
    g.fillStyle = '#d8b070'; g.beginPath(); g.ellipse(x + w - h / 2, y + h / 2, h / 2.6, h / 2 - 2, 0, 0, 7); g.fill();
    g.strokeStyle = '#9a6a38'; g.lineWidth = 2; g.beginPath(); g.ellipse(x + w - h / 2, y + h / 2, h / 6, h / 4, 0, 0, 7); g.stroke();
  };
  log(10, 124, 220, 40); log(26, 84, 200, 40); log(44, 44, 160, 40);
  g.fillStyle = '#e8c838'; g.fillRect(104, 8, 32, 34); g.fillStyle = '#2a2622'; g.fillRect(114, 14, 4, 22); g.fillRect(122, 14, 4, 22);
  return c;
}
export const CAR_COLORS = [
  ['#e8323a', '#ffffff'], // player
  ['#2f6fe0', '#ffd23a'], ['#f2c21b', '#1a1a1a'], ['#2fb36a', '#ffffff'], ['#9b4fe0', '#ff9ad5'],
  ['#ff8a1f', '#1a1a1a'], ['#1fc4d6', '#ffffff'], ['#f0f0f0', '#e8323a'], ['#5a5a66', '#ffd23a'],
];

export function buildSprites() {
  const def = (k, canvas, w, hard) => { SPR[k] = { c: canvas, w, hard }; };
  def('bb_cola', billboard('BOLT COLA', 'FIZZ AT FULL THROTTLE', ['#d8282f', '#8a1018'], '#fff', '#ffd23a'), 1900, true);
  def('bb_motel', billboard('SUNSET INN', 'VACANCY • NEXT EXIT', ['#2b2f7a', '#141640'], '#ffc46b', '#f76b8a'), 1900, true);
  def('bb_tacos', billboard('TURBO TACOS', 'FAST FOOD, FASTER', ['#ffb72b', '#e07010'], '#3a1606', '#2fb36a'), 1900, true);
  def('bb_faster', billboard('GO FASTER!', 'BRAKE LATER', ['#1d1d24', '#000'], '#ffd23a', '#e8323a'), 1900, true);
  // bb_title shows GAME_TITLE (line 1 / line 2). Internal id only; not a public name.
  const titleParts = gameTitleParts();
  def('bb_title', billboard(titleParts.line1, titleParts.line2 || titleParts.line1, ['#5a1a8a', '#1e0a3a'], '#7ff0ff', '#ffd23a'), 1900, true);
  def('bb_surf', billboard('SURF & TURF', 'COAST HIGHWAY 9', ['#1fc4d6', '#0a6a8a'], '#fff', '#ffd23a'), 1900, true);
  def('bb_radio', billboard('RADIO 88.8', 'ROCK THE COAST', ['#2fb36a', '#0d5a32'], '#fff', '#ffd23a'), 1900, true);
  def('bb_donut', billboard('DONUT STOP', 'MILE 12', ['#ff9ad5', '#c94a8a'], '#3a1020', '#fff'), 1900, true);
  def('palm', palm(), 900, true);
  def('bush', stamp(sprImg('bush_a'), 200, 110) || bush(), 1000, false);
  def('rock', textured(rock(), 'rock', 0.55, '#8a7a74'), 1000, true);
  def('lamp', lamp(), 240, true);
  def('post', post(), 200, true);
  def('building', building(), 2400, true);
  def('bollard', bollard(), 240, true);
  def('cone', cone(), 280, true);
  def('barrel', barrel(), 380, true);
  def('roadsign', roadsign(), 320, true);
  def('cactus', cactus(), 700, true);
  def('deadtree', stamp(sprImg('dead'), 200, 360) || deadtree(), 800, true);
  def('tumble', tumble(), 900, false);
  def('redrock', textured(redrock(), 'rock', 0.45, '#c86030'), 1100, true);
  def('pine', withSnow(stamp(sprImg('tree_a'), 220, 400, 'hue-rotate(18deg) saturate(0.85)') || pine()), 1000, true);
  def('snowbush', stamp(sprImg('bush_b'), 200, 110, 'saturate(0.35) brightness(1.4)') || snowbush(), 1000, false);
  def('snowrock', withSnow(textured(snowrock(), 'rock', 0.4, '#d0e4f4')), 1000, true);
  def('crystal', crystal(), 800, true);
  def('lavarock', textured(lavarock(), 'rock', 0.4, '#c04020'), 1100, true);
  def('fir', stamp(sprImg('tree_a'), 220, 400, 'hue-rotate(28deg) saturate(0.9)') || pine(false), 1000, true);
  def('maple', stamp(sprImg('tree_c'), 220, 380, 'hue-rotate(-40deg) saturate(1.5)') || maple(), 1000, true);
  def('birch', stamp(sprImg('tree_b'), 200, 360, 'saturate(0.65) brightness(1.12)') || birch(), 760, true);
  def('fern', stamp(sprImg('bush_c'), 200, 120, 'hue-rotate(-8deg) saturate(1.2)') || fern(), 1000, false);
  def('mossrock', textured(mossrock(), 'rock', 0.5, '#4a7a38'), 1000, true);
  def('logpile', logpile(), 1100, true);
  const bb = (k, t, sub, bg, fg, ac) => def(k, billboard(t, sub, bg, fg, ac), 1900, true);
  bb('bb_noodle', 'NEON NOODLES', 'OPEN ALL NIGHT', ['#ff3fa0', '#7a1a5a'], '#fff', '#7ff0ff');
  bb('bb_ferry', 'BAY FERRY', 'LAST BOAT 11:40', ['#1f6ad6', '#0a2a6a'], '#fff', '#ffd23a');
  bb('bb_lotto', 'LUCKY LANTERN', 'SPIN TO WIN', ['#d8282f', '#6a0a14'], '#ffe27a', '#fff');
  bb('bb_harbor', 'HARBOR LIGHTS', 'PIER 7 · FRESH CATCH', ['#12304a', '#06121e'], '#7ff0ff', '#ff3fa0');
  bb('bb_neon', 'GLIMMER BAY', 'CITY OF LIGHTS', ['#3a1a8a', '#12083a'], '#ff9ad5', '#7ff0ff');
  bb('bb_arcade', 'PIXEL PALACE', 'FREE PLAY TONIGHT', ['#2fb36a', '#0a3a22'], '#fff', '#ffd23a');
  bb('bb_diner', 'DUSTY SPUR DINER', 'PIE · COFFEE · GAS', ['#d8802a', '#7a3a0a'], '#fff4d8', '#e8323a');
  bb('bb_camp', 'CACTUS CAMP', 'SHADE 2 MILES', ['#2f8a4a', '#0d3a22'], '#fff', '#ffd23a');
  bb('bb_tours', 'CANYON JEEP TOURS', 'BOOK AT THE FORK', ['#c8442a', '#5a1a0a'], '#ffe9c0', '#fff');
  bb('bb_water', 'WATER 5 MILES', 'FILL UP · COOL DOWN', ['#1fa4d6', '#0a4a6a'], '#fff', '#ffd23a');
  bb('bb_jerky', 'RIDGE RUNNER JERKY', 'SNACK AT SPEED', ['#6a3a1e', '#2a1408'], '#ffd9a0', '#e8323a');
  bb('bb_chalet', 'PINE LODGE', 'HOT SOUP · WARM BEDS', ['#7a3a1e', '#2a1408'], '#ffe9c0', '#2fb36a');
  bb('bb_fuel', 'SNOWMELT FUEL', 'LAST STOP BEFORE THE PASS', ['#1f6ad6', '#0a2a6a'], '#fff', '#ffd23a');
  bb('bb_cocoa', 'COCOA CORNER', 'EXTRA MARSHMALLOWS', ['#8a4a2a', '#3a1a0a'], '#fff', '#ff9ad5');
  bb('bb_chains', 'CHAINS REQUIRED', 'NEXT 12 MILES', ['#e8323a', '#6a0a14'], '#fff', '#fff');
  bb('bb_lift', 'SKY LIFT', 'LIFT TICKETS 24H', ['#3a7ae8', '#12286a'], '#fff', '#ffd23a');
  bb('bb_finals', 'CROWN CUP FINALS', 'TONIGHT · CINDER', ['#5a1a8a', '#1e0a3a'], '#7ff0ff', '#ffd23a');
  bb('bb_gas', 'LAST CHANCE GAS', 'NO STOPS AFTER THIS', ['#2a2230', '#08060a'], '#ffb347', '#ff3a1a');
  bb('bb_moon', 'MOON MOTEL', 'ROOMS WITH A VIEW', ['#2a2a6a', '#0a0a2a'], '#fff2a8', '#7ff0ff');
  bb('bb_charge', 'ZIP CHARGE', 'FAST POWER', ['#0a6a7a', '#02242a'], '#7ff0ff', '#ffd23a');
  bb('bb_zap', 'SPARK SODA', 'TASTE THE SPARK', ['#d8a02a', '#5a3a08'], '#2a1a08', '#e8323a');
  bb('bb_cider', 'HOLLOW CIDER', 'PRESSED FRESH DAILY', ['#c8481c', '#6a1e08'], '#fff', '#ffd23a');
  bb('bb_inn', 'LEAF TURNER INN', 'ROOMS · HOT CIDER', ['#4a2e1a', '#1e1008'], '#ffd9a0', '#e0801f');
  bb('bb_sawmill', 'OLD ELM SAWMILL', 'FIREWOOD · PLANKS · KINDLING', ['#2d6a3a', '#0d2a16'], '#fff', '#ffd23a');
  bb('bb_hay', 'HAY RIDES', 'PUMPKINS 2 MILES', ['#e8a22a', '#8a4a08'], '#2a1408', '#fff');
  bb('bb_ranger', 'RANGER STATION', 'WATCH FOR FALLEN LIMBS', ['#2a4a2a', '#0a1a0a'], '#e8f0d0', '#ffd23a');
  bb('bb_maplecup', 'MAPLE CUP · ROUND 6', 'GATES OPEN AT DAWN', ['#a8321a', '#3a0a08'], '#ffe9c0', '#7ff0ff');

  SPR.cars = CAR_COLORS.map(([b, t], i) => [-1, 0, 1].map((lean) => car(b, t, lean, i === 0)));
  SPR.skins = SKINS.map((s) => [-1, 0, 1].map((lean) => car(s.body, s.trim, lean, true)));
  SPR.carW = 760;
  SPR.boom = [];
  for (let i = 0; i < 10; i++) SPR.boom.push(explosion(i, 10));
}

// Backdrop layers for parallax, tiled horizontally. pal comes from levels.js.
export function buildBackdrop(pal) {
  const W = 2048, H = 512;
  const layers = [];
  const wrapDraw = (g, f) => { f(0); f(-W); };
  {
    const [c, g] = mk(W, H);
    const grd = g.createLinearGradient(0, 0, 0, H);
    pal.sky.forEach(([p, col]) => grd.addColorStop(p, col));
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    const sky = skyImg(pal.skyId);
    if (sky) {
      g.drawImage(sky, 0, 0, W, H);
      g.globalCompositeOperation = 'soft-light';
      g.globalAlpha = 0.55;
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    const rnd = mulberry(7);
    g.fillStyle = '#fff';
    for (let i = 0; i < (pal.stars || 0); i++) { g.globalAlpha = 0.3 + rnd() * 0.6; g.fillRect(rnd() * W, rnd() * H * 0.35, 2, 2); }
    g.globalAlpha = 1;
    if (pal.aurora) {
      pal.aurora.forEach((col, k) => {
        g.fillStyle = col;
        g.beginPath(); g.moveTo(0, 60 + k * 50);
        for (let x = 0; x <= W; x += 32) g.lineTo(x, 70 + k * 50 + Math.sin(x / W * Math.PI * 8 + k) * 34);
        for (let x = W; x >= 0; x -= 32) g.lineTo(x, 190 + k * 50 + Math.sin(x / W * Math.PI * 6 + k * 2) * 40);
        g.closePath(); g.fill();
      });
    }
    if (pal.sun && !sky) {
      const sun = pal.sun;
      const sx = W * sun.x, sy = H * sun.y, sr = sun.r;
      const sg = g.createLinearGradient(0, sy - sr, 0, sy + sr); sg.addColorStop(0, sun.c0); sg.addColorStop(1, sun.c1);
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();
      if (sun.stripes) {
        g.globalCompositeOperation = 'destination-out';
        for (let k = 0; k < 7; k++) { const y = sy + 10 + k * 18; g.fillRect(sx - sr, y, sr * 2, 4 + k * 1.5); }
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (pal.clouds && !sky) {
      g.fillStyle = pal.clouds;
      for (let i = 0; i < 9; i++) { const x = rnd() * W, y = 60 + rnd() * 160; g.beginPath(); g.ellipse(x, y, 120 + rnd() * 120, 10 + rnd() * 8, 0, 0, 7); g.fill(); }
    }
    layers.push({ c, speed: 0.001 });
  }
  {
    const [c, g] = mk(W, H);
    const rnd = mulberry(11);
    const r1 = pal.ridge1;
    g.fillStyle = r1.color;
    if (r1.style === 'mountains') {
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 64) g.lineTo(x, H * (0.6 + 0.18 * Math.sin(x / W * Math.PI * 6) + rnd() * 0.06));
      g.lineTo(W, H * 0.72); g.lineTo(W, H); g.closePath(); g.fill();
    } else if (r1.style === 'mesas') {
      for (let i = 0; i < 9; i++) {
        const x = i * (W / 9) + rnd() * 60, w = 140 + rnd() * 160, top = H * (0.5 + rnd() * 0.12);
        wrapDraw(g, (o) => {
          g.fillStyle = r1.color; g.beginPath(); g.moveTo(x + o - 30, H); g.lineTo(x + o, top + 40); g.lineTo(x + o + 12, top); g.lineTo(x + o + w - 12, top);
          g.lineTo(x + o + w, top + 40); g.lineTo(x + o + w + 40, H); g.closePath(); g.fill();
          g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + o + w * 0.55, top, w * 0.45, H - top);
        });
      }
      g.fillStyle = r1.color; g.fillRect(0, H * 0.75, W, H);
    } else if (r1.style === 'peaks') {
      const pts = [];
      for (let x = 0; x <= W; x += 128) pts.push([x, H * (0.46 + 0.16 * Math.abs(Math.sin(x / W * Math.PI * 5)) + rnd() * 0.08)]);
      g.beginPath(); g.moveTo(0, H); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(W, H); g.closePath(); g.fill();
      if (r1.cap) {
        g.fillStyle = r1.cap; g.shadowColor = r1.cap; g.shadowBlur = r1.cap === '#ffffff' ? 0 : 10;
        pts.forEach(([x, y], i) => { if (i % 2 === 1 || y < H * 0.55) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 30, y + 44); g.lineTo(x - 10, y + 36); g.lineTo(x, y + 52); g.lineTo(x + 14, y + 38); g.lineTo(x + 34, y + 46); g.closePath(); g.fill(); } });
        g.shadowBlur = 0;
      }
    } else if (r1.style === 'towers') {
      g.fillRect(0, H * 0.7, W, H);
      for (let x = 0; x < W; x += 36 + rnd() * 30) {
        const h = 60 + rnd() * 190, w = 30 + rnd() * 40;
        g.fillStyle = r1.color; g.fillRect(x, H * 0.76 - h, w, h + H);
        g.fillStyle = r1.windows;
        for (let k = 0; k < 8; k++) if (rnd() < 0.6) g.fillRect(x + 4 + rnd() * (w - 8), H * 0.76 - h + 6 + rnd() * h, 3, 3);
      }
    }
    layers.push({ c, speed: 0.002 });
  }
  {
    const [c, g] = mk(W, H);
    const rnd = mulberry(23);
    const r2 = pal.ridge2;
    g.fillStyle = r2.color;
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) g.lineTo(x, H * (0.8 + 0.07 * Math.sin(x / W * Math.PI * 10) + rnd() * 0.03));
    g.lineTo(W, H); g.closePath(); g.fill();
    if (r2.city) {
      for (let i = 0; i < 70; i++) {
        const x = rnd() * W, h = 12 + rnd() * 40, w = 10 + rnd() * 18;
        g.fillStyle = r2.bld; g.fillRect(x, H * 0.86 - h, w, h + 40);
        g.fillStyle = r2.windows;
        for (let k = 0; k < 4; k++) if (rnd() < 0.5) g.fillRect(x + 2 + rnd() * (w - 4), H * 0.86 - h + 4 + rnd() * h, 2, 2);
      }
    }
    layers.push({ c, speed: 0.003 });
  }
  return layers;
}
