# Checkpoint Speedway — build notes (v0.2.7; earlier sections below)

## What changed in v0.2.2 (2026-12-01, America/New_York) — Scott's playtest notes

1. **Billboards.** Every board's headline and sub line is measured with the real font (`measureText`, ink extents + outline) and fitted into the lit panel: one line shrunk down to 30 px, else wrapped to two lines (up to 36 px), sub line shrunk to >= 10 px. The outline now uses round joins; the default miter join threw spikes past the panel (that was the CC-003 "overhang"). `__cc.boardAudit()` diffs each board against a text-free copy (ink = text), at six scales, and the tests require all 29 boards inside the panel.
2. **Qualifying.** Any wreck in the time trial ends the trial at once: grid P8 (last), no lap time saved, "WRECKED!" screen. Wrecks in the trial take no lives (lives are race-only). Tougher grid: P1 time `qualPar` and per-slot step `qualStep` per level (slot k needs lap <= par x (1 + step x (k-1))):

   | Level | v0.2.1 P1 / step | v0.2.2 P1 / step | autopilot clean lap |
   |---|---|---|---|
   | 1 | 41.0 / 4% | 39.8 / 4.5% | 38.67 |
   | 2 | 41.5 / 4% | 40.1 / 5.0% | 39.13 |
   | 3 | 49.0 / 4% | 47.3 / 5.5% | 46.35 |
   | 4 | 52.0 / 4% | 50.0 / 6.0% | 49.27 |
   | 5 | 57.0 / 4% | 54.3 / 6.5% | 53.73 |

   The HUD shows the P1 time during the trial. A clean lap 10% slower than P1 time is never P1. L1: a lap 15% slower than the autopilot still earns P4 or better.
3. **Race lives.** Each race wreck costs one life: 5 / 4 / 3 / 3 / 3 lives on levels 1-5 (`lives` in the level cfg). Hearts on the HUD under the clock, last heart blinks. On the last life lost: "OUT OF LIVES / Restarting the race...", fade to black, then the same race restarts (same level and grid slot, lives, clock, score and field reset, countdown again). No ad on restart; results show "N restarts". A wreck after the finish line is crossed costs nothing.
4. **Input.** Root cause of the missed Space/Shift presses: `readInput()` consumed the gear press on every rendered frame, but `main.js` only handed it to the sim on the first fixed step of a frame; a frame with zero fixed steps (always on 144/240 Hz displays, sometimes on 60 Hz) threw the press away. Gear presses are now a queue (max 8) drained one per fixed step; held-key taps shorter than one step are latched until a step sees them; queues are dropped while paused or off the play screen; key-repeat of P / M / Enter is ignored. Test hooks: `__cc.tick(ms)`, `__cc.dbg.manual`.
5. **Fullscreen / landscape (web + preview builds only).** `src/fullscreen.js`: on the first completed touch tap (which also covers the Play tap) the web build calls `requestFullscreen({navigationUI:'hide'})` (webkit-prefix fallback) and then `screen.orientation.lock('landscape')`, once, failures swallowed. A visible "Fullscreen / Exit fullscreen" button sits on the title and pause screens (hidden when the API is missing). Skipped entirely inside an iframe and in the CrazyGames / Playgama builds (the button is hidden there too; those builds also ship no manifest). Desktop mouse players get no automatic fullscreen, only the button. iPhone Safari has no element fullscreen, so the button is hidden there: use Add to Home Screen (the web build ships `manifest.webmanifest`, display `fullscreen`, orientation `landscape`, plus the apple-mobile-web-app-capable meta; the single-file preview carries the manifest inline as a data: URL with no start_url). No icons are shipped, so browsers treat it as a shortcut, not an installable app. Viewport meta is `width=device-width, initial-scale=1, viewport-fit=cover`; the page uses `100dvh`, `env(safe-area-inset-*)` on menu screens and touch buttons, and the canvas HUD is inset by the measured safe area. The portrait "turn your device sideways" overlay already existed (touch devices only).


## What changed in v0.2.3 (2026-12-01, America/New_York) — Proof CC-004 / CC-005 / CC-006

Shipped as a new version (the v0.2.2 tag stays at e1291d3). Nothing published.

