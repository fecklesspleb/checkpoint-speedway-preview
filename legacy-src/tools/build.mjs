// Builds release/{web,crazygames,playgama}/ and one zip per platform.
// Usage:
//   node tools/build.mjs [version]
//   node tools/build.mjs [version] --title "Other Title" --dest release/staged-...
// --title/--dest write a second build into --dest without stamping sources or
// overwriting the default release/ artifacts. Default title is GAME_TITLE in src/config.js.
import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { GAME_TITLE, gameTitleSlug, gameTitleH1, stampSources, previewReadme, SAVE_KEY, assertSafeContent } from './title.mjs';

const args = process.argv.slice(2);
function flag(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
}
const version = args.find((a) => !a.startsWith('--') && args[Math.max(0, args.indexOf(a) - 1)] !== '--title' && args[Math.max(0, args.indexOf(a) - 1)] !== '--dest')
  || JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
const titleOverride = flag('--title');
const destRoot = flag('--dest');
if (titleOverride) assertSafeContent(titleOverride, 'title override');


const defaultTitle = GAME_TITLE;
let title, slug, titleH1;
if (destRoot) {
  title = titleOverride || defaultTitle;
  slug = gameTitleSlug(title);
  titleH1 = gameTitleH1(title);
  console.log(`staged build: title=${title} dest=${destRoot} (sources not stamped)`);
} else {
  if (titleOverride) throw new Error('--title requires --dest so the default release/ and sources stay unchanged');
  const stamped = stampSources(version);
  title = stamped.title;
  slug = stamped.slug;
  titleH1 = stamped.h1;
}

function applyTitleToTree(dir, fromTitle, toTitle) {
  if (!fromTitle || fromTitle === toTitle) return;
  const fromSlug = gameTitleSlug(fromTitle);
  const toSlug = gameTitleSlug(toTitle);
  const walkFiles = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? walkFiles(p) : [p];
  });
  for (const f of walkFiles(dir)) {
    if (!/\.(html|js|md|txt|json)$/.test(f)) continue;
    let s = fs.readFileSync(f, 'utf8');
    const orig = s;
    s = s.split(fromTitle).join(toTitle);
    s = s.split(gameTitleH1(fromTitle)).join(gameTitleH1(toTitle));
    s = s.split(fromTitle.toUpperCase()).join(toTitle.toUpperCase());
    if (fromSlug !== toSlug) s = s.split(fromSlug).join(toSlug);
    if (s.includes(SAVE_KEY) === false && orig.includes(SAVE_KEY)) throw new Error('save key clobbered in ' + f);
    if (s !== orig) fs.writeFileSync(f, s);
  }
}

