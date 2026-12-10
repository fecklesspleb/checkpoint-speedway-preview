// Player car paints. Looks only — handling is identical for every skin.
export const SKINS = [
  { id: 0, name: 'Factory Red', body: '#e8323a', trim: '#ffffff', cost: 0 },
  { id: 1, name: 'Midnight', body: '#1a1450', trim: '#7ff0ff', cost: 120 },
  { id: 2, name: 'Ember', body: '#ff6a1a', trim: '#ffe27a', cost: 180 },
  { id: 3, name: 'Ice', body: '#d8f0ff', trim: '#2a6ad8', cost: 220 },
  { id: 4, name: 'Neon', body: '#ff3fa0', trim: '#7ff0ff', cost: 280 },
  { id: 5, name: 'Vice', body: '#5a1a8a', trim: '#ffd23a', cost: 360 },
];

// First clear of each level (index 0 = L1). Replays pay REPLAY_COINS.
export const LEVEL_COINS = [80, 110, 140, 180, 220, 280];
export const REPLAY_COINS = 30;

export function skinById(id) { return SKINS.find((s) => s.id === id) || SKINS[0]; }
export function levelCoins(levelId, firstClear) {
  const n = LEVEL_COINS[Math.max(0, (levelId | 0) - 1)] || LEVEL_COINS[0];
  return firstClear ? n : REPLAY_COINS;
}
