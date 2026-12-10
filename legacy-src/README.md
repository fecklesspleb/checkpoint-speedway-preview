# Checkpoint Speedway

Retro pseudo-3D arcade racer (original game by fecklesspleb). Time-trial lap sets your grid slot, then a
3-lap race against the clock: checkpoints add time, pass the pack, don't hit the scenery.

## Run
- Dev: `python3 -m http.server 8130 --bind 127.0.0.1` in this folder, open http://127.0.0.1:8130/ (uses `src/` via import map, web platform).
- Build all: `node tools/build.mjs 0.2.7` → `release/{web,crazygames,playgama}/`, one zip each, plus a single-file `release/checkpoint-speedway-preview-v0.2.7.html` (audio inlined; opens straight from disk).
- Audio: recorded CC0 files in `assets/audio_src/`; `python3 tools/prep_audio.py` rebuilds `assets/audio/*.ogg|mp3` (needs numpy + ffmpeg). Licenses: `notes/ASSET_LICENSES.md`.
- Tests: `node tools/test.mjs` (needs the release build; writes `evidence/test_report.json` + screenshots). `node tools/calib.mjs` runs the bot through a trial + race on the dev server.

The public title lives in one place: `GAME_TITLE` in `src/config.js`. Change that string and re-run the build to stamp HTML, this README, licenses, and zip/preview filenames. The save key is frozen (see `notes/TITLE.md`).

## Layout
- `src/track.js` road segments, curves/hills, scenery placement · `src/game.js` physics, AI, trial/race rules, collisions, scoring · `src/render.js` projection, backdrop, sprites, HUD · `src/sprites.js` all art drawn in code · `src/audio.js` file-based audio (gesture resume, decode timeouts, silent fallback, OGG/MP3) · `src/input.js` keyboard/touch/gamepad · `src/platform/{web,cg,pg}.js` SDK layers · `src/save.js`.
- Debug surface: `window.__cc` (state, `setAutopilot`, `dbg.timeScale`). `?fps=1` shows FPS.

See `notes/BUILD_NOTES.md` and `notes/ASSET_LICENSES.md`.