const releaseRoot = destRoot || 'release';
const PLATFORMS = {
  web: { file: 'web.js', head: '' },
  crazygames: { file: 'cg.js', head: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>' },
  playgama: { file: 'pg.js', head: '<script src="playgama-bridge.js"></script>' },
};
// Web manifest (web build only): fullscreen + landscape for Add to Home Screen / installed launches. No icons are
// shipped (none drawn yet), so browsers treat it as a shortcut, not an installable app.
function iconEntries(inline) {
  const mk = (size) => {
    const file = path.join('assets/icons', `icon-${size}.png`);
    if (!fs.existsSync(file)) throw new Error('missing ' + file);
    const src = inline ? 'data:image/png;base64,' + fs.readFileSync(file).toString('base64') : `icon-${size}.png`;
    return { src, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any' };
  };
  return [mk(192), mk(512)];
}
const manifestObj = (withStart, inlineIcons = false) => ({
  name: title, short_name: title, ...(withStart ? { start_url: '.', scope: '.' } : {}),
  display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'landscape',
  background_color: '#0b0a1a', theme_color: '#0b0a1a',
  icons: iconEntries(inlineIcons),
});
const WEB_HEAD = '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png" sizes="192x192">\n<link rel="apple-touch-icon" href="icon-192.png">\n<meta name="theme-color" content="#0b0a1a">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const sz = (f) => fs.statSync(f).size;
function walk(dir, pre = '') {
  return fs.readdirSync(dir).sort().flatMap((n) => {
    const p = path.join(dir, n);
    return fs.statSync(p).isDirectory() ? walk(p, pre + n + '/') : [pre + n];
  });
}

fs.mkdirSync(releaseRoot, { recursive: true });
for (const [name, cfg] of Object.entries(PLATFORMS)) {
  const out = `${releaseRoot}/${name}`;
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out + '/audio', { recursive: true });
  fs.mkdirSync(out + '/art', { recursive: true });
  await build({
    entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: ['es2019'],
    outfile: out + '/game.js', legalComments: 'none',
    alias: { '@platform': './src/platform/' + cfg.file },
  });
  let html = fs.readFileSync('index.html', 'utf8');
  html = html.replace('<!--MANIFEST-->', name === 'web' ? WEB_HEAD : '').replace('<!--PLATFORM_HEAD-->', cfg.head).replace('<!--PREVIEW_BADGE-->\n    ', '').replace('<!--PREVIEW_BADGE-->', '');
  html = html.replace(/<script type="importmap">.*?<\/script>\n/, '');
  html = html.replace('<script type="module" src="./src/main.js"></script>', '<script src="game.js"></script>');
  if (html.includes('src/') || html.includes('importmap')) throw new Error('dev paths left in HTML');
  fs.writeFileSync(out + '/index.html', html);
  for (const f of fs.readdirSync('assets/audio')) if (/\.(ogg|mp3)$/.test(f)) fs.copyFileSync('assets/audio/' + f, out + '/audio/' + f);
  if (fs.existsSync('assets/art')) {
    for (const f of fs.readdirSync('assets/art')) {
      if (/\.(jpg|jpeg|png|webp|json)$/i.test(f)) fs.copyFileSync('assets/art/' + f, out + '/art/' + f);
    }
  }
  fs.copyFileSync('notes/LICENSES.txt', out + '/LICENSES.txt');
  if (name === 'web') {
    fs.copyFileSync('assets/icons/icon-192.png', out + '/icon-192.png');
    fs.copyFileSync('assets/icons/icon-512.png', out + '/icon-512.png');
    fs.writeFileSync(out + '/manifest.webmanifest', JSON.stringify(manifestObj(true), null, 2) + '\n');
  }
  if (name === 'playgama') {
    for (const f of ['playgama-bridge.js', 'LGPL-3.0.txt', 'GPL-3.0.txt', 'NOTICE.txt']) fs.copyFileSync('vendor/playgama-bridge/' + f, out + '/' + f);
    fs.copyFileSync('playgama-bridge-config.json', out + '/playgama-bridge-config.json');
  }
  if (titleOverride) applyTitleToTree(out, defaultTitle, title);
  const js = fs.readFileSync(out + '/game.js', 'utf8');
  // guards
  assertSafeContent(js + html, name);
  if (/createOscillator/.test(js)) throw new Error(name + ': runtime synth found');
  if (name === 'playgama') {
    if (/crazygames/i.test(js + html)) throw new Error('playgama: CrazyGames reference in game code');
    if (/localStorage|sessionStorage|indexedDB|document\.cookie/.test(js)) throw new Error('playgama: browser storage in game code');
    if (/https?:\/\//.test(js.replace(/http:\/\/www\.w3\.org\/[^"']*/g, '')) || /https?:\/\//.test(html)) throw new Error('playgama: external URL in game code/html');
    const sha = execSync('sha256sum ' + out + '/playgama-bridge.js').toString().split(' ')[0];
    if (sha !== '376b57c8ea9a915e896ac55fc367225eae2901bc4d4b1fb45c9c672e202520ad') throw new Error('playgama-bridge.js modified');
  }
  if (name === 'web' && /crazygames|bridge\.initialize/i.test(js)) throw new Error('web: SDK code leaked');
  if (name === 'web' && !/<link rel="manifest" href="manifest\.webmanifest">/.test(html)) throw new Error('web: manifest link missing');
  if (name !== 'web' && /manifest|apple-mobile-web-app/i.test(html)) throw new Error(name + ': web manifest / iOS web-app meta must not ship in portal builds');
  const zip = `${releaseRoot}/${slug}-${name}-v${version}.zip`;
  fs.rmSync(zip, { force: true });
  execSync(`cd ${out} && zip -qr -X ../${path.basename(zip)} .`);
  const files = walk(out);
  console.log(`${name}: ${files.length} files, game.js ${sz(out + '/game.js')} B, zip ${zip} ${sz(zip)} B`);
}

// Single-file preview (web build + inlined MP3+OGG audio) that runs when opened straight from disk.
{
  const js = fs.readFileSync(releaseRoot + '/web/game.js', 'utf8');
  let html = fs.readFileSync(releaseRoot + '/web/index.html', 'utf8');
  const audio = {};
  for (const f of fs.readdirSync('assets/audio')) {
    if (f.endsWith('.mp3')) audio[f] = 'data:audio/mpeg;base64,' + fs.readFileSync('assets/audio/' + f).toString('base64');
    if (f.endsWith('.ogg')) audio[f] = 'data:audio/ogg;base64,' + fs.readFileSync('assets/audio/' + f).toString('base64');
  }
  // single file: the manifest rides inline as a data: URL (no start_url; the document URL is the start URL)
  const inlineManifest = '<link rel="manifest" href="data:application/manifest+json,' + encodeURIComponent(JSON.stringify(manifestObj(false, true))) + '">';
  if (!html.includes('<link rel="manifest" href="manifest.webmanifest">')) throw new Error('preview: manifest link missing');
  html = html.replace('<link rel="manifest" href="manifest.webmanifest">', inlineManifest);
  // CC-007: standalone preview has no sibling icon files; inline favicon / apple-touch-icon as data URIs.
  // Web / pages-preview keep href="icon-192.png" next to the packaged PNGs; portal builds never get WEB_HEAD.
  const icon192data = 'data:image/png;base64,' + fs.readFileSync('assets/icons/icon-192.png').toString('base64');
  if (!html.includes('<link rel="icon" href="icon-192.png" sizes="192x192">') || !html.includes('<link rel="apple-touch-icon" href="icon-192.png">')) {
    throw new Error('preview: icon links missing');
  }
  html = html
    .replace('<link rel="icon" href="icon-192.png" sizes="192x192">', '<link rel="icon" href="' + icon192data + '" sizes="192x192">')
    .replace('<link rel="apple-touch-icon" href="icon-192.png">', '<link rel="apple-touch-icon" href="' + icon192data + '">');
  if (/\bhref="icon-\d+\.png"/.test(html)) throw new Error('preview: leftover icon file references');
    const art = {};
  if (fs.existsSync('assets/art')) {
    for (const f of fs.readdirSync('assets/art')) {
      if (f.endsWith('.jpg') || f.endsWith('.jpeg')) art[f] = 'data:image/jpeg;base64,' + fs.readFileSync('assets/art/' + f).toString('base64');
      if (f.endsWith('.png')) art[f] = 'data:image/png;base64,' + fs.readFileSync('assets/art/' + f).toString('base64');
    }
  }
  html = html.replace('<script src="game.js"></script>', '<script>window.__CC_AUDIO=' + JSON.stringify(audio) + ';window.__CC_ART=' + JSON.stringify(art) + ';</script>\n<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>');
  const outF = `${releaseRoot}/${slug}-preview-v${version}.html`;
  fs.writeFileSync(outF, html);
  console.log(`preview: ${outF} ${sz(outF)} B`);
}

// GitHub Pages-ready folder: WEB build only (no SDK, no ads) with a visible PREVIEW label on the title screen. NOT published by this script.
{
  const out = releaseRoot + '/pages-preview';
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(releaseRoot + '/web', out, { recursive: true });
  let html = fs.readFileSync('index.html', 'utf8');
  const wh = fs.readFileSync(releaseRoot + '/web/index.html', 'utf8');
  const badge = '<div id="previewBadge">PREVIEW</div>';
  const css = '<style>#previewBadge{font-weight:900;letter-spacing:4px;font-size:clamp(14px,3vh,22px);color:#1a0a2a;background:#7ff0ff;border-radius:999px;padding:.25em 1em;box-shadow:0 3px 0 #2a3a9a}</style>';
  let ph = wh.replace('<h1>' + titleH1 + '</h1>', '<h1>' + titleH1 + '</h1>\n    ' + badge)
    .replace('<title>' + title + '</title>', '<title>' + title + ' (PREVIEW)</title>\n<meta name="robots" content="noindex">\n' + css);
  if (!ph.includes('id="previewBadge"') || ph === wh) throw new Error('preview badge not inserted');
  fs.writeFileSync(out + '/index.html', ph);
  fs.writeFileSync(out + '/.nojekyll', '');
  fs.writeFileSync(out + '/README.md', previewReadme(version, title));
  const all = fs.readdirSync(out, { recursive: true }).filter((f) => /\.(html|js|md|txt)$/.test(f)).map((f) => fs.readFileSync(path.join(out, f), 'utf8')).join('\n');
  assertSafeContent(all, 'pages-preview');
  if (/crazygames|bridge\.initialize|sdk\.crazygames/i.test(fs.readFileSync(out + '/game.js', 'utf8') + ph)) throw new Error('pages-preview: SDK reference');
  console.log('pages-preview:', fs.readdirSync(out, { recursive: true }).length, 'entries in', out);
}

if (destRoot) {
  fs.writeFileSync(releaseRoot + '/STAGED.txt', `STAGED BUILD — not for publication
Title: ${title} (pending Lex trademark clearance)
Source GAME_TITLE is unchanged (${defaultTitle}).
Built: v${version}
To make this the default after clearance: set GAME_TITLE to "${title}" in src/config.js, then run: node tools/build.mjs ${version}
`);
  console.log('staged note:', releaseRoot + '/STAGED.txt');
}
