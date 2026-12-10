// Track geometry: a looped list of road segments (classic segment-based pseudo-3D).
// Curves bend the road in screen space; hills set each segment's world y.
export const SEG_LEN = 200;
export const ROAD_W = 2000; // half-width of the road in world units
export const LANES = 3;
export const RUMBLE = 3; // segments per stripe band

const easeIn = (a, b, p) => a + (b - a) * p * p;
const easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);

// layout: array of [enter, hold, leave, curve, hill] pieces (segments / curve strength / hill height in
// segment lengths). A closing ramp returns the road to y=0 so the lap loops.
export function buildTrack(layout) {
  const segs = [];
  const lastY = () => (segs.length ? segs[segs.length - 1].p2.world.y : 0);
  function seg(curve, y) {
    const n = segs.length;
    segs.push({
      index: n,
      p1: { world: { x: 0, y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      curve,
      sprites: [],
      cars: [],
      dark: Math.floor(n / RUMBLE) % 2 === 1,
      clip: 0,
      fog: 0,
      gantry: null,
    });
  }
  function road(enter, hold, leave, curve = 0, hill = 0) {
    const startY = lastY();
    const endY = startY + hill * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) seg(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) seg(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) seg(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
  for (const piece of layout) road(...piece);
  const close = 100;
  const startY = lastY();
  for (let n = 0; n < close; n++) seg(0, easeInOut(startY, 0, (n + 1) / close));
  return { segs, length: segs.length * SEG_LEN };
}

export function findSegment(track, z) {
  const n = track.segs.length;
  return track.segs[((Math.floor(z / SEG_LEN) % n) + n) % n];
}

// Roadside scenery. Sprite offsets are in road half-widths (|offset| > 1 is off-road).
// `hard` sprites (see sprites.js) crash the car on contact; soft ones only slow it.
// spec: { trees, treeP, bush, bushP, rock, rockP, treeOff:[min,range], boards, boardEvery, boardOff,
//         lampEvery, lampOff, rows:[{from,to,step,kind,off}], hazards:{kinds,p,off:[min,range]}, seed }
export function decorate(track, rnd, spec) {
  const segs = track.segs;
  const N = segs.length;
  const add = (i, kind, offset) => { segs[((i % N) + N) % N].sprites.push({ kind, offset }); };
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
  const [tMin, tRange] = spec.treeOff || [1.35, 1.6];
  const hz = spec.hazards;
  const hr = mulberryLocal((spec.seed || 1) * 7919);
  for (let i = 21; i < N - 10; i += 3) {
    const r = rnd();
    if (spec.boardEvery && i % spec.boardEvery === 0) {
      const side = (i / spec.boardEvery) % 2 ? 1 : -1;
      add(i, spec.boards[(i / spec.boardEvery) % spec.boards.length], side * (spec.boardOff || 1.75));
    } else if (r < spec.treeP) {
      add(i, pick(spec.trees, rnd()), (rnd() < 0.5 ? -1 : 1) * (tMin + rnd() * tRange));
    } else if (r < spec.treeP + spec.bushP) {
      add(i, spec.bush, (rnd() < 0.5 ? -1 : 1) * (1.25 + rnd() * 1.2));
    } else if (r < spec.treeP + spec.bushP + spec.rockP) {
      add(i, spec.rock, (rnd() < 0.5 ? -1 : 1) * (1.4 + rnd() * 1.5));
    }
    if (spec.lampEvery && i % spec.lampEvery === 0) { add(i, 'lamp', -(spec.lampOff || 1.2)); add(i, 'lamp', spec.lampOff || 1.2); }
    if (hz && hr() < hz.p) add(i + 1, pick(hz.kinds, hr()), (hr() < 0.5 ? -1 : 1) * (hz.off[0] + hr() * hz.off[1]));
  }
  for (const row of spec.rows || []) {
    for (let i = row.from; i < row.to; i += row.step) { add(i, row.kind, -row.off); add(i + 2, row.kind, row.off); }
  }
}

function mulberryLocal(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
