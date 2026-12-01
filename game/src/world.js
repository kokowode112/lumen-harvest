// Lumen Harvest — the simulation. Pure logic, no DOM: a state object,
// a step function, and the rules for waves, enemies, shards, power-ups
// and collisions. The renderer only draws this state; the screenshot
// stager only steps it.
import { FIELD, PLAYER, ENEMY, WAVES, POWER, STEP } from './config.js';
import { makeRng, range, int, pick, clamp } from './random.js';

export const KIND_MITE = 'mite';
export const KIND_SEEKER = 'seeker';
export const KIND_SPINNER = 'spinner';
export const KIND_WARDEN = 'warden';
export const KIND_SHARD = 'shard';
export const KIND_POWER = 'power';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_WAVE_CLEAR = 2;
export const EVENT_HIT = 4;

const POWER_KINDS = ['triple', 'rapid', 'shield', 'life'];

/** A fresh run: wave 1, full lives, an empty field. */
export function createWorld(seed) {
  const state = {
    seed,
    rng: makeRng(seed),
    time: 0,
    score: 0,
    chain: 0,
    chainTimer: 0,
    lives: WAVES.startLives,
    wave: 1,
    spawnQueue: [],
    spawnTimer: 0.5,
    breatherTimer: 0,
    over: false,
    shake: 0,
    kills: 0,
    player: freshPlayer(),
    enemies: [],
    bullets: [],
    ebullets: [],
    shards: [],
    powers: [],
    parts: [],
    floats: [],
  };
  state.spawnQueue = buildWave(state, 1);
  return state;
}

function freshPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height - 90,
    vx: 0,
    vy: 0,
    aim: -Math.PI / 2,
    cool: 0,
    invuln: 0,
    shield: 0,
    tripleUntil: 0,
    rapidUntil: 0,
    alive: true,
  };
}

/** Reset an existing state in place for a new run. */
export function resetWorld(state) {
  const fresh = createWorld(state.seed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

/** Current score multiplier from the shard chain. */
export function comboMult(state) {
  return 1 + Math.min(Math.floor(state.chain / WAVES.comboStep), WAVES.comboMax - 1);
}

/** How many of each foe wave `n` fields. The warden visits every 5th wave. */
function buildWave(state, n) {
  const queue = [];
  const mites = 5 + n * 2;
  const seekers = n >= 2 ? 2 + n : 0;
  const spinners = n >= 3 ? 1 + Math.floor(n / 2) : 0;
  for (let i = 0; i < mites; i += 1) queue.push(KIND_MITE);
  for (let i = 0; i < seekers; i += 1) queue.push(KIND_SEEKER);
  for (let i = 0; i < spinners; i += 1) queue.push(KIND_SPINNER);
  // Shuffle, but keep the warden (if any) last so it arrives as a climax.
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(state.rng() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  if (n % 5 === 0) queue.push(KIND_WARDEN);
  return queue;
}

function spawnEnemy(state, kind) {
  const rng = state.rng;
  const spec = ENEMY[kind];
  const edge = int(rng, 0, 2);
  let x;
  let y;
  if (edge === 0) {
    x = range(rng, 30, FIELD.width - 30);
    y = -30;
  } else if (edge === 1) {
    x = -30;
    y = range(rng, 40, FIELD.height / 2);
  } else {
    x = FIELD.width + 30;
    y = range(rng, 40, FIELD.height / 2);
  }
  state.enemies.push({
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: spec.hp,
    radius: spec.radius,
    score: spec.score,
    shards: spec.shards,
    speed: spec.speed * (1 + (state.wave - 1) * 0.05),
    phase: range(rng, 0, Math.PI * 2),
    t: 0,
    fireCool: range(rng, 1.2, 2.4),
  });
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + state.rng() * 0.5;
    const v = speed * (0.4 + state.rng() * 0.8);
    state.parts.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.5 + state.rng() * 0.4,
      maxLife: 0.9,
      color,
      size: 2 + state.rng() * 3,
    });
  }
}

