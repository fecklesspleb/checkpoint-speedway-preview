# Track and billboard name search (v0.2.6)

Date: 2026-12-02, America/New_York. Web search only (no USPTO / TESS). **No name is claimed cleared or trademarked.** Lex rules: fictional tracks and sponsors only; no real circuits or brands; always the full title "Checkpoint Speedway".

## CC-010 (advisory, from Proof on v0.2.5) — recorded, not a rename of shipped history

Proof flagged that **"Maplewind Hollow"** is also the name of a small open-source game project, and that the **"FOREST SERVICE"** billboard uses a real agency's generic name. No trademark was found; USPTO was UNTESTED. Mike asked that v0.2.6 rename the track and rewrite the board, and that this be recorded here for Lex. The v0.2.5 tag keeps the old strings as history.

## Chosen name: Beechfire Hollow

Web search, 2026-12-02, for **"Beechfire"** and **"Beechfire Hollow"** (game / Steam / itch / project / brand):

- No game, studio, racing track, or company of that exact name turned up.
- Loose hits for the bare word "Beechfire" only: a Toyhouse character profile; an entry in a generated-name list (`QuinnWilton/Function-Fight` `names.txt`); an unrelated string in a Dragonmech PDF. None is a published game or a brand in this genre.

Invented compound: "beech" (autumn tree) + "fire" (leaf colour) + "Hollow" (a landscape word, not a claim on the old title). Fictional. Not modelled on a real circuit.

## Names searched and rejected

| Candidate | Why not |
|---|---|
| Maplewind Hollow | CC-010: also a small open-source game project (Proof). |
| Copperleaf Glade | Close to *Copperfell* (Steam RPG, 2026) and League of Legends story "Copperwood Glade". |
| Brackenmere / Brackenmere Pass | Existing browser game / playtest at brackenmere.app. |
| Ochrewood Pass | *Ochrewood Tribute* (open-source dungeon crawler) and the Ochrewood camp-blanket brand (ochrewood.com). |
| Russetvale (any suffix) | A town name in the game *Waystone*. |
| Tawnyspire Ridge | Close to Guild Wars 2 location "Tawny Ridge" and the real-estate "Tawny Ridge Estates" (Niagara-on-the-Lake). "Tawnyspire" alone only appeared on a horse-name list. |
| Thistlewick Vale | *thistlewick*, an itch.io / thistlewickgame.com multiplayer RPG. |
| Foxglow Hollow | Foxglow Games, a Tokyo studio (foxglowgames.com). |
| Amberlock Pass | Amberlock identity-security product and a smart-lock app, plus closeness to *Earthlock*. |
| Duskbramble Pass | A jewellery product name (Nankira "Duskbramble" cuff) and Warrior Cats–style OC name lists. |
| Umberwick Hollow | Removed Android puzzle *Umberwick Vault* (Google Play, 2026). |
| Goldenthicket Pass | MN LLC "THE Golden Thicket"; also a Pixel Cats End pet name. "Golden Thicket" / *Thicket* / *Into the Thicket* are nearby game titles. |

## Billboard: FOREST SERVICE → RANGER STATION

The L6 board `bb_ranger` headline is now **RANGER STATION**, sub line unchanged ("WATCH FOR FALLEN LIMBS"). That is generic roadside wording, not the name of a real agency. Internal sprite id `bb_ranger` is unchanged (not player-visible).

## Saves

Save key remains `checkpointcomet_save_v1`. Level records are keyed by numeric id (`levels[6]`), not by the track name, so v0.2.4 and v0.2.5 saves stay compatible. Once L6 is unlocked, the UI shows **Beechfire Hollow**.