- **CC-004 (Medium).** After results, qualifying, levels, or pause appears, button activations are ignored for 1000 ms, and a pointer whose pointerdown started before the screen appeared can never activate a button (a held GAS finger lifting does not click MENU, even after the time lock). The out-of-lives banner also arms the time lock. Patterned on Turbo's Clay Track Clash CS-002, with the added stale-pointer rule and a longer window. The lock only applies while that overlay is still showing, so Play / pause / other screens are not delayed. On short landscape phones (max-height 520 px) the results / qual / levels / pause action rows are reserved above the pad band (`--pad-band`).
- **CC-005 (Low).** Gear presses made during the wreck animation stay in the queue and apply on recover (the car still resets to LO, then any queued toggle is spent). An out-of-lives restart still clears the queue so a mid-wreck press cannot flip the gear on the new countdown.
- **CC-006 (Low).** Bottom pads (and GEAR) use `env(safe-area-inset-bottom)` via `--safe-bottom`. The web manifest now has 192 and 512 PNG icons drawn from the existing square cover art, plus `apple-touch-icon` / favicon links. The single-file preview inlines those icons as data: URLs. Portal builds still ship no manifest and no icons.

Tools: `tools/boardshots.mjs` (before/after billboard evidence), `tools/geartap_repro.mjs` (real-browser tap counter).

## What changed in v0.2.4 (2026-12-02, America/New_York) — Proof CC-007

- **CC-007 (Low).** The single-file preview already inlined the web manifest (and its 192/512 icons) as a data: URL, but left `<link rel="icon">` and `apple-touch-icon` pointing at `icon-192.png`, which is not shipped next to that HTML (404 when opened from disk or served alone). Those two links are now data: image/png URIs of the same 192 icon. The web build and `release/pages-preview/` still use `href="icon-192.png"` next to the packaged PNGs. CrazyGames and Playgama builds still ship no manifest and no icons.


## What changed in v0.2.1 (2026-12-01, America/New_York)

- **Tyre squeal is CC0:** replaced the CC BY 3.0 audible-edge loop with "Screeching Tires #1" by Dorian CLAIR (BigSoundBank sound 2368, page-verified CC0 1.0). Sustained body extracted and loop-smoothed. OpenGameArt had no decent CC0 recorded squeal; Kenney has no tyre pack. Credits, LICENSES.txt and ASSET_LICENSES.md updated. The old CC BY file is only in git history.
- **Single title string:** `GAME_TITLE` in `src/config.js` is the only public-title source. The build stamps HTML, README, licenses, `package.json` name, zip/preview filenames, the pages-preview folder, the in-game title screen / credits, and the title billboard text. See `notes/TITLE.md`.
- **Save key frozen:** `checkpointcomet_save_v1` is unchanged so existing saves survive a later rename. Not derived from the title.
- **Level 5 track renamed** from the old working name to **Cinder Crown**. "Basalt Crown" was the first pick but is already a mission in ASTEK Dune Rally (Meta Quest VR racer, 2026). "Cinder Crown" was web-checked: no racing game or racer track of that exact name was found (it does appear as a Fortnite island, a short OrigoZero browser survival game, and stage 4 of the shmup HELIOBANE). Not a trademark search.
- In-world boards no longer use the rejected word: **Bolt Cola** and **Crown Cup Finals**. Title billboard id is `bb_title`.
- **Public title is Checkpoint Speedway** (`GAME_TITLE` in `src/config.js`). Always the full two-word name in UI, HTML title, credits, README, meta and zip/preview filenames (`checkpoint-speedway-*-v0.2.1.zip`). Never the second word alone. The title screen stacks the two words; both are always shown. Lex trademark clearance is still pending. Build guards reject a standalone "Speedway" and the marks NASCAR, Indianapolis, Indy 500 and Daytona. No real track, brand or logo is used.
- Portal uploads and the live GitHub repo / Pages site were not touched. A Pages-ready preview folder is written locally to `/workspace/pixel/racer-pages-v0.2.1/` after the build (PREVIEW badge, noindex, no SDK/ads); publishing is held for QA.


Date 2026-12-01 (America/New_York). Requested by Scott via Mike (6 PM ET). Separate repo; Pitchfork Panic (`/workspace/pixel/crazygame`) was only read, never written.