function floatText(state, x, y, text, color) {
  state.floats.push({ x, y, text, life: 0.9, color });
}

function dropShards(state, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng() * Math.PI * 2;
    state.shards.push({
      x, y,
      vx: Math.cos(a) * 90,
      vy: Math.sin(a) * 90 - 40,
      value: WAVES.shardScore,
      t: state.rng() * Math.PI * 2,
    });
  }
}

function dropPower(state, x, y, forceKind) {
  const kind = forceKind ?? pick(state.rng, POWER_KINDS);
  if (kind === 'life' && state.lives >= WAVES.maxLives) return;
  state.powers.push({ kind, x, y, vy: 55, t: 0 });
}

function killEnemy(state, index, sfx) {
  const enemy = state.enemies[index];
  state.enemies.splice(index, 1);
  state.kills += 1;
  state.score += enemy.score;
  floatText(state, enemy.x, enemy.y, `+${enemy.score}`, '#ffe066');
  const colors = { mite: '#ff5d8f', seeker: '#ff9f43', spinner: '#2ed573', warden: '#c56cf0' };
  burst(state, enemy.x, enemy.y, colors[enemy.kind] ?? '#ffffff', enemy.kind === KIND_WARDEN ? 42 : 14, 190);
  dropShards(state, enemy.x, enemy.y, enemy.shards);
  if (enemy.kind === KIND_WARDEN) {
    dropPower(state, enemy.x - 40, enemy.y, 'triple');
    dropPower(state, enemy.x + 40, enemy.y, 'shield');
    if (sfx) sfx.bigBoom();
  } else {
    if (sfx) sfx.boom();
    if (state.rng() < WAVES.powerDropChance) dropPower(state, enemy.x, enemy.y);
  }
}

function hurtPlayer(state, sfx) {
  const p = state.player;
  if (p.invuln > 0 || !p.alive) return EVENT_NONE;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 1.2;
    burst(state, p.x, p.y, '#7ed6ff', 18, 220);
    floatText(state, p.x, p.y - 24, 'SHIELD DOWN', '#7ed6ff');
    if (sfx) sfx.hit();
    return EVENT_HIT;
  }
  state.lives -= 1;
  state.chain = 0;
  state.chainTimer = 0;
  state.shake = 0.5;
  burst(state, p.x, p.y, '#ff6b6b', 26, 260);
  if (sfx) sfx.hit();
  if (state.lives <= 0) {
    p.alive = false;
    state.over = true;
    burst(state, p.x, p.y, '#ffffff', 60, 320);
    if (sfx) {
      sfx.bigBoom();
      sfx.over();
    }
    return EVENT_OVER | EVENT_HIT;
  }
  p.invuln = PLAYER.invulnSeconds;
  return EVENT_HIT;
}

/**
 * Advance the world one fixed step. `input` is {mx, my, aimX, aimY, fire}.
 * `sfx` may be null (headless staging plays silent). Returns an event mask.
 */
