// Build-time helpers for the single public title string in src/config.js.
// Runtime code imports src/config.js directly; this file exists because Node
// treats src/*.js as CommonJS (package.json "type": "commonjs") and cannot
// import those ESM exports. Parse the source instead of duplicating the string.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(root, 'src', 'config.js');
const stampPath = path.join(root, 'tools', '.title-stamp');

function readConfig() {
  const src = fs.readFileSync(configPath, 'utf8');
  const title = src.match(/export const GAME_TITLE = '([^'\\]+)'/);
  const save = src.match(/export const SAVE_KEY = '([^'\\]+)'/);
  if (!title) throw new Error('GAME_TITLE not found in src/config.js');
  if (!save) throw new Error('SAVE_KEY not found in src/config.js');
  if (save[1] !== 'checkpointcomet_save_v1') {
    throw new Error('SAVE_KEY changed — existing saves would break. Keep checkpointcomet_save_v1.');
  }
  return { GAME_TITLE: title[1], SAVE_KEY: save[1] };
}

export const { GAME_TITLE, SAVE_KEY } = readConfig();

export function gameTitleSlug(title = GAME_TITLE) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function gameTitleParts(title = GAME_TITLE) {
  const s = String(title).trim();
  const i = s.indexOf(' ');
  if (i < 0) return { line1: s.toUpperCase(), line2: '' };
  return { line1: s.slice(0, i).toUpperCase(), line2: s.slice(i + 1).toUpperCase() };
}

export function gameTitleH1(title = GAME_TITLE) {
  const { line1, line2 } = gameTitleParts(title);
  return line2 ? `${line1}<span>${line2}</span>` : line1;
}

// After masking the full title / slug, "Speedway" must not appear as its own word.
// Also ban real-world racing marks. Used by tools/build.mjs on every built artifact.
export function assertSafeContent(text, label) {
  const joined = String(text);
  if (/pole position|namco|atari|outrun|\bsega\b|\bpole\b/i.test(joined)) {
    throw new Error(label + ': third-party mark / pole text in build');
  }
  if (/\bnASCAR\b|indianapolis|\bindy 500\b|\bdaytona\b/i.test(joined)) {
    throw new Error(label + ': real track or brand (NASCAR / Indianapolis / Indy 500 / Daytona)');
  }
  // Allow the two-word title in any usual form, including the stacked <h1>.
  const masked = joined
    .replace(/Checkpoint Speedway/gi, '')
    .replace(/checkpoint-speedway/gi, '')
    .replace(/CHECKPOINT\s*SPEEDWAY/g, '')
    .replace(/CHECKPOINT\s*<span>\s*SPEEDWAY\s*<\/span>/gi, '');
  if (/\bspeedway\b/i.test(masked)) {
    throw new Error(label + ': standalone "Speedway" — always use the full title Checkpoint Speedway');
  }
}


function replaceExact(text, from, to) {
  if (!from || from === to) return text;
  return text.split(from).join(to);
}

function previousTitle() {
  return fs.existsSync(stampPath) ? fs.readFileSync(stampPath, 'utf8').trim() : GAME_TITLE;
}

function writeReadme(title, slug, version) {
  return `# ${title}

Retro pseudo-3D arcade racer (original game by fecklesspleb). Time-trial lap sets your grid slot, then a
3-lap race against the clock: checkpoints add time, pass the pack, don't hit the scenery.

## Run
- Dev: \`python3 -m http.server 8130 --bind 127.0.0.1\` in this folder, open http://127.0.0.1:8130/ (uses \`src/\` via import map, web platform).
- Build all: \`node tools/build.mjs ${version}\` → \`release/{web,crazygames,playgama}/\`, one zip each, plus a single-file \`release/${slug}-preview-v${version}.html\` (audio inlined; opens straight from disk).
- Audio: recorded CC0 files in \`assets/audio_src/\`; \`python3 tools/prep_audio.py\` rebuilds \`assets/audio/*.ogg|mp3\` (needs numpy + ffmpeg). Licenses: \`notes/ASSET_LICENSES.md\`.
- Tests: \`node tools/test.mjs\` (needs the release build; writes \`evidence/test_report.json\` + screenshots). \`node tools/calib.mjs\` runs the bot through a trial + race on the dev server.

The public title lives in one place: \`GAME_TITLE\` in \`src/config.js\`. Change that string and re-run the build to stamp HTML, this README, licenses, and zip/preview filenames. The save key is frozen (see \`notes/TITLE.md\`).

## Layout
- \`src/track.js\` road segments, curves/hills, scenery placement · \`src/game.js\` physics, AI, trial/race rules, collisions, scoring · \`src/render.js\` projection, backdrop, sprites, HUD · \`src/sprites.js\` all art drawn in code · \`src/audio.js\` file-based audio (gesture resume, decode timeouts, silent fallback, OGG/MP3) · \`src/input.js\` keyboard/touch/gamepad · \`src/platform/{web,cg,pg}.js\` SDK layers · \`src/save.js\`.
- Debug surface: \`window.__cc\` (state, \`setAutopilot\`, \`dbg.timeScale\`). \`?fps=1\` shows FPS.

See \`notes/BUILD_NOTES.md\` and \`notes/ASSET_LICENSES.md\`.
`;
}

