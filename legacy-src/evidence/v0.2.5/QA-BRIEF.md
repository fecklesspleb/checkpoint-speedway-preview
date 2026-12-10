# Checkpoint Speedway v0.2.5 — QA brief for Proof

Date: 2026-12-02, America/New_York. Builder: Pixel. **Nothing was uploaded or published** (no Pages, Playgama, CrazyGames, no push). Report to Mike, not Scott.

Where: git worktree `/workspace/pixel/racer-nt`, branch `next-track`, tag `v0.2.5` (resolve with `git -C /workspace/pixel/racer-nt rev-parse v0.2.5`; the tag commit contains this brief). It is **not** merged to `master`; `/workspace/pixel/racer` (v0.2.4) is untouched. History: v0.2.4 (`78470b9`) merged into `next-track`, which already carried the Level 6 commit `4cd94fc` (on top of v0.2.3 `0abc6da`).

Pixel headless suite: **237/237 PASS** (`TEST_PORT=8742 node tools/test.mjs`; v0.2.4 was 205). Report + screenshots: `evidence/v0.2.5/` (this folder). Build guards pass (title, no racing marks, no `createOscillator`, Playgama build has no CG/external URLs, no standalone "Speedway").

## What changed vs v0.2.4

1. **Level 6, Maplewind Hollow** (`src/levels.js`, `src/sprites.js`). A sixth track, 6 pips. Misty autumn forest at dawn, 2075 segments, stacked extreme hairpins (497 hard-curve segments vs L5's 445), brows up to 90, log piles / moss rocks on the apex (hazard density .15). Six new billboards (HOLLOW CIDER, LEAF TURNER INN, OLD ELM SAWMILL, HAY RIDES, FOREST SERVICE, MAPLE CUP · ROUND 6) and six new code-drawn sprites (maple, birch, fir, fern, moss rock, log pile). Board text audit now covers 35 boards.
2. **Difficulty (cfg):** P1 time 59.4 s (autopilot trial 58.8 s, +1 %, same margin as L5's 54.3 vs 53.7), grid step 7 %, qualifying limit 87 s, 3 lives, rivals .96 / .16 / .043, blocking 1.0, 9 traffic cars. **Race clock: 28 s at GO, +20 s per checkpoint (a leg is about 19 s for a clean bot run).** Not human-tuned.
3. **Unlock flow:** finishing an L5 race now unlocks L6 ("LEVEL 6 UNLOCKED: Maplewind Hollow", NEXT LEVEL leads to it). "ALL LEVELS CLEARED" now appears after L6, with no NEXT LEVEL. Fresh save: 1 unlocked, 5 locked. `?unlockall=1` opens 6.
4. **L5 blurb:** no longer says "The final:" now "A volcanic night ridge under the aurora. Everything, at full speed."
5. **Save compatibility:** no schema change (`v:2`, key `checkpointcomet_save_v1` frozen). A v0.2.3/v0.2.4 save with 5 unlocked and L5 records loads unchanged with L6 still locked (tested). v1 migration still passes.
6. **Credits / LICENSES: unchanged on purpose.** L6 art is code-drawn, so nothing is added to `src/credits.js` or `notes/LICENSES.txt` (`src/credits.js` is byte-identical to v0.2.4; test-enforced). Internal log `notes/ASSET_LICENSES.md` only lists the new track / boards / sprites as "original, drawn in code".
7. **Test tooling:** `tools/test.mjs` honours `TEST_PORT` and `EVIDENCE_DIR`; `tools/calib.mjs` honours `PORT`. Version stamp 0.2.5 in `package.json`, `src/main.js`, README, build notes.

New automated checks (32 more than v0.2.4): L6 data / sprite coverage / own billboards, difficulty not easier than L5, road geometry, content-safety regex (no racing marks, real tracks, real brands, no standalone "Speedway"), L5 → L6 unlock and finale, v0.2.3-save compatibility, 6-level loops (trial, race, qualifying wreck, lives/restart), and a credits check (every `assets/audio_src` file's author is credited in-game and in LICENSES.txt, still exactly 5 entries, nothing for Level 6, all three builds ship identical LICENSES.txt).

## Artifacts (do not upload)

| Artifact | Bytes | sha256 |
|---|---:|---|
| `/workspace/pixel/racer-nt/release/checkpoint-speedway-web-v0.2.5.zip` | 2,583,934 | `f0d28a9af35b0e9f5752c46b989f8e8240ca48d9e4385bc28b676fed66d11ea7` |
| `/workspace/pixel/racer-nt/release/checkpoint-speedway-crazygames-v0.2.5.zip` | 2,401,211 | `bf9943bc2678df9f751d94e7b7f28225b22e42dcc5eedc2a50d6b47801ba1ddc` |
| `/workspace/pixel/racer-nt/release/checkpoint-speedway-playgama-v0.2.5.zip` | 2,530,618 | `0e97a82d54fe0614c6c0c6cbf2db19b5f668b9241ae42237605ce1ff6459671f` |
| `/workspace/pixel/racer-nt/release/checkpoint-speedway-preview-v0.2.5.html` | 3,632,751 | `d8a93c4dfdcbc56c95b4bc52baa82f97f74301cbced26e5cdab02045913897cc` |
| Pages folder `/workspace/pixel/racer-pages-v0.2.5/` (32 files, 2,663,813 bytes, byte-identical to `release/pages-preview/`; `game.js` sha256 `daa53938e6a6e67ed76f70573a614bfb4891ec8e11b21995279cb2e92f16abd0`, `index.html` `4887e6976b34cc163fe1dc51ff5b8d7006cdc06895e947c96834367339cf7ca9`) | | |

The four hashes are also in `SHA256SUMS.txt` here. Rebuild: `node tools/build.mjs 0.2.5` from the tag (zip bytes may differ only by entry mtimes).

## Asks for Proof

### A. Human-feel difficulty on L6 (the main ask)
Play Maplewind Hollow by hand (keyboard and, if possible, touch), Auto gears, fresh save via `?unlockall=1` (or unlock through L5). The numbers above come from the autopilot only.
- **Clock slack:** +20 s per checkpoint against a ~19 s clean leg, 28 s at GO. Report whether an ordinary clean-ish run reaches each checkpoint with time left, how often a single wreck (3 lives) ends the race on the clock, and the clock reading at each checkpoint on 2–3 runs.
- Qualifying: P1 is 59.4 s; is P1 achievable for a skilled but human lap, and is P8 for a casual one? Does one wreck → back of grid still feel fair?
- Is L6 clearly harder than L5, not unfair? Note the section(s) that kill runs (candidates: the stacked X-strength hairpins in the opening third and the log piles near apexes).
- Verdict options: tuning OK / clock too tight (suggest +22–24 s) / too loose.

### B. Billboard readability at phone size
All six L6 boards (and the longest L1–L5 ones) at 740×360, 851×393, 915×412 landscape, in the web build and the single-file preview. The pixel audit shows no ink outside the panel at 0.1×–3.5×; the human question is whether the text can be read at driving distance on a phone. Check especially OLD ELM SAWMILL (long sub line, shrinks) and MAPLE CUP · ROUND 6 (wraps to two lines).

### C. Regression, L1–L5
- L1–L5 each: trial → grid → race → checkpoint → crash/lives → results; P1 time reachable by the autopilot (part of the suite) and the numbers unchanged: lives 5/4/3/3/3, P1 39.8 / 40.1 / 47.3 / 50.0 / 54.3.
- L4 still has snowy pines (the new fir is a separate sprite; `pine` was only parameterised).
- Save: existing 5-unlocked save keeps records; NEXT LEVEL after L5 goes to L6; level select shows 6 cards, 6 pips, L6 locked until L5 is cleared.
- v0.2.4 items still hold: CC-007 (preview favicon + apple-touch-icon are `data:image/png;base64,`, web/Pages still link `icon-192.png` and ship it, portal builds ship neither), CC-004 tap-through, CC-005 gear during wreck, CC-006 safe area.
- Credits screen (web, CrazyGames, Playgama): the five audio entries and nothing about Level 6; Playgama has no CG or external URL.
- Console clean on all builds; five-browser smoke (Chromium, Firefox, WebKit).

## Unverified (same as before, plus)
Real phones (including Scott's Pixel), Safari on a real device, live portal ads and production iframes, human-felt difficulty (asked in A), Add to Home Screen on a real device, a by-ear audio listen, USPTO / name check for "Maplewind Hollow" (an in-game track name; no clearance claimed), and the visual look of L6 beyond a few headless screenshots (`evidence/next-track/62_*`, `63_*`, and `evidence/v0.2.5/` run screenshots).

## Report
Verdict per ask (A–C) plus any new CC-### findings. Report to Mike; do not upload and do not post in Scott's chat.
