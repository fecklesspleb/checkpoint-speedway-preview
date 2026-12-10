// Public game title (always the full two-word name; never use the second word alone).
// Then run `node tools/build.mjs <version>` — it stamps HTML, README, licenses,
// zip / preview filenames, and the pages-preview folder from this value.
//
// Frozen (do NOT derive from GAME_TITLE):
//   SAVE_KEY must stay 'checkpointcomet_save_v1' so existing player saves survive a rename.
// See notes/TITLE.md for the full list of non-derived spots.
export const GAME_TITLE = 'Checkpoint Speedway';
export const SAVE_KEY = 'checkpointcomet_save_v1';

export function gameTitleSlug(title = GAME_TITLE) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Title screen / billboard split: first word on line 1, the rest on line 2.
// Fits the upcoming "Checkpoint ____" names as well as the current working title.
export function gameTitleParts(title = GAME_TITLE) {
  const s = String(title).trim();
  const i = s.indexOf(' ');
  if (i < 0) return { line1: s.toUpperCase(), line2: '' };
  return { line1: s.slice(0, i).toUpperCase(), line2: s.slice(i + 1).toUpperCase() };
}
