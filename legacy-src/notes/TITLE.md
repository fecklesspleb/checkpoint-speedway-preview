# Title and rename notes

The public game title is the single string `GAME_TITLE` in `src/config.js` (currently **Checkpoint Speedway**).
Change that one line, then run `node tools/build.mjs <version>`. The build stamps:

- `index.html` `<title>`, title-screen `<h1>`, and the credits game name
- in-game displays (title screen, credits, the on-track title billboard) via the same module
- `README.md`, this file, `notes/LICENSES.txt`, and the first heading of the other notes files
- `package.json` `name` (the slug **checkpoint-speedway**)
- zip and single-file preview names: `release/checkpoint-speedway-<platform>-v<version>.zip`, `release/checkpoint-speedway-preview-v<version>.html`
- `release/pages-preview/` README and `<title>` (adds "PREVIEW")

Runtime code imports `GAME_TITLE` from `src/config.js`. Do not hard-code the public title in new UI.

Always use the full two-word title in UI, HTML `<title>`, credits, README, meta and filenames (e.g. `checkpoint-speedway-web-v0.2.1.zip`). Never use the second word alone. The title screen stacks the two words (`CHECKPOINT` / `SPEEDWAY`) but both are always present. Build guards reject a standalone "Speedway" and the marks NASCAR, Indianapolis, Indy 500 and Daytona.

## Frozen / not derived from `GAME_TITLE`

- **Save key `checkpointcomet_save_v1`** — must never change or be derived from the title, so existing player saves survive a rename. Enforced by `tools/title.mjs`.
- **Repo name and GitHub Pages URL** — renamed later in one pass when the final name is picked. Not touched by this build.
- **Historical artifacts**: git tags (v0.1.0 / v0.2.0), old evidence folders, and v0.2.0 zip names recorded in `notes/BUILD_NOTES.md` (`checkpoint-comet-*-v0.2.0.zip`). Leave them; they name files that already existed.
- **Helper scripts** that point at an old preview path (e.g. `tools/filetest.mjs` still names a v0.1.0 `checkpoint-comet-preview` file). Leave them.
- **Playgama `playgama-bridge-config.json`** — placement ids only, no game title.

In-world names no longer use that word: Level 5 is **Cinder Crown** (Basalt Crown was skipped because ASTEK Dune Rally, a Quest VR racer, already has a mission of that name). The old Cola / Cup Finals boards are now **Bolt Cola** and **Crown Cup Finals**. The title billboard id is `bb_title`.
