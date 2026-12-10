// CC0 art loader (sky photos, ground textures, roadside plant sprites).
// Dev: assets/art/. Built zips: art/. Single-file preview: window.__CC_ART data URIs.

const IM = {};

export function artDir() {
  try { return document.querySelector('script[type="module"][src*="src/main.js"]') ? 'assets/art/' : 'art/'; } catch (e) { return 'art/'; }
}

const FILES = [
  'sky_1.jpg', 'sky_2.jpg', 'sky_3.jpg', 'sky_4.jpg', 'sky_5.jpg', 'sky_6.jpg',
  'tex_asphalt.jpg', 'tex_grass.jpg', 'tex_dirt.jpg', 'tex_sand.jpg', 'tex_snow.jpg', 'tex_rock.jpg', 'tex_bark.jpg',
  'spr_tree_a.png', 'spr_tree_b.png', 'spr_tree_c.png', 'spr_tree_d.png', 'spr_dead.png',
  'spr_bush_a.png', 'spr_bush_b.png', 'spr_bush_c.png',
];

function loadOne(name) {
  return new Promise((resolve) => {
    const inl = globalThis.__CC_ART;
    const url = (inl && inl[name]) || artDir() + name;
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
}

export async function loadArt() {
  const pairs = await Promise.all(FILES.map(async (f) => [f, await loadOne(f)]));
  let n = 0;
  for (const [f, im] of pairs) if (im) { IM[f] = im; n++; }
  return n;
}

export function artImg(name) { return IM[name] || null; }
export function skyImg(id) { return IM['sky_' + id + '.jpg'] || null; }
export function texImg(kind) { return IM['tex_' + kind + '.jpg'] || null; }
export function sprImg(kind) { return IM['spr_' + kind + '.png'] || null; }
