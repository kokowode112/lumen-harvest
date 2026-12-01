// Lumen Harvest — tuning constants. One place for every number the
// designers (us) argue about, so balance lives here and nowhere else.
export const FIELD = { width: 960, height: 640 };

export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 360,
  drag: 3.2,
  fireInterval: 0.17,
  rapidInterval: 0.09,
  bulletSpeed: 640,
  bulletRadius: 4,
  invulnSeconds: 2.0,
  magnetRadius: 110,
  collectRadius: 24,
};

export const ENEMY = {
  mite: { radius: 13, hp: 1, score: 10, speed: 55, shards: 1 },
  seeker: { radius: 15, hp: 2, score: 25, speed: 95, shards: 2 },
  spinner: { radius: 17, hp: 3, score: 40, speed: 70, shards: 2 },
  warden: { radius: 44, hp: 42, score: 500, speed: 42, shards: 10 },
};

export const WAVES = {
  startLives: 3,
  maxLives: 5,
  breatherSeconds: 2.5,
  spawnInterval: 0.85,
  shardScore: 10,
  comboWindow: 4.0,
  comboStep: 4,
  comboMax: 5,
  powerDropChance: 0.14,
};

export const POWER = {
  tripleSeconds: 12,
  rapidSeconds: 10,
  shieldHits: 1,
};
