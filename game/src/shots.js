// Lumen Harvest — the screenshot scenes behind ?shot=start|play|power|end.
// Each one plays the real rules forward from a fresh world for a fixed
// time, steered by a simple autopilot (chase the nearest shard, keep the
// nearest foe in the sights, dodge nothing fancy), so the frame is what
// a short game really looks like — and the same seed always gives the
// same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_WARDEN, createWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const POWER_SECONDS = 40;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest shard, aim at the nearest foe, always firing. */
function autopilot(state) {
  const p = state.player;
  let shard = null;
  let shardD = Infinity;
  for (const s of state.shards) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < shardD) {
      shardD = d;
      shard = s;
    }
  }
  let foe = null;
  let foeD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < foeD) {
      foeD = d;
      foe = e;
    }
  }
  // Drift toward shards, but never sit still: circle the centre otherwise.
  let tx = FIELD.width / 2;
  let ty = FIELD.height * 0.62;
  if (shard && shardD < 260) {
    tx = shard.x;
    ty = shard.y;
  } else if (foe && foe.kind === KIND_WARDEN) {
    // Keep some distance from the warden.
    tx = p.x + (p.x - foe.x) * 0.4;
    ty = p.y + (p.y - foe.y) * 0.4;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const mx = d > 24 ? dx / d : 0;
  const my = d > 24 ? dy / d : 0;
  return {
    mx,
    my,
    aimX: foe ? foe.x : p.x,
    aimY: foe ? foe.y : p.y - 100,
    fire: true,
  };
}

/**
 * Set `world` to the named scene (start, play, power or end) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'start') {
    // A living title backdrop: a few seconds of play behind the panel.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, autopilot(world), null);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'power') {
    // Play long enough to earn a power-up, then freeze with one active.
    let events = 0;
    for (let i = 0; i < POWER_SECONDS / STEP; i += 1) {
      events = stepWorld(world, STEP, autopilot(world), null);
      if (events & EVENT_OVER) break;
      if (world.powers.length > 0) break;
    }
    // Walk the skiff onto the power-up if one is floating.
    for (let i = 0; i < 6 / STEP && world.powers.length > 0; i += 1) {
      const pw = world.powers[0];
      const dx = pw.x - world.player.x;
      const dy = pw.y - world.player.y;
      const d = Math.hypot(dx, dy) || 1;
      stepWorld(world, STEP, {
        mx: dx / d,
        my: dy / d,
        aimX: pw.x,
        aimY: pw.y,
        fire: false,
      }, null);
      if (world.player.tripleUntil > world.time || world.player.rapidUntil > world.time
        || world.player.shield > 0) break;
    }
    return { screen: SCREEN_PLAY, best: world.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  // The end scene's pilot holds its ground and keeps firing, so it banks
  // some score first — then the field catches it, as a hurried player is.
  const pilot = name === 'end'
    ? (w) => ({ mx: 0, my: 0, aimX: w.player.x, aimY: w.player.y - 100, fire: true })
    : autopilot;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = stepWorld(world, STEP, pilot(world), null);
    if (events & EVENT_OVER) break;
  }
  const over = world.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
}

export { createWorld };
