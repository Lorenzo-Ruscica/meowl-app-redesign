// Pure Pong progression rules. The multiplier acts on the entire unmultiplied run total.
export const PONG_GRID = Object.freeze({ ceilingY: 12, topY: 68, cellH: 35, maxRows: 8, floorY: 382 });
// On pickup, damage/splash include the current wave; aiming begins next wave.
export const PONG_POWERUP_WAVES = Object.freeze({dmg2:3,splash:3,aim:6});
export const pongPowerupRemaining = (kind, waves) => kind==='aim'?Math.min(5,waves):waves;
const MAX_SCORE = Number.MAX_SAFE_INTEGER;
const positiveInt = (n, fallback = 1) => Number.isFinite(n) ? Math.max(1, Math.floor(n)) : fallback;

export function pongMultiplier(wave) {
  return 1 + (positiveInt(wave) - 1) * 0.005;
}

export function pongAllClearBonus(wave) {
  // Wave 75 starts the second tier, wave 150 the third, etc.
  return Math.min(MAX_SCORE, 200 * 2 ** Math.floor(positiveInt(wave) / 75));
}

export function pongTotalScore(rawScore, wave) {
  return Math.min(MAX_SCORE, Math.max(0, Math.round(rawScore * pongMultiplier(wave))));
}

export function pongBrickHp(wave, balls, tough = false, variance = 0.5) {
  const w = positiveInt(wave), b = positiveInt(balls, w);
  // Most resistance follows available permanent balls; wave adds a gentle late-run ramp.
  const baseline = (b * 0.78 + w * 0.22) * (1 + Math.log2(w) * 0.035);
  const spread = 0.88 + Math.max(0, Math.min(1, variance)) * 0.24;
  return Math.max(1, Math.round(baseline * (tough ? 1.55 : 1) * spread));
}

// Pity counts the current roll: the 50th/20th consecutive roll is guaranteed.
export function pongGhostRoll(wave, misses, random) {
  const late=wave>=100, pity=late?20:50, chance=late?.10:.05;
  const active=misses>=pity-1||random<chance;
  return {active,misses:active?0:misses+1};
}