function writeLicensesTxt(title) {
  return `${title} - licenses and credits
=======================================

Game code and some graphics: original works made for ${title} by
fecklesspleb (2026). Cars, billboards, HUD and some props are drawn in code
at startup. Sky photos, road/ground textures and roadside plant sprites are
third-party CC0 works (listed below). Text uses the device's system font.

Sound and music are RECORDED third-party files (no runtime synthesis), all
CC0 1.0. The files were trimmed, level-matched, loop-smoothed and encoded to
OGG + MP3 (tools/prep_audio.py). Licence texts and page snapshots are in the
source repository (assets/audio_src/licenses/).

  Menu music (music_menu): "Pure Raceway" by MintoDog, OpenGameArt.org - CC0 1.0
  Race music (music_race): "Neon sign Circuit [Remake]" by MintoDog,
      OpenGameArt.org - CC0 1.0. Played during time trials and races.

Art (CC0 1.0, sources in assets/art_src/):

  Sky photos from Poly Haven (polyhaven.com), CC0 1.0, cropped to sky-only
      strips: belfast_sunset_puresky (L1), qwantani_night_puresky (L2),
      evening_road_01_puresky (L3), snow_field_puresky (L4),
      the_sky_is_on_fire (L5, tight crop), autumn_field_puresky (L6).
  Road and ground textures from ambientCG (ambientCG.com), CC0 1.0:
      Asphalt025B, Grass001, Ground033, Ground054, Snow006, Rock020, Bark014.
  2D Trees by Josh Maines (joshmaines.com), via OpenGameArt.org (uploaded by
      Syrsly): CC0 1.0. Used for roadside trees and bushes; recolored per level.

  Engine loop (engine): "racing car engine sound loops" by domasx2,
      OpenGameArt.org - CC0 1.0. The off-road rumble (gravel) is made from the
      same recording (low-pass + amplitude modulation).
  Crash (crash): "Crash Collision" by qubodup, OpenGameArt.org - CC0 1.0
  Click, countdown beep, GO, checkpoint (Interface Sounds), finish and
  time-up jingles (Music Jingles, Steel), bump (RPG Audio): Kenney,
  kenney.nl - CC0 1.0
  Tyre squeal (skid): "Screeching Tires #1" by Dorian CLAIR,
      https://bigsoundbank.com/screeching-tires-1-s2368.html
      Licensed CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/
      (page also links https://bigsoundbank.com/licenses.html).
      Changes: sustained body extracted, mildly level-flattened, resampled to
      44.1 kHz, peak-normalised, loop point smoothed.

All car, team, track, town and sponsor names (e.g. "Bolt Cola", "Sunset Inn",
"Glimmer Bay", "Rustwind Mesa", "Whitepine Pass", "Cinder Crown", "Neon Noodles")
are fictional.

Third-party software (only in some builds):

* Playgama build only: Playgama Bridge SDK, @playgama/bridge 2.5.0,
  (c) Playgama, GNU LGPL-3.0-or-later. Shipped unmodified as
  playgama-bridge.js; see NOTICE.txt, LGPL-3.0.txt and GPL-3.0.txt.
  Source: https://github.com/Playgama/bridge

* CrazyGames build only: the CrazyGames HTML5 SDK v3 is loaded at runtime
  from CrazyGames' servers under the CrazyGames developer terms. It is not
  included in the archive.

* Web build: no third-party software.
`;
}

