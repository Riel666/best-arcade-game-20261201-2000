// Every tuning number and colour in one place. The arena is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 420,
  accel: 2600,
  dashSpeed: 980,
  dashTime: 0.18,
  dashCooldown: 1.1,
  invulnerable: 2.0,
  fireInterval: 0.16,
  rapidInterval: 0.08,
  bulletSpeed: 760,
  bulletLife: 0.9,
  bulletRadius: 5,
};

export const LIVES = 3;

/** One wave: how many of each hull the swarm sends, and how fast they arrive. */
export const WAVE = {
  driftersBase: 3,
  driftersPerWave: 1,
  spinnersFromWave: 2,
  splittersFromWave: 3,
  wardenFromWave: 5,
  spawnInterval: 0.7,
  maxActive: 14,
  breakSeconds: 2.0,
  clearBonus: 250,
};

/** Enemy hulls: radius, hull points, speed, score, and each kind's own behaviour. */
export const ENEMY = {
  drifter: { radius: 16, hp: 1, speed: 115, speedPerWave: 9, score: 100, accel: 420 },
  spinner: { radius: 18, hp: 2, speed: 95, speedPerWave: 6, score: 200, orbit: 260, fireInterval: 2.4, orbSpeed: 185 },
  splitter: { radius: 22, hp: 3, speed: 72, speedPerWave: 5, score: 300, accel: 300 },
  warden: { radius: 34, hp: 8, speed: 85, speedPerWave: 5, score: 800, chargeSpeed: 540, telegraph: 0.6, chargeTime: 0.55, recover: 0.8 },
};

export const ORB = { radius: 7, life: 6 };

export const POWERUP = {
  dropChance: 0.12,
  life: 8,
  radius: 26,
  rapidSeconds: 10,
  spreadSeconds: 10,
};

/** Combo: kills within this window of each other raise the multiplier, up to x8. */
export const COMBO = { window: 2.5, max: 8 };

/** Graze: an enemy orb that passes this close without hitting pays a bonus. */
export const GRAZE = { distance: 34, points: 25 };

/** A kill scored while dashing pays this flat bonus on top. */
export const DASH_KILL_BONUS = 50;

export const PALETTE = {
  backdrop: '#070a18',
  backdropEdge: '#0d1230',
  star: '#cdd6ff',
  nebulaA: '#1b2a6b',
  nebulaB: '#3d1b5e',
  grid: '#141b3d',
  arenaEdge: '#2b3a7a',
  player: '#5ef2e2',
  playerCore: '#eafffb',
  bullet: '#8ef6ff',
  orb: '#ff5fd0',
  drifter: '#ff5a4e',
  spinner: '#ff9f2e',
  splitter: '#ffb02e',
  warden: '#b678ff',
  shield: '#6ea8ff',
  rapid: '#7dff6a',
  spread: '#ffd94d',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ff4d6d',
  gold: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-drift.best';
