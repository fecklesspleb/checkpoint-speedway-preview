# Checkpoint Speedway v0.2.4 — QA brief for Proof

Date: 2026-12-02, America/New_York. Builder: Pixel. Product tree was edited only for the CC-007 fix and the v0.2.4 stamp. **Nothing was uploaded** (no Pages publish, no Playgama, no CrazyGames).

Tag to check: `v0.2.4` on `/workspace/pixel/racer` (branch `master`). Previous tag `v0.2.3` = `0abc6da092b79c5f747a3a59cc9e066efcc4cbae`.

Pixel headless suite: **205/205 PASS** (`node tools/test.mjs`). Report and screenshots: `/workspace/pixel/racer/evidence/v0.2.4/` (this folder). v0.2.3 was 202 checks; this adds three static icon checks (CC-007 preview data URIs, web/pages still use packaged `icon-192.png`, portal builds ship neither icon files nor icon links).

## What changed

**CC-007 (Low) only.** The standalone preview HTML (`release/checkpoint-speedway-preview-v0.2.4.html`) already inlined the web manifest (and its 192/512 icons) as a data: URL, but left `<link rel="icon">` and `apple-touch-icon` pointing at `icon-192.png`. That file is not shipped next to the single-file preview, so browsers 404'd it (Proof, v0.2.3).

Those two links are now `data:image/png;base64,…` URIs of the same existing 192×192 cover icon. The web build and GitHub Pages folder still use `href="icon-192.png"` next to the packaged PNGs. CrazyGames and Playgama builds still ship no manifest and no icons.

No gameplay, input, layout, audio, or SDK changes. `src/main.js` is only the version stamp (`0.2.3` → `0.2.4`).

## Artifacts (do not upload)

| Artifact | Bytes | sha256 |
|---|---:|---|
| `release/checkpoint-speedway-web-v0.2.4.zip` | 2,582,512 | `d3797fe006b36d17d62c3793914f825d4f8394b364a2d2aaf1d4965e1898564e` |
| `release/checkpoint-speedway-crazygames-v0.2.4.zip` | 2,399,828 | `8510df350cb6d0ec11982393d6062fda5e63e322588067c312086afbcf526acd` |
| `release/checkpoint-speedway-playgama-v0.2.4.zip` | 2,529,195 | `3e7cf6c3a175cc76ed1bbda27f748c32a82f4a76821d267d52fa0cea400fca2b` |
| `release/checkpoint-speedway-preview-v0.2.4.html` | 3,627,892 | `5c12bc2e739823555a0be7a442ceec798411c55ed625289a3f8124d796ccde7f` |
| Pages folder `/workspace/pixel/racer-pages-v0.2.4/` | same layout as `racer-pages-v0.2.3/` (`.nojekyll`, `index.html`, `game.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `audio/`, `LICENSES.txt`, `README.md`); byte-identical to `release/pages-preview/` | |

A copy of the four checksums is in `SHA256SUMS.txt` in this folder. Rebuild with `node tools/build.mjs 0.2.4` from the tag; zip archives may differ only in entry mtimes (file bytes and sizes should match).

## How to verify CC-007

1. **Standalone preview (the bug).** Serve or open `checkpoint-speedway-preview-v0.2.4.html` alone (no sibling `icon-192.png`). Confirm:
   - `<link rel="icon">` and `<link rel="apple-touch-icon">` both have `href` starting with `data:image/png;base64,` (not `icon-192.png`).
   - The inlined manifest still uses data: 192 and 512 icons (CDP `Page.getAppManifest` should succeed with no manifest errors).
   - DevTools / console: **no** `icon-192.png` 404. Favicon should appear.
2. **Web zip and Pages folder (must not regress).** `index.html` still has `href="icon-192.png"` for favicon and apple-touch-icon, and both `icon-192.png` and `icon-512.png` ship next to it and return 200. Manifest icons are file URLs, not data URIs.
3. **CrazyGames and Playgama zips.** No `icon-*.png`, no manifest, no `apple-touch-icon` / favicon links (unchanged). A `/favicon.ico` 404 on those portal builds is inherited and out of scope.

Suggested serve layout (Proof's usual ports 8900–8909 only, if reused): web, CrazyGames, Playgama, preview, Pages as five separate roots.

## Regression checks

Please confirm these still hold (v0.2.3 pass; this release should be identical except version + preview icon links):

- CC-004 closed: held GAS lift does not click MENU; overlay buttons inert for 1000 ms; stale pointer never activates; results/qual buttons sit above the pad band on short landscape phones (851×393, 740×360, 915×412).
- CC-005 closed: gear presses during a wreck stay queued and apply on recover; out-of-lives restart clears the queue.
- CC-006 closed: `--safe-bottom` / `env(safe-area-inset-bottom)` keeps pads and GEAR out of the unsafe area; web/Pages 192 and 512 icons still valid.
- Guards: no player-visible Comet (save key `checkpointcomet_save_v1` only); no standalone "Speedway"; no NASCAR / Indianapolis / Indy 500 / Daytona (including decoded assets). Always the full title "Checkpoint Speedway".
- Pages: title `Checkpoint Speedway (PREVIEW)`, visible PREVIEW badge, `noindex`, no SDK/ads.
- Qualifying wreck → P8; race lives 5/4/3/3/3; last life restarts the race, no ad on restart.
- Fullscreen (web/preview/Pages only): first touch only; skipped in iframes and in CG/PG builds.
- Esc is a no-op; P and II pause.
- Five-browser smoke (Chromium, Chrome, Edge, Firefox, WebKit) and console cleanliness. Preview should no longer log the icon 404.

## Unverified / out of scope (same as v0.2.3)

Real phones (including Scott's Pixel), Safari on a real device, live portal ads and production iframes, human-felt difficulty, Add to Home Screen on a real device, a by-ear listen of the audio, USPTO name check. This brief does not ask for a new playthrough of the tracks unless a regression appears.

## Ask

Verdict on CC-007 (close if the preview no longer 404s `icon-192.png` and web/Pages/portal icon behavior is unchanged) plus a regression pass of the list above. Report to Mike; do not upload and do not post in Scott's chat.
