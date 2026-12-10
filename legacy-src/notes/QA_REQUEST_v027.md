# QA request — Checkpoint Speedway v0.2.7

Date: 2026-12-02, America/New_York. Branch `v0.2.7` only (do not merge to master). Do not deploy Pages. Do not upload to itch / Playgama / CrazyGames / Y8 / GameDistribution.

v0.2.6 (Beechfire Hollow rename) is already with Proof (`QA_REQUEST_v026.md`). This request is **only** for v0.2.7.

## What's new (please work top to bottom)

1. **CC-009** — a car at rest inside a soft roadside sprite (bush/fern) can accelerate again. High-speed bushes still slow you. Please try to reproduce the old soft-lock on L6 and L1 (stop in a fern/bush, hold gas). R is not required to escape a bush.
2. **R respawn** — during a trial or race (drive phase, not countdown/crash), R snaps you onto the track at the current distance, 2 s cooldown, "BACK ON TRACK". Touch: RESET. After a crash, a "Press R to respawn" (or "Tap RESET…") tip should appear.
2b. **Game-over (Scott, desktop, Dec 2):** when you are out of lives, do **not** auto-restart. You should see a game-over screen with the score, Restart and Quit. Both work with keyboard, gamepad and touch; Restart is focused by default. See the Human playtest section.
2c. **Difficulty and mobile (Scott, desktop + real phone, Dec 2):** early clocks are more generous; touch pads are larger and snap immediately; mobile gets a small assist. See the before/after table. Please recheck feel.
3. **Control hint / focus** — first run shows key caps (↑ gas, ←/→ steer, ↓ brake, R, P, Space) and a pointer at the first checkpoint. Fades after a key or ~8 s. If the game does not have focus, "Click the game to play" after ~3 s.
4. **SDK device type + no ad on quit (F6 + F7)** — CrazyGames touch UI follows `sdk.user.systemInfo.device.type` when the SDK reports it (mobile/tablet on, desktop off). **QUIT TO MENU, results MENU, and LEVELS must not request an ad.** RACE AGAIN and NEXT LEVEL still may (natural break).
5. **Juice** — speed lines above ~70% speed; clock flash and split banner at checkpoints; a small shake on bumps; a white flash on crash; "PASSED +pts" when you overtake.
6. **First-play qualifying skip (F8)** — on a **fresh** save, the first title START skips the time trial and puts you in a race at **P4** ("RACE! First race — starting P4…"). The next title START, RACE AGAIN and NEXT LEVEL use the normal time trial. `?unlockall=1` always uses the trial.
7. **Pause toggles** — pause panel has Sound / Music / Gears.
8. **Music** — menus: "Pure Raceway" (MintoDog, CC0). Races: "Neon sign Circuit [Remake]" (same author, CC0). The previous 24 audio files were already real CC0 recordings (not synth). Please listen (F10).
9. **Art pass** — photo skies, textured road/grass, CC0 tree/bush sprites (Poly Haven, ambientCG, Josh Maines). Cars, billboards, HUD and some props stay code-drawn. Credits and LICENSES.txt list every asset.
10. **Garage / coins / skins** — finish a race to earn coins (first clear pays more; amount and lock state are on each level card). Garage paints are **looks only — same handling**. Old saves should load (coins 0, Factory Red equipped).
11. **Covers** — new CG covers from real gameplay frames (hero car, saturated sunset, big CHECKPOINT / SPEEDWAY). Check they stay readable when shown small, and that leftover HUD text is gone.
12. **Time-trial HUD** — Record / Current / Diff, CP n/N, checkpoint banner with split. No ghost replay.

Also re-check L1–L6 regression, billboard readability at phone size, and that v0.2.5 / v0.2.4 / v0.2.6 saves still load.

## Artifacts (do not upload)

| Artifact | Path | Bytes | sha256 |
|---|---|---|---|
| Web zip | `/workspace/pixel/racer/release/checkpoint-speedway-web-v0.2.7.zip` | 5,273,632 | `3cb860ff9960cbd366c9d3407556aa732b30c93834910876a6173916283df286` |
| CrazyGames zip | `/workspace/pixel/racer/release/checkpoint-speedway-crazygames-v0.2.7.zip` | 5,091,009 | `491760de799ee48544996503259ec81127f8f1569cd1aad18fb73103f9a82c6b` |
| Playgama zip | `/workspace/pixel/racer/release/checkpoint-speedway-playgama-v0.2.7.zip` | 5,220,301 | `93631f23712d08a3a789f844c91b60acfdcb2fdb289cc058cd68b18007990746` |
| Standalone preview HTML | `/workspace/pixel/racer/release/checkpoint-speedway-preview-v0.2.7.html` | 7,245,546 | `3c0fd4728e6c683012dda8c8e3dc7f6d89ec160e67fde9d19208bfeb49604356` |
| Pages folder | `/workspace/pixel/racer-pages-v0.2.7/` (also `release/pages-preview/`) | 56 files, 5,378,826 B | game.js `edba89030bfd7f70dda3f12030e3bfb8db34f16b1b4f0810d238de9c9d6b8743`; index.html `55bc1877a0c01ae8529707bf839e56bf0f4fd395e2411d717dcfb2554355650a` |
| CG folder build | `/workspace/pixel/racer/release/crazygames/` | same as the CG zip contents | |

CG covers (from real gameplay, composited title; not inside the game zips):

