# Checkpoint Speedway v0.2.6 — QA request for Proof

Date: 2026-12-02, America/New_York. Builder: Pixel. **Do not upload, publish, or deploy** (no Pages, no itch / Playgama / CrazyGames / GD / Y8). Report to Mike.

Tag: annotated `v0.2.6` → commit `404a856f81326b39c2ab77e466c650bc23c4f7e6` on `master` (and `next-track`; fast-forward merge). Worktree `/workspace/pixel/racer`. Previous: `v0.2.5` = `2a940e0` (Maplewind Hollow). Pixel suite: **239/239 PASS** (`TEST_PORT=8742 node tools/test.mjs`). Report + screenshots: `evidence/v0.2.6/`.

Pages was **not** updated. The live preview https://fecklesspleb.github.io/checkpoint-speedway-preview/ is still v0.2.4 (`var Da="0.2.4"` in game.js, Last-Modified 2026-12-02 11:54 UTC).

## What changed (product)

Rename only. No physics, clock, lives, layout, art, or audio changes.

- Level 6 display name: **Maplewind Hollow → Beechfire Hollow** (HUD, level select, unlock line, results). Saves use numeric ids (`levels[6]`), key still `checkpointcomet_save_v1`, so v0.2.5 / v0.2.4 / v0.2.3 saves load unchanged; once L6 is unlocked the UI shows the new name.
- Billboard `bb_ranger`: **FOREST SERVICE → RANGER STATION** (sub line still "WATCH FOR FALLEN LIMBS"). Internal id unchanged.
- Reason: Proof CC-010 (advisory). Name search and rejected alternatives: `notes/NAME_SEARCH.md`. USPTO not searched; no name is claimed cleared or trademarked.
- `src/credits.js` and `notes/LICENSES.txt` are unchanged (L6 art is still code-drawn; no new third-party asset).

## CC-008 (portal packages only)

Pure credits-text fix, **not** in the five main artifacts (those have no GD layer). On branch `portals` (`b0d5db2`, after merging v0.2.6): in-game GD credits no longer say the SDK is "not bundled". They now say the primary (vendored) build ships `gd-sdk/main.min.js` and the CDN build loads the same official SDK at runtime. File: `src/platform/gd.js`.

## Artifacts (do not upload)

| Artifact | Bytes | sha256 |
|---|---:|---|
| `/workspace/pixel/racer/release/checkpoint-speedway-web-v0.2.6.zip` | 2,583,940 | `f43152885ea404c4134295284fb97b7ce1d583445701a945a7d4b08839beb080` |
| `/workspace/pixel/racer/release/checkpoint-speedway-crazygames-v0.2.6.zip` | 2,401,217 | `e90931b9a81b0dc82bbb707ddbe29edaf17ba28a90fbcc2f9ca0ce260e781dfd` |
| `/workspace/pixel/racer/release/checkpoint-speedway-playgama-v0.2.6.zip` | 2,530,625 | `becc4967c678044e168a1f0a14d2166433696d465a69f68e5a0418bc567420fc` |
| `/workspace/pixel/racer/release/checkpoint-speedway-preview-v0.2.6.html` | 3,632,751 | `bc70b97f49362a45d083510563096ce379537cefb581385c261bd24e9c6f2047` |
| Pages folder `/workspace/pixel/racer-pages-v0.2.6/` (32 files, 2,663,813 bytes, byte-identical to `release/pages-preview/`; `game.js` `a01b389a250642d01aace28fbb0a6684d1254cb50af0535c545dcbcac4a40bd3`, `index.html` `4887e6976b34cc163fe1dc51ff5b8d7006cdc06895e947c96834367339cf7ca9`) | | |

CrazyGames folder build: `/workspace/pixel/racer/release/crazygames/` (same contents as the CG zip).

Portal packages (Checkpoint Speedway only; Pitchfork Panic zips were not rebuilt):

| Artifact | Bytes | sha256 |
|---|---:|---|
| `/workspace/pixel/portals/itchio/checkpoint-speedway/checkpoint-speedway-web-v0.2.6.zip` | 2,583,940 | `f43152885ea404c4134295284fb97b7ce1d583445701a945a7d4b08839beb080` (identical to the official web zip) |
| `/workspace/pixel/portals/gamedistribution/checkpoint-speedway/checkpoint-speedway-gamedistribution-v0.2.6.zip` | 2,596,953 | `3019496f9d3fa187a590c8348008805dfad3b30ba4a8f0d055e4c92b1d6e11e7` |
| `/workspace/pixel/portals/gamedistribution/checkpoint-speedway/checkpoint-speedway-gamedistribution-cdn-v0.2.6.zip` | 2,401,822 | `c212feac96b30b298007f578d234dc3be672d13de18f05a6ad40dfc30ae37b24` |
| `/workspace/pixel/portals/y8/checkpoint-speedway/checkpoint-speedway-y8-v0.2.6.zip` | 2,401,697 | `61651b046a66b0a369b418e6358b6d0fdf106e45e9cc0e848fffb06975765d09` |

GD/Y8 zips still have placeholder dashboard IDs (`fill_ids.sh` after account creation; not done).

## Ask (quick recheck)

1. **Name strings:** "Beechfire Hollow" is the Level 6 name in the HUD, level select, unlock line, and results. "Maplewind Hollow" and "FOREST SERVICE" do not appear in the five artifacts or portal zips. The L6 ranger board reads **RANGER STATION**. "Checkpoint Speedway" still always in full; no POLE POSITION / OUTRUN / real tracks or brands.
2. **Saves:** a v0.2.5 save (6 unlocked, L6 records) and a v0.2.4 / v0.2.3 save (5 unlocked) load; records and settings survive; L6 shows the new name when unlocked; L6 stays locked on a 5-unlocked save until L5 is finished.
3. **L6 still plays:** trial → grid → race on Beechfire Hollow (clock / lives / layout should feel like v0.2.5). A short L1–L5 smoke is enough; this is not a difficulty retune.
4. **CC-008 (GD packages only):** vendored zip credits must not say the SDK is "not bundled"; they should mention `gd-sdk/main.min.js`. CDN zip credits should still describe the runtime load. Gameplay on GD/Y8/itch is a smoke, not a full portal pass.

## Unverified

Real phones, Safari, live ads/iframes, USPTO/TESS for "Beechfire Hollow", human difficulty (unchanged from v0.2.5 models), audible listen, Pages (not deployed). CC-009 (soft-lock in a bush/fern) is **not** in this build; that is v0.2.7 on a branch, not merged.