export function stepWorld(state, dt, input, sfx) {
  let events = EVENT_NONE;
  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) state.chain = 0;
  }

  const p = state.player;

  // --- spawning -------------------------------------------------------------
  if (!state.over && state.breatherTimer > 0) {
    state.breatherTimer -= dt;
    if (state.breatherTimer <= 0) {
      state.wave += 1;
      state.spawnQueue = buildWave(state, state.wave);
      state.spawnTimer = 0.4;
    }
  } else if (!state.over && state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy(state, state.spawnQueue.shift());
      state.spawnTimer = Math.max(0.22, WAVES.spawnInterval - state.wave * 0.03);
    }
  }

  // --- player ---------------------------------------------------------------
  if (p.alive && !state.over) {
    p.vx += input.mx * PLAYER.accel * dt;
    p.vy += input.my * PLAYER.accel * dt;
    const drag = Math.max(0, 1 - PLAYER.drag * dt);
    p.vx *= drag;
    p.vy *= drag;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > PLAYER.maxSpeed) {
      p.vx = (p.vx / speed) * PLAYER.maxSpeed;
      p.vy = (p.vy / speed) * PLAYER.maxSpeed;
    }
    p.x = clamp(p.x + p.vx * dt, PLAYER.radius, FIELD.width - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, PLAYER.radius, FIELD.height - PLAYER.radius);
    p.aim = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    if (p.invuln > 0) p.invuln -= dt;
    if (p.cool > 0) p.cool -= dt;
    if (input.fire && p.cool <= 0) {
      p.cool = state.time < p.rapidUntil ? PLAYER.rapidInterval : PLAYER.fireInterval;
      const spread = state.time < p.tripleUntil ? [-0.18, 0, 0.18] : [0];
      for (const off of spread) {
        const a = p.aim + off;
        state.bullets.push({
          x: p.x + Math.cos(a) * (PLAYER.radius + 6),
          y: p.y + Math.sin(a) * (PLAYER.radius + 6),
          vx: Math.cos(a) * PLAYER.bulletSpeed,
          vy: Math.sin(a) * PLAYER.bulletSpeed,
          life: 1.1,
        });
      }
      if (sfx) sfx.shoot();
    }
  }

  // --- enemies ---------------------------------------------------------------
  for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
    const e = state.enemies[i];
    e.t += dt;
    if (e.kind === KIND_MITE) {
      e.y += e.speed * dt;
      e.x += Math.sin(e.t * 2.4 + e.phase) * 46 * dt;
      if (e.y > FIELD.height + 30) {
        e.y = -24;
        e.x = range(state.rng, 30, FIELD.width - 30);
      }
    } else if (e.kind === KIND_SEEKER) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.vx += (dx / d) * 260 * dt;
      e.vy += (dy / d) * 260 * dt;
      const sp = Math.hypot(e.vx, e.vy);
      if (sp > e.speed) {
        e.vx = (e.vx / sp) * e.speed;
        e.vy = (e.vy / sp) * e.speed;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (e.kind === KIND_SPINNER) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = 250;
      const radial = (d - want) / want;
      e.x += ((dx / d) * radial * e.speed + (-dy / d) * 36) * dt;
      e.y += ((dy / d) * radial * e.speed + (dx / d) * 36) * dt;
      e.fireCool -= dt;
      if (e.fireCool <= 0 && p.alive) {
        e.fireCool = 2.3;
        state.ebullets.push({
          x: e.x,
          y: e.y,
          vx: (dx / d) * 165,
          vy: (dy / d) * 165,
          life: 5,
          radius: 6,
        });
      }
    } else if (e.kind === KIND_WARDEN) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * e.speed * dt;
      e.y += (dy / d) * e.speed * dt;
      e.fireCool -= dt;
      if (e.fireCool <= 0 && p.alive) {
        e.fireCool = 3.0;
        for (let k = 0; k < 10; k += 1) {
          const a = (k / 10) * Math.PI * 2 + e.t;
          state.ebullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 130,
            vy: Math.sin(a) * 130,
            life: 6,
            radius: 6,
          });
        }
        state.shake = Math.max(state.shake, 0.25);
      }
    }
    // Touching the skiff hurts.
    if (p.alive && !state.over && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + PLAYER.radius - 3) {
      events |= hurtPlayer(state, sfx);
      if (e.kind !== KIND_WARDEN) {
        state.enemies.splice(i, 1);
        burst(state, e.x, e.y, '#ff5d8f', 12, 160);
      }
    }
  }

  // --- player bullets ---------------------------------------------------------
  for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
    const b = state.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
      state.bullets.splice(i, 1);
      continue;
    }
    for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
      const e = state.enemies[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + PLAYER.bulletRadius) {
        state.bullets.splice(i, 1);
        e.hp -= 1;
        burst(state, b.x, b.y, '#aef3ff', 4, 120);
        if (e.hp <= 0) killEnemy(state, j, sfx);
        break;
      }
    }
  }

  // --- enemy orbs ---------------------------------------------------------------
  for (let i = state.ebullets.length - 1; i >= 0; i -= 1) {
    const b = state.ebullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
      state.ebullets.splice(i, 1);
      continue;
    }
    if (p.alive && !state.over && Math.hypot(b.x - p.x, b.y - p.y) < b.radius + PLAYER.radius - 4) {
      state.ebullets.splice(i, 1);
      events |= hurtPlayer(state, sfx);
    }
  }

  // --- shards -------------------------------------------------------------------
  for (let i = state.shards.length - 1; i >= 0; i -= 1) {
    const s = state.shards[i];
    s.t += dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (p.alive && d < PLAYER.magnetRadius) {
      s.vx += (dx / d) * 900 * dt;
      s.vy += (dy / d) * 900 * dt;
    } else {
      s.vx *= Math.max(0, 1 - 2.4 * dt);
      s.vy *= Math.max(0, 1 - 2.4 * dt);
      s.vy += 26 * dt;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (p.alive && !state.over && d < PLAYER.collectRadius) {
      state.shards.splice(i, 1);
      state.chain += 1;
      state.chainTimer = WAVES.comboWindow;
      const gain = s.value * comboMult(state);
      state.score += gain;
      floatText(state, s.x, s.y, `+${gain}`, '#7CFC9A');
      if (sfx) sfx.pickup(state.chain);
    }
  }

  // --- power-ups ------------------------------------------------------------------
  for (let i = state.powers.length - 1; i >= 0; i -= 1) {
    const pw = state.powers[i];
    pw.t += dt;
    pw.y += pw.vy * dt;
    if (pw.y > FIELD.height + 24) {
      state.powers.splice(i, 1);
      continue;
    }
    if (p.alive && !state.over && Math.hypot(pw.x - p.x, pw.y - p.y) < PLAYER.radius + 18) {
      state.powers.splice(i, 1);
      if (pw.kind === 'triple') {
        p.tripleUntil = state.time + POWER.tripleSeconds;
        floatText(state, p.x, p.y - 26, 'TRIPLE SHOT!', '#ffd93d');
      } else if (pw.kind === 'rapid') {
        p.rapidUntil = state.time + POWER.rapidSeconds;
        floatText(state, p.x, p.y - 26, 'RAPID COIL!', '#7ed6ff');
      } else if (pw.kind === 'shield') {
        p.shield = POWER.shieldHits;
        floatText(state, p.x, p.y - 26, 'AEGIS SHIELD!', '#7ed6ff');
      } else if (pw.kind === 'life') {
        state.lives = Math.min(WAVES.maxLives, state.lives + 1);
        floatText(state, p.x, p.y - 26, '+1 LIFE!', '#ff8fa3');
      }
      burst(state, p.x, p.y, '#ffd93d', 16, 180);
      if (sfx) sfx.power();
      events |= EVENT_HIT;
    }
  }

  // --- particles and floating text --------------------------------------------------
  for (let i = state.parts.length - 1; i >= 0; i -= 1) {
    const pt = state.parts[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.max(0, 1 - 2 * dt);
    pt.vy *= Math.max(0, 1 - 2 * dt);
    pt.life -= dt;
    if (pt.life <= 0) state.parts.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i -= 1) {
    const f = state.floats[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floats.splice(i, 1);
  }

  // --- wave clear -------------------------------------------------------------------
  if (!state.over && state.spawnQueue.length === 0 && state.enemies.length === 0 && state.breatherTimer <= 0) {
    const bonus = 100 * state.wave;
    state.score += bonus;
    floatText(state, FIELD.width / 2, FIELD.height / 2 - 40, `WAVE ${state.wave} CLEAR  +${bonus}`, '#ffd93d');
    state.breatherTimer = WAVES.breatherSeconds;
    if (sfx) sfx.waveClear();
    events |= EVENT_WAVE_CLEAR;
  }

  return events;
}

/** Fixed-step helper used by tests and the screenshot stager. */
export function stepFixed(state, seconds, input, sfx) {
  let events = EVENT_NONE;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events |= stepWorld(state, STEP, input, sfx);
    if (events & EVENT_OVER) break;
  }
  return events;
}
