#!/usr/bin/env python3
"""Build shipped art (assets/art/) from license-verified CC0 sources in assets/art_src/.

Sources:
  - Poly Haven puresky / fire HDRIs (CC0 1.0) -> sky_1.jpg .. sky_6.jpg
  - ambientCG albedo maps (CC0 1.0) -> tex_*.jpg (256)
  - Josh Maines "2D Trees" (CC0 1.0, via OpenGameArt / Syrsly) -> spr_*.png
"""
import os, zipfile, shutil, subprocess, json
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance, ImageOps, ImageChops

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SRC = ROOT / 'assets' / 'art_src'
OUT = ROOT / 'assets' / 'art'
DL = Path('/tmp/nt/assets-dl')
OUT.mkdir(parents=True, exist_ok=True)
SRC.mkdir(parents=True, exist_ok=True)

def ffmpeg_png(hdr, png):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(hdr), '-frames:v', '1', str(png)], check=True)

def sky_from_hdr(hdr, dest, y0=0.06, y1=0.48, size=(1536, 288), grade=None):
    tmp = Path('/tmp/nt/assets-dl/hdr') / (Path(hdr).stem + '_tm.png')
    tmp.parent.mkdir(parents=True, exist_ok=True)
    if not tmp.exists():
        ffmpeg_png(hdr, tmp)
    im = Image.open(tmp).convert('RGB')
    w, h = im.size
    im = im.crop((0, int(h * y0), w, int(h * y1))).resize(size, Image.Resampling.LANCZOS)
    if grade:
        if grade.get('color') is not None:
            im = ImageEnhance.Color(im).enhance(grade['color'])
        if grade.get('contrast') is not None:
            im = ImageEnhance.Contrast(im).enhance(grade['contrast'])
        if grade.get('brightness') is not None:
            im = ImageEnhance.Brightness(im).enhance(grade['brightness'])
        if grade.get('overlay'):
            ov = Image.new('RGB', im.size, grade['overlay'])
            im = Image.blend(im, ov, grade.get('overlay_a', 0.18))
    im.save(dest, 'JPEG', quality=88, optimize=True)
    return dest

def extract_color(zip_path, dest, size=256):
    with zipfile.ZipFile(zip_path) as z:
        names = [n for n in z.namelist() if n.lower().endswith('_color.jpg') or n.lower().endswith('_color.png')]
        if not names:
            names = [n for n in z.namelist() if n.lower().endswith('.jpg') and 'preview' not in n.lower() and 'normal' not in n.lower()]
        name = names[0]
        raw = z.read(name)
    p = SRC / 'tex' / Path(name).name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(raw)
    im = Image.open(p).convert('RGB').resize((size, size), Image.Resampling.LANCZOS)
    im.save(dest, 'JPEG', quality=86, optimize=True)

def slice_trees(sheet_path):
    im = Image.open(sheet_path).convert('RGBA')
    w, h = im.size
    # drop the watermark / title block in the lower-left
    px = im.load()
    # zero out the credit strip (bottom-left text) so it cannot be shipped
    for y in range(int(h * 0.72), h):
        for x in range(0, int(w * 0.42)):
            px[x, y] = (0, 0, 0, 0)
    alpha = [im.getchannel('A').getpixel((x, y)) for y in range(h) for x in range(w)]
    # connected components
    seen = [False] * (w * h)
    def idx(x, y): return y * w + x
    comps = []
    for y in range(h):
        for x in range(w):
            i = idx(x, y)
            if seen[i] or px[x, y][3] < 24:
                seen[i] = True
                continue
            # flood
            stack = [(x, y)]
            seen[i] = True
            pts = []
            minx = maxx = x
            miny = maxy = y
            while stack:
                cx, cy = stack.pop()
                pts.append((cx, cy))
                if cx < minx: minx = cx
                if cx > maxx: maxx = cx
                if cy < miny: miny = cy
                if cy > maxy: maxy = cy
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if nx < 0 or ny < 0 or nx >= w or ny >= h: continue
                    j = idx(nx, ny)
                    if seen[j]: continue
                    if px[nx, ny][3] < 24:
                        seen[j] = True
                        continue
                    seen[j] = True
                    stack.append((nx, ny))
            bw, bh = maxx - minx + 1, maxy - miny + 1
            if bw < 12 or bh < 12 or len(pts) < 80:
                continue
            comps.append((bw * bh, minx, miny, maxx, maxy, pts))
    comps.sort(reverse=True)
    # save debug list
    print('tree components:', [(c[1:5], c[0]) for c in comps[:20]])
    # crop each large component with 2px padding
    crops = []
    for area, x0, y0, x1, y1, pts in comps:
        pad = 2
        box = (max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + 1 + pad), min(h, y1 + 1 + pad))
        part = im.crop(box)
        # clear leftover stray pixels from neighbors: keep only this component
        out = Image.new('RGBA', part.size, (0, 0, 0, 0))
        op, ip = out.load(), part.load()
        ox, oy = box[0], box[1]
        for x, y in pts:
            op[x - ox, y - oy] = px[x, y]
        crops.append(out)
    return crops

def save_sprite(im, dest, max_h=220):
    # trim transparent border
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    # scale so height is max_h (keep pixel multiples when possible)
    w, h = im.size
    if h > max_h:
        nw = max(1, int(round(w * max_h / h)))
        im = im.resize((nw, max_h), Image.Resampling.NEAREST)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, 'PNG', optimize=True)

