// NEON STORM tuning: every number the game balances on lives here, in one
// place, so a wave or a weapon can be retuned without touching the logic.

export const FIELD = { width: 960, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'neon-storm-best';

/** How many hits the interceptor takes before a life is lost. */
export const PLAYER = {
  radius: 14,
  speed: 340,
  fireInterval: 0.16,
  bulletSpeed: 640,
  bulletRadius: 4,
  invulnerableSeconds: 2.0,
  startLives: 3,
  maxLives: 5,
};

/** Enemy kinds: hit points, score, speed, size and what they drop. */
export const ENEMY = {
  drone:   { hp: 1, score: 100, speed: 95,  radius: 16, fireInterval: 2.4, dropChance: 0.10 },
  weaver:  { hp: 2, score: 150, speed: 120, radius: 15, fireInterval: 2.0, dropChance: 0.12 },
  charger: { hp: 2, score: 200, speed: 210, radius: 15, fireInterval: 0,   dropChance: 0.14 },
  gunship: { hp: 8, score: 500, speed: 55,  radius: 26, fireInterval: 1.5, dropChance: 0.45 },
  boss:    { hp: 90, score: 5000, speed: 42, radius: 52, fireInterval: 0.9, dropChance: 1.0 },
};

/** Waves: how many ships each wave sends, and how fast they come. */
export const WAVE = {
  baseCount: 10,
  perWave: 3,
  spawnInterval: 0.85,
  intervalFloor: 0.38,
  bossEvery: 5,
  clearBonus: 250,
};

/** Power-up kinds and how long their effect lasts. */
export const POWERUP = {
  spreadSeconds: 12,
  rapidSeconds: 10,
  shieldHits: 3,
  bombStart: 2,
  bombMax: 3,
  fallSpeed: 90,
  radius: 13,
};

/** Combo: kills without taking a hit climb the multiplier, capped here. */
export const COMBO = { maxMultiplier: 8, windowSeconds: 4 };

/** Colours of the neon palette, one per use so the renderer stays flat. */
export const PALETTE = {
  background: '#05060f',
  star: '#cfe6ff',
  player: '#37f6ff',
  playerCore: '#ffffff',
  bullet: '#8ef7ff',
  enemyBullet: '#ff5d7a',
  drone: '#ff5d7a',
  weaver: '#ffb02e',
  charger: '#c86bff',
  gunship: '#ff3d81',
  boss: '#ff2e63',
  powerSpread: '#37f6ff',
  powerRapid: '#ffe14d',
  powerShield: '#7dff9e',
  powerLife: '#ff7ad9',
  powerBomb: '#ff9f43',
  hud: '#eaf6ff',
  hudDim: '#8fa8c8',
  gold: '#ffe14d',
};
