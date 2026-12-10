# Checkpoint Speedway — human playtests

Logged for CrazyGames quality attestation. Times are America/New_York.

## 2026-12-02 — Scott, desktop, v0.2.6

- Tester: Scott (owner)
- Device: desktop (model not recorded)
- Build: Checkpoint Speedway v0.2.6
- Date: Wednesday, Dec 2, 2026
- Quote, verbatim: "When out of lives it should prompt the user to restart or quit not auto restart."
- Fix in v0.2.7: out of lives no longer auto-restarts. A game-over screen shows the final score, Restart (same race, full lives, same grid; midgame ad allowed on Restart only), and Quit to the title (no ad). Keyboard (arrows / Enter / R / Esc / Q), gamepad (d-pad / A / B) and touch, with default focus on Restart. `gameplayStop` (CrazyGames and the Playgama `gameplay_stopped` equivalent) fires when the screen appears; `gameplayStart` fires again on Restart.

## 2026-12-02 — Scott, desktop, v0.2.6 (passing / difficulty)

- Tester: Scott (owner)
- Device: desktop (model not recorded)
- Build: Checkpoint Speedway v0.2.6
- Date: Wednesday, Dec 2, 2026
- Quote, verbatim: "It's difficult to pass, especially on mobile."
- Fix in v0.2.7: more generous checkpoint clocks on L1 and L2 and a gentler ramp after that (L1 stays easy; L6 keeps a real challenge). See the before/after table in `QA_REQUEST_v027.md`.

## 2026-12-02 — Scott, mobile (real phone), v0.2.6

- Tester: Scott (owner)
- Device: real phone; model unknown
- Build: Checkpoint Speedway v0.2.6
- Date: Wednesday, Dec 2, 2026
- Quote, verbatim: "It's difficult to pass, especially on mobile."
- Fix in v0.2.7: larger touch zones and the pause button; touch steering snaps immediately (no 100 ms lerp / smoothing) with a slightly higher steer rate; a mobile-only assist (SDK device type mobile/tablet, or the in-game touch UI when the SDK does not report a type) adds +2 s per checkpoint and lightens off-road slowdown. Proof is asked to recheck difficulty and mobile feel.