def main():
    # --- textures ---
    texmap = {
        'tex_asphalt.jpg': DL / 'Asphalt025B_1K-JPG.zip',
        'tex_grass.jpg': DL / 'Grass001_1K-JPG.zip',
        'tex_dirt.jpg': DL / 'Ground033_1K-JPG.zip',
        'tex_sand.jpg': DL / 'Ground054_1K-JPG.zip',
        'tex_snow.jpg': DL / 'Snow006_1K-JPG.zip',
        'tex_rock.jpg': DL / 'Rock020_1K-JPG.zip',
        'tex_bark.jpg': DL / 'Bark014_1K-JPG.zip',
    }
    for name, z in texmap.items():
        extract_color(z, OUT / name)
        print('tex', name, (OUT / name).stat().st_size)

    # --- skies (Poly Haven, CC0, puresky / fire, sky-only crop, no ground objects) ---
    HDR = DL / 'hdr'
    skies = [
        # L1 Sunset Coast
        ('sky_1.jpg', 'belfast_sunset_puresky_1k.hdr', 0.06, 0.48, {'color': 1.2, 'contrast': 1.08, 'overlay': (255, 140, 80), 'overlay_a': 0.16}),
        # L2 Glimmer Bay
        ('sky_2.jpg', 'qwantani_night_puresky_1k.hdr', 0.04, 0.46, {'contrast': 1.1, 'color': 1.05}),
        # L3 Rustwind Mesa
        ('sky_3.jpg', 'evening_road_01_puresky_1k.hdr', 0.06, 0.48, {'color': 1.1, 'overlay': (255, 180, 100), 'overlay_a': 0.12}),
        # L4 Whitepine Pass
        ('sky_4.jpg', 'snow_field_puresky_1k.hdr', 0.06, 0.48, {'brightness': 1.08, 'color': 0.95}),
        # L5 Cinder Crown — fire sky, tight crop to drop buildings/lamp
        ('sky_5.jpg', 'the_sky_is_on_fire_1k.hdr', 0.04, 0.36, {'color': 1.15, 'contrast': 1.05, 'overlay': (180, 40, 90), 'overlay_a': 0.1}),
        # L6 Beechfire Hollow
        ('sky_6.jpg', 'autumn_field_puresky_1k.hdr', 0.06, 0.50, {'color': 1.15, 'overlay': (255, 150, 60), 'overlay_a': 0.2}),
    ]
    for dest, hdr, y0, y1, grade in skies:
        sky_from_hdr(HDR / hdr, OUT / dest, y0, y1, grade=grade)
        print('sky', dest, (OUT / dest).stat().st_size)

    # keep a copy of processed skies + tree sheet in art_src (not the huge HDRs)
    (SRC / 'sky').mkdir(exist_ok=True)
    for dest, *_ in skies:
        shutil.copy2(OUT / dest, SRC / 'sky' / dest)

    # --- trees ---
    sheet = DL / 'trees-full-sept-13-2017.png'
    src_sheet = SRC / 'trees-josh-maines.png'
    shutil.copy2(sheet, src_sheet)
    crops = slice_trees(sheet)
    # pick by size / aspect: tall trees, mid trees, bushes, dead trees
    scored = []
    for im in crops:
        w, h = im.size
        aspect = h / max(1, w)
        scored.append((h, aspect, w, im))
    scored.sort(key=lambda s: (s[0], s[1], s[2]), reverse=True)
    # classify
    tall = [s for s in scored if s[1] > 1.15 and s[0] > 70]
    mid = [s for s in scored if 0.85 <= s[1] <= 1.6 and s[0] > 50]
    bushy = [s for s in scored if s[1] < 0.95 and s[2] > 30 and s[0] > 24]
    skinny = [s for s in scored if s[1] > 1.4 and s[2] < 80]
    print('class counts', len(tall), len(mid), len(bushy), len(skinny))

    def take(lst, i):
        return lst[i][3] if i < len(lst) else (scored[i][3] if i < len(scored) else None)

    mapping = {
        'spr_tree_a.png': take(tall, 0) or take(mid, 0),
        'spr_tree_b.png': take(tall, 1) or take(mid, 1),
        'spr_tree_c.png': take(mid, 0) or take(tall, 2),
        'spr_tree_d.png': take(mid, 1) or take(tall, 3),
        'spr_dead.png': None,  # pick least-green later
        'spr_bush_a.png': take(bushy, 0),
        'spr_bush_b.png': take(bushy, 1),
        'spr_bush_c.png': take(bushy, 2),
    }
    # dead tree: lowest average green among mid/tall
    best_dead, best_g = None, 999
    for hgt, asp, ww, im in scored:
        if hgt < 40: continue
        a = list(im.getdata())
        cols = [p for p in a if p[3] > 40]
        if not cols: continue
        g = sum(p[1] - (p[0] + p[2]) / 2 for p in cols) / len(cols)
        # prefer brown/bare (low green excess) and reasonably tall
        if g < best_g:
            best_g, best_dead = g, im
    mapping['spr_dead.png'] = best_dead
    for name, im in mapping.items():
        if im is None:
            print('MISSING', name)
            continue
        save_sprite(im, OUT / name, max_h=240 if 'tree' in name or 'dead' in name else 140)
        print('spr', name, im.size, (OUT / name).stat().st_size)

    manifest = {
        'skies': [s[0] for s in skies],
        'textures': list(texmap),
        'sprites': list(mapping),
    }
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2))
    print('ok', sorted(p.name for p in OUT.iterdir()))

if __name__ == '__main__':
    main()