| File | Size | sha256 |
|---|---|---|
| `portal/crazygames/covers/cover_landscape_1920x1080.png` | 1920×1080, 543,385 B | `0fe038677531b4141032d55200f759083411568bd7610c1a99868316929b7f12` |
| `portal/crazygames/covers/cover_portrait_800x1200.png` | 800×1200, 521,874 B | `b55705bbaa3f24631a9ce726cf332afad39d499bec9360932206b84364ea0b59` |
| `portal/crazygames/covers/cover_square_800x800.png` | 800×800, 390,557 B | `69fee815b63c88aa0e2671ebec64303d85f9e01025ce35dd0c994d47f84bd4ff` |

Preview videos were **not** recaptured in this pass. Portal packages (itch / GD / Y8) were **not** rebuilt for v0.2.7.


## Human playtest (Scott, Dec 2, 2026, v0.2.6)

1. **Desktop.** Quote, verbatim: "When out of lives it should prompt the user to restart or quit not auto restart." **Fix:** out of lives now opens a game-over screen (final score, Restart, Quit). It never auto-restarts. Restart may show a midgame ad (cooldown still applies) and starts the same race with full lives and the same grid; Quit returns to the title with no ad. Keyboard (arrows, Enter, R, Esc, Q), gamepad (d-pad, A, B) and touch; default focus on Restart. CrazyGames `gameplayStop` and Playgama `gameplay_stopped` fire when the screen appears; `gameplayStart` fires again on Restart. Logged in `notes/PLAYTESTS.md`.
2. **Desktop and a real phone (model unknown).** Quote, verbatim: "It's difficult to pass, especially on mobile." **Fix:** easier early clocks and a gentler ramp (L1 stays easy; L6 still a real challenge); larger, snappier mobile controls; a mobile-only assist. Please recheck difficulty and mobile feel. Logged as two playtests in `notes/PLAYTESTS.md`.

Please also confirm: game-over does not auto-restart if you wait; both buttons work with a keyboard, a gamepad and a finger; Quit never shows an ad; Restart may.

## Difficulty and mobile — before / after (real numbers)

**Clock allowances** (desktop / no mobile assist). "CP1 clock" is the autopilot's remaining time at the first race checkpoint (from the Pixel suite; the later forced-crash in that same run is ignored for this number). Finish slack is estimated as `start + 8×cpExtend − 3×clean trial lap`. Before = 2026-12-02 9:56 AM ET suite (clocks still at v0.2.6). After = 2026-12-02 10:22 AM ET suite (eased clocks). Trial laps were unchanged within 0.02 s.

| Level | Before start + cp (s) | After start + cp (s) | Before CP1 clock (s) | After CP1 clock (s) | Before estimated finish slack (s) | After estimated finish slack (s) |
|---|---|---|---|---|---|---|
| 1 Sunset Coast | 32 + 15 | 34 + 17 | 33.6 | 37.5 | 36.0 | 54.0 |
| 2 Glimmer Bay | 32 + 14 | 34 + 16 | 32.0 | 36.1 | 26.6 | 44.6 |
| 3 Rustwind Mesa | 32 + 16 | 32 + 17 | 31.3 | 32.2 | 21.0 | 29.0 |
| 4 Whitepine Pass | 28 + 17 | 30 + 18 | 27.2 | 30.2 | 16.2 | 26.2 |
| 5 Cinder Crown | 28 + 18 | 28 + 19 | 26.3 | 27.2 | 10.8 | 18.8 |
| 6 Beechfire Hollow | 28 + 20 | 28 + 20 | 28.0 | 28.1 | 11.6 | 11.6 (unchanged) |

Clean trial laps (autopilot): before L1 38.67, L2 39.15, L3 46.35, L4 49.27, L5 53.73, L6 58.82 s; after L1 38.67, L2 39.13, L3 46.35, L4 49.27, L5 53.75, L6 58.82 s. A 3-lap race adds time at 8 of 9 checkpoints (the finish line does not). The autopilot still finished every level after the change (same suite; mid-race forced crash still applies, so finish position is not a clean-run metric).

**Mobile assist** (only when the SDK device type is mobile/tablet, or when the touch UI is on and the SDK does not report a type): +2 s per checkpoint and off-road deceleration ×0.65 / limit ×1.25. Desktop is unchanged.

**Touch controls** (sizes at the CC-006 test viewport, 851×393 CSS px, 21 px bottom inset):

| Control | Before | After |
|---|---|---|
| Steer left / right | cap 130×140 (at this viewport 130×118) | cap 168×180 (at this viewport 168×149) |
| GAS | cap 150×160 (150×134) | cap 190×200 (190×157) |
| BRAKE | cap 110×100 (110×86) | cap 140×130 (140×102) |
| Pause | 44×44 | 56×56 |
| Steer response | shared lerp, rate 10 / s (~100 ms) | touch snaps immediately (no lerp); keyboard/gamepad lerp unchanged |
| Touch steer rate | lateral `2.0 × speed` | lateral `2.2 × speed` |

Please re-check difficulty and mobile feel on a phone. The Pixel suite after this change will also record CP1 slack and whether the autopilot still finishes each level.

## Unverified / out of scope

- Real phones, Safari, Edge, live ads/iframes, Add to Home Screen, 144 Hz smoothness on a real display
- Human difficulty / feel of L6 (20 s checkpoint slack unchanged)
- USPTO / trademark clearance
- By-ear loudness of the new race track vs the menu track (please listen)
- Ghost replay (intentionally not built)
- Pages is still live at v0.2.4 and must stay there
- Pixel automated suite: **260/260 PASS** (`TEST_PORT=8745 EVIDENCE_DIR=evidence/v0.2.7 node tools/test.mjs`, 2026-12-02 10:33 AM ET). Please still do the human checks above.