function writeTitleNotes(title, slug, saveKey) {
  return `# Title and rename notes

The public game title is the single string \`GAME_TITLE\` in \`src/config.js\` (currently **${title}**).
Change that one line, then run \`node tools/build.mjs <version>\`. The build stamps:

- \`index.html\` \`<title>\`, title-screen \`<h1>\`, and the credits game name
- in-game displays (title screen, credits, the on-track title billboard) via the same module
- \`README.md\`, this file, \`notes/LICENSES.txt\`, and the first heading of the other notes files
- \`package.json\` \`name\` (the slug **${slug}**)
- zip and single-file preview names: \`release/${slug}-<platform>-v<version>.zip\`, \`release/${slug}-preview-v<version>.html\`
- \`release/pages-preview/\` README and \`<title>\` (adds "PREVIEW")

Runtime code imports \`GAME_TITLE\` from \`src/config.js\`. Do not hard-code the public title in new UI.

Always use the full two-word title in UI, HTML \`<title>\`, credits, README, meta and filenames (e.g. \`checkpoint-speedway-web-v0.2.1.zip\`). Never use the second word alone. The title screen stacks the two words (\`CHECKPOINT\` / \`SPEEDWAY\`) but both are always present. Build guards reject a standalone "Speedway" and the marks NASCAR, Indianapolis, Indy 500 and Daytona.

## Frozen / not derived from \`GAME_TITLE\`

- **Save key \`${saveKey}\`** — must never change or be derived from the title, so existing player saves survive a rename. Enforced by \`tools/title.mjs\`.
- **Repo name and GitHub Pages URL** — renamed later in one pass when the final name is picked. Not touched by this build.
- **Historical artifacts**: git tags (v0.1.0 / v0.2.0), old evidence folders, and v0.2.0 zip names recorded in \`notes/BUILD_NOTES.md\` (\`checkpoint-comet-*-v0.2.0.zip\`). Leave them; they name files that already existed.
- **Helper scripts** that point at an old preview path (e.g. \`tools/filetest.mjs\` still names a v0.1.0 \`checkpoint-comet-preview\` file). Leave them.
- **Playgama \`playgama-bridge-config.json\`** — placement ids only, no game title.

In-world names no longer use that word: Level 5 is **Cinder Crown** (Basalt Crown was skipped because ASTEK Dune Rally, a Quest VR racer, already has a mission of that name). The old Cola / Cup Finals boards are now **Bolt Cola** and **Crown Cup Finals**. The title billboard id is \`bb_title\`.
`;
}

function writePreviewReadme(title, version) {
  return `# ${title} - PREVIEW

**PREVIEW build** of ${title}, a retro pseudo-3D arcade racer (v${version}). Work in progress; things will change.

Play it in a desktop or phone browser (landscape on phones). Five fictional tracks: finish a race to unlock the next one. Qualify with a time-trial lap to set your grid slot, then race three laps against the clock; each checkpoint adds time.

Controls: arrow keys / WASD to steer, accelerate and brake, Space or Shift for the gear (Manual mode), P to pause, M to mute. Touch: on-screen buttons. Gamepad: stick or d-pad, RT/A gas, LT/B brake.

No ads, no tracking, no accounts. Your progress and settings are saved in your browser only.

Code and graphics are original. Sound and music are recorded CC0 files; credits are in the in-game Credits screen and in \`LICENSES.txt\`.
`;
}

export function previewReadme(version, title = GAME_TITLE) {
  return writePreviewReadme(title, version);
}

export function stampSources(version) {
  const title = GAME_TITLE;
  const slug = gameTitleSlug(title);
  const h1 = gameTitleH1(title);
  const prev = previousTitle();
  const prevSlug = gameTitleSlug(prev);

  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  html = html.replace(/<h1>[\s\S]*?<\/h1>/, `<h1>${h1}</h1>`);
  html = html.replace(/<p><b(?: id="credGameTitle")?[^>]*>[^<]*<\/b> by fecklesspleb/, `<p><b id="credGameTitle">${title}</b> by fecklesspleb`);
  fs.writeFileSync(path.join(root, 'index.html'), html);

  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.name = slug;
  if (version) pkg.version = version;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

  fs.writeFileSync(path.join(root, 'README.md'), writeReadme(title, slug, version || pkg.version));
  fs.writeFileSync(path.join(root, 'notes', 'LICENSES.txt'), writeLicensesTxt(title));
  fs.writeFileSync(path.join(root, 'notes', 'TITLE.md'), writeTitleNotes(title, slug, SAVE_KEY));

  for (const rel of ['notes/ASSET_LICENSES.md', 'notes/BUILD_NOTES.md']) {
    const p = path.join(root, rel);
    if (!fs.existsSync(p)) continue;
    let t = fs.readFileSync(p, 'utf8');
    if (rel.endsWith('ASSET_LICENSES.md')) {
      t = t.replace(/^# .+ — asset license log/m, `# ${title} — asset license log`);
      t = replaceExact(t, prev, title);
    }
    if (rel.endsWith('BUILD_NOTES.md')) {
      t = t.replace(/^# .+ — build notes/m, `# ${title} — build notes`);
      // Do not slug-replace historical v0.1.0 / v0.2.0 zip filenames in this file.
    }
    fs.writeFileSync(p, t);
  }

  fs.writeFileSync(stampPath, title + '\n');
  return { title, slug, h1, saveKey: SAVE_KEY };
}