## What changed in v0.2.0 (2026-12-01, America/New_York)
- **5 levels** (`src/levels.js`), saved unlocks, level-select screen (LEVELS button), results flow (NEXT LEVEL / RACE AGAIN / LEVELS / MENU). Finishing a race (any position, not TIME UP) unlocks the next level. `?unlockall=1` opens all (QA only).
- **Save v2** (same key `checkpointcomet_save_v1`): per-level best lap / best trial / high score / best finish + `unlocked` + `lastLevel`. v0.1.0 saves are migrated into Level 1 (a v1 save with a finished race unlocks L2).
- **Quill findings:** CC-001 Esc removed (P and the II button pause; how-to updated). CC-002 Playgama build gates the touch UI on `bridge.device.type` (mobile/tablet = touch UI; desktop/tv = none), web/CG keep the pointer-based detection. Grid-threshold float edge fixed: lap times are compared in whole milliseconds, so 50.84 s on Level 1 is P7 (each level's own P7 edge is tested). Playgama 3.3.2: all audio is now recorded CC0 files (plus one CC BY 3.0 loop), no generated sound; see `ASSET_LICENSES.md`.
- Billboards and lamps: v0.1.0 never actually placed them (loop index never hit the modulo). Fixed; Level 1 keeps its difficulty (billboards at 1.75 road-widths out, no lamps).
- Music now also plays (ducked) while driving.

## Levels and difficulty parameters (bot = autopilot from P8, real clocks, no crashes; `tools/calib.mjs`)
| # | Track | Segments | Curves / hills | Hazards (hit only if you leave the road) | AI base / spread / curve penalty | Rival blocking | Traffic cars | Clock start / per checkpoint | Top-grid par (P1; +4 % per slot) | Trial limit | Bot trial lap | Bot race result (time left at finish) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Sunset Coast | 2000 | up to 6 (hard) / 60 | none | .90 / .20 / .055 | 0 | 5 | 32 s / +15 s | 41.0 s | 62 s | 38.7 s | P1 (38.6 s) |
| 2 | Glimmer Bay | 1875 | up to 6 / 40, hard + extreme corners | cone, barrel, bollard p .05 | .92 / .19 / .052 | .35 | 6 | 32 s / +14 s | 41.5 s | 62 s | 39.1 s | P3 (28.5 s) |
| 3 | Rustwind Mesa | 2050 | extreme (7.5) bends, crests to 90 | cone, barrel, sign, red rock p .08 | .935 / .18 / .050 | .6 | 7 | 32 s / +16 s | 49.0 s | 72 s | 46.4 s | P7 (18.8 s) |
| 4 | Whitepine Pass | 1875 | extreme bends, hills to 90 | + snow rock, pine p .11 | .945 / .17 / .047 | .8 | 8 | 28 s / +17 s | 52.0 s | 75 s | 49.3 s | P8 (18.1 s) |
| 5 | Cinder Crown | 1925 | most extreme bends + biggest hills | + lava rock, crystal p .14 | .955 / .16 / .044 | 1.0 | 9 | 28 s / +18 s | 57.0 s | 80 s | 53.7 s | P8 (12.7 s) |
| 6 | Beechfire Hollow | 2075 | stacked extreme hairpins (497 hard-curve segs vs 445), brows to 90 | + log pile, moss rock, p .15 | .96 / .16 / .043 | 1.0 | 9 | 28 s / +20 s | 59.4 s (bot trial 58.8 s, +1 %, same margin as L5's 54.3 vs 53.7) | 87 s | 58.8 s | P8 from forced P8 (1 pass, unclocked) |
The absolute bonus per checkpoint rises with track length but the *slack* (clock vs a clean bot run) falls 38.6 → 12.7 s, so the clock tightens in practice. Rival blocking = a rival defends by drifting into your line when you close from behind. These numbers come from a bot, not people: **human difficulty is untested**; Level 1 is unchanged on purpose (Scott: "level one was easy, as it should be").

## Grid thresholds
P1 ≤ the level's top-grid par; each later slot is +4 % (Level 1: P7 ≤ 50.84 s inclusive), anything slower is P8; no time = P8. Compared in integer milliseconds.

## What was in v0.1.0
- Segment-based pseudo-3D road: 2,050 segments ("Sunset Coast", fictional), curves (3 strengths, both ways), hills/crests, rumble strips, lane dashes, distance fog, 3-layer parallax sunset backdrop (sky+sun, mountains, skyline) that scrolls with curves and shifts with hills.
- Time trial (one standing-start lap, 62 s limit). Lap time → grid slot (see Grid thresholds above). Out of time = start P8.
- Race: 3 laps, 8 cars. Clock starts at 32 s; each of 8 checkpoints/lap lines adds 15 s; clock at 0 = TIME UP. AI cars with varied pace, slow in curves, steer around the player and each other; launch stagger off the grid.
- Collisions: hard roadside objects (billboards, palms, rocks, lamps, gantry posts) crash you above ~46 km/h: explosion + spin, 1.9 s, respawn near centre with 1.6 s blink immunity; slow taps just stop you. Bushes slow you. Car contact: closing speed > 30 % of top → crash; otherwise a bump (speed matched, nudged sideways); cars bumped from behind slow.
- Gears: Auto (default) or Manual (LO = strong pull, 162 km/h cap; HI = top speed, bogs below ~100 km/h). Off-road slows you to 72 km/h. Skid when cornering beyond grip or braking hard (tyre smoke + skid loop).
- HUD (original layout): clock panel top-left, points/HI/lap/best top-right, progress bar with checkpoint ticks top-centre, position + lap bottom-left, speed + gear bottom-right (top-centre on touch). Countdown lights.
- Screens: title (attract-mode demo drive behind), how to play, credits, grid result, results (score, race time, laps, passes, crashes, best lap, new-record flags), pause (P or the II button; auto on tab hide).
- Saves: best lap, best trial, high score, best finish, settings (sound, music, gears). Key `checkpointcomet_save_v1`.
- Scoring: distance, +500 per pass in the race (+200 in the trial), grid bonus, finish bonus by position, +100 per second left.
- Controls: keyboard (arrows/WASD, Space/Shift gear, P pause, M mute), touch (◀ ▶ left; BRAKE, GAS, GEAR right; multi-touch; landscape; portrait shows a rotate hint), gamepad (stick/d-pad, RT/A, LT/B, X/Y).
- Audio (recorded files only, no runtime synthesis; v0.2.0: recorded CC0 assets): engine loop pitched by speed, skid loop, gravel loop, crash, bump, countdown beep, GO, checkpoint chime, fanfare, click, time-up buzzer, menu music loop. Same robustness as Pitchfork Panic pg3 (canPlayType, 4 s decode timeouts, gesture resume, silent fallback; OGG + MP3).

## Platform builds (`node tools/build.mjs`)
| Build | Folder / zip | SDK | Saves | Ads |
|---|---|---|---|---|
| web | `release/web/`, `release/checkpoint-comet-web-v0.2.0.zip` | none | localStorage (memory fallback) | none |
| crazygames | `release/crazygames/`, `release/checkpoint-comet-crazygames-v0.2.0.zip` | CG SDK v3 script tag in `<head>`; `init`, `loadingStart/Stop`, `gameplayStart/Stop`, `happytime` on a win, settings `muteAudio` listener | `SDK.data` (localStorage fallback) | `requestAd('midgame')` when leaving the results screen |
| playgama | `release/playgama/`, `release/checkpoint-comet-playgama-v0.2.0.zip` | `playgama-bridge.js` (@playgama/bridge 2.5.0, unmodified, SHA-256 checked by the build) first in `<head>`, `playgama-bridge-config.json` (placements `game_over`, `return_to_menu`); `initialize` (8 s timeout), `setGameLoadingProgress`, `game_ready`, `gameplay_started/stopped`, `level_started/completed/failed`, `player_got_achievement` on a win; AUDIO/PAUSE state listeners | Bridge storage only (memory fallback); build fails on localStorage/sessionStorage/indexedDB/cookie in game code | `showInterstitial('game_over')` leaving results, `('return_to_menu')` on Quit from pause |
| preview | `release/checkpoint-comet-preview-v0.2.0.html` | none (web) | localStorage | none — single file, audio inlined, runs from disk |
| pages-preview | `release/pages-preview/` (not zipped, not published) | none (web build only) | localStorage | none — visible PREVIEW badge on the title, `<title>` says PREVIEW, `robots noindex`, `.nojekyll`, README marked PREVIEW |

Ads fire only at natural breaks (leaving results, quitting to menu); during an ad the sim is frozen and audio muted (`onAd`). Platform pause freezes the sim and mutes. The build also fails if third-party racing marks appear in game.js/index.html, if `createOscillator` appears, if the Playgama build references CrazyGames or any external URL.

## Tuning reference (bot, `tools/calib.mjs`)
Autopilot laps ≈ 37–40 s (best 36.9 s); human times unmeasured. AI front-row car ≈ 45 s/lap (estimate from its speed cap, not measured directly). The bot won from P8 with 2 forced crashes (15 passes). Needs human playtesting — timer and AI pace are first guesses.

## Not in v0.2.0
Covers/preview videos, a separate race music track, human difficulty tuning, leaderboard, rewarded ads, localisation, banner of AI drivers' names, a real music track for racing (engine only), USPTO TSDR name check, Quill pass.

## Playable link status
- Earlier previews: none found in `/workspace/pixel` or the Pitchfork Panic notes (it was only run locally / uploaded to portals).
- Tried: Cloudflare quick tunnel (free, no account) — box blocks outbound port 7844 (QUIC and HTTP/2), never connected. localhost.run SSH tunnel (free, no account) — approved through the approval card, but the box's egress proxy closed port 22. No link was ever live.
- Not tried (needs Scott): GitHub Pages on the fecklesspleb account (public, under the brand), itch.io draft (account), portal previews (not allowed).

## What changed in v0.2.5 (2026-12-02, America/New_York) — Level 6, Maplewind Hollow
- Levels are data (`src/levels.js`), so the next content is a 6th track inside Checkpoint Speedway, not a sequel. Added: layout, palette (misty autumn dawn), scenery spec, 6 billboards, 6 new code-drawn sprites (maple, birch, fir, fern, moss rock, log pile). No third-party assets added, so no new license-log or credits entries are needed (art is original, drawn in code; row updated in `ASSET_LICENSES.md`).
- Difficulty: clock/AI/blocking/traffic >= L5, lives 3, P1 time = bot trial + ~1 % like L2-L5; checkpoint bonus 20 s (leg ~19 s) so a clean run keeps a small positive clock. Not human-tuned.
- Save: no schema change. A v0.2.3 save (5 unlocked) loads as-is; finishing L5 now unlocks L6; "ALL LEVELS CLEARED" moves to L6. L5 blurb no longer says "The final".
- Test: `TEST_PORT=8742 EVIDENCE_DIR=evidence/next-track node tools/test.mjs` (the port/evidence env overrides are new). `PORT=8741 node tools/calib.mjs 5` for the bot.

## What changed in v0.2.6 (2026-12-02, America/New_York) — L6 rename (CC-010)

- Level 6 renamed **Maplewind Hollow → Beechfire Hollow**. Gameplay, layout, palette, difficulty and saves are unchanged (levels are keyed by numeric id, not name). A v0.2.5 or v0.2.4 save still loads; L6, once unlocked, shows the new name.
- Billboard `bb_ranger` text: **FOREST SERVICE → RANGER STATION** (sub line still "WATCH FOR FALLEN LIMBS"). Generic roadside wording, not a named agency.
- No other gameplay, HUD, audio, or SDK changes. Version stamp only, plus this rename, in the product tree.
- CC-008 (GD credits "not bundled") is a portal-layer wording fix, applied when the v0.2.6 GameDistribution packages are built (see `/workspace/pixel/portals/`); it is not in the five Proof artifacts.
- Name search and CC-010 record: `notes/NAME_SEARCH.md`. USPTO not searched; no name is claimed cleared or trademarked.


## What changed in v0.2.7 (2026-12-02, America/New_York) — CC-009 + R to reset onto the track

- **CC-009 (Low).** Soft roadside sprites (bush, fern, etc.) used a 0.6 × top-speed/s drag, stronger than LO accel (1/3), so a car at rest inside one could never move and steering did nothing at speed 0. Reproduced by Proof on L1 and L6. Fix: keep the 0.6 drag at speed; when speed is ≤ 5% of top, cap the drag at 0.2 × top (below LO accel) and nudge the car toward the road. Hard sprites, crashes, and high-speed bush slowdown are unchanged.
- **R key:** during a trial or race (drive phase, not during a crash or countdown), R snaps the car to the centre of the road at the current distance, with a 2 s cooldown and a "BACK ON TRACK" flash. Listed on the How to play screen. Not a wreck undo and not a teleport along the track.
- This branch is not merged to master.


## What changed in v0.2.7 (continued, 2026-12-02, America/New_York) — polish + CG-racer additions

The 24 files already in `assets/audio/` (12 stems × OGG+MP3) were already recorded CC0, not synth. Runtime still has no oscillator. Only `music_menu` ("Pure Raceway" by MintoDog, CC0) existed, and it was also ducked during play. v0.2.7 adds a dedicated race loop: "Neon sign Circuit [Remake]" by the same author, CC0, as `music_race` (menus keep Pure Raceway, no ducking).

Art: CC0 sky photos (Poly Haven, sky-only crops, one per level), ambientCG road/ground/bark textures, and Josh Maines "2D Trees" (CC0 via OpenGameArt) for roadside trees and bushes, recolored per biome. Cars, billboards, HUD and some props stay code-drawn (cars got a light highlight pass; garage paints are looks only). Every new asset is in `ASSET_LICENSES.md`, `LICENSES.txt`, and the in-game Credits list. Credit-block / watermark pixels from the tree sheet are not shipped.

CG storefront additions (from the top-racer benchmark in `cg_quality_gap_2026-12-02.md` appendix A):
- Contextual tutorial: first-run key-cap overlay, pointer at the first checkpoint, "Press R to respawn" after a crash, canvas focus + "Click the game to play" nudge, touch RESET.
- Neon title treatment and glowing buttons.
- Garage: six cosmetic paints priced in coins; level cards show first-clear / replay coin reward and lock state. Handling is identical (labelled "looks only"). Save key unchanged; new fields default on old saves.
- Time-trial HUD: Record / Current / Diff, checkpoint counter n/N, split banner. Mid-lap splits are now recorded in qualifying. Ghost replay not included (not cheap enough to do well).
- Pause panel: Sound / Music / Gears toggles.
- CrazyGames covers recaptured from real v0.2.7 gameplay (Sunset Coast, mid-grid), with a saturated sunset wash and a large "CHECKPOINT SPEEDWAY" title; HUD chrome painted out so the title is the only cover lettering. Sizes: 1920×1080, 800×1200, 800×800.

CrazyGames touch detection (F6): `cg.js` `touchAllowed()` now uses `sdk.user.systemInfo.device.type` when the SDK reports it (mobile/tablet → true, desktop → false).

Not merged to master. Not deployed. Not uploaded to portals.

Further v0.2.7 additions (same day):
- **F7 / no ad on quit:** QUIT TO MENU, results MENU, and LEVELS no longer request a midgame/game_over ad. RACE AGAIN and NEXT LEVEL still do (natural break).
- **F8 / first-play skip:** the very first title START (and Space on the title, when a button is not focused) skips the time trial and starts a race at P4, with a short banner. After that, later starts, RACE AGAIN, NEXT LEVEL, `?unlockall=1`, and `__cc.start()` still go through qualifying. Old saves with any races already recorded are treated as first-play-done. Save key unchanged; `hints.firstRaceDone` defaults on migrate.
- **F2 juice (light):** bump shake, a brief white flash on crash, and a "PASSED +pts" float. Speed lines, clock flash and split banners were already in this branch.
- Test harness: `dbg.manual` only drains the leftover rAF accumulator on the first manual frame (not every tick), so 144/240 Hz gear taps still step. CC-009's rest-in-bush check now clears hard scenery ahead and measures after ~2 s, so a later tree crash cannot be mistaken for a soft-lock.

Further v0.2.7 (same day) — Scott playtest, 2 Dec 2026:
- **Game-over (no auto-restart):** out of lives opens a game-over screen (score, Restart, Quit). It does not auto-restart. Restart may show a midgame ad and then `gameplayStart`s the same race with full lives and the same grid slot. Quit returns to the title with no ad. `gameplayStop` / Playgama `gameplay_stopped` fire when the screen appears. Keyboard, gamepad and touch, default focus on Restart.
- **Difficulty ease:** L1 start/cp 32/15 → 34/17; L2 32/14 → 34/16 (L2 is no longer tighter than L1); L3 32/16 → 32/17; L4 28/17 → 30/18; L5 28/18 → 28/19; L6 stays 28/20. Lives and AI pace are unchanged.
- **Mobile controls / assist:** larger touch pads and pause button; touch steer snaps (no lerp) at 2.2× vs 2.0× keyboard lateral; when `touchAllowed()` is true (or touch UI is on and the SDK type is unknown), +2 s per checkpoint and off-road decel ×0.65 / limit ×1.25. Desktop and `touchAllowed()===false` are unchanged.
