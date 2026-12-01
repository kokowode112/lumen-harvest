// Lumen Harvest — headless smoke test for the simulation. Runs the world
// with the screenshot autopilot, no browser, no audio.
import { createWorld, stepWorld, resetWorld, EVENT_OVER, EVENT_WAVE_CLEAR } from '../game/src/world.js';
import { stageShot } from '../game/src/shots.js';
import { STEP } from '../game/src/config.js';

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`ok   ${name}`);
  else {
    failures += 1;
    console.log(`FAIL ${name}`);
  }
}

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
  const tx = shard && shardD < 260 ? shard.x : 480;
  const ty = shard && shardD < 260 ? shard.y : 400;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  return { mx: d > 24 ? dx / d : 0, my: d > 24 ? dy / d : 0, aimX: foe ? foe.x : p.x, aimY: foe ? foe.y : p.y - 100, fire: true };
}

// 1. Determinism: same seed, same play, same score.
function runSeed(seed, seconds) {
  const w = createWorld(seed);
  for (let i = 0; i < seconds / STEP; i += 1) {
    const ev = stepWorld(w, STEP, autopilot(w), null);
    if (ev & EVENT_OVER) break;
  }
  return { score: w.score, wave: w.wave, kills: w.kills, lives: w.lives, over: w.over };
}
const a = runSeed(1, 60);
const b = runSeed(1, 60);
check('deterministic replay', a.score === b.score && a.wave === b.wave && a.kills === b.kills);
console.log('  60s autopilot run:', JSON.stringify(a));

// 2. The autopilot scores and kills in a minute of play.
check('scores points', a.score > 200);
check('kills foes', a.kills > 5);

// 3. Waves advance when the field is cleared.
const w3 = createWorld(7);
let cleared = false;
for (let i = 0; i < 300 / STEP; i += 1) {
  const ev = stepWorld(w3, STEP, autopilot(w3), null);
  if (ev & EVENT_WAVE_CLEAR) {
    cleared = true;
    break;
  }
  if (ev & EVENT_OVER) break;
}
check('wave clears', cleared);
check('wave number advanced or breather set', w3.wave >= 1 && (w3.breatherTimer > 0 || w3.wave >= 2));

// 4. A careless pilot (never fires) eventually loses all lives.
const w4 = createWorld(3);
let over = false;
for (let i = 0; i < 600 / STEP; i += 1) {
  const ev = stepWorld(w4, STEP, { mx: 0, my: 0, aimX: 480, aimY: 100, fire: false }, null);
  if (ev & EVENT_OVER) {
    over = true;
    break;
  }
}
check('idle pilot loses (game over reachable)', over);
check('lives hit zero on game over', w4.lives === 0);

// 5. Screenshot staging: every scene stages without throwing.
for (const name of ['start', 'play', 'power', 'end']) {
  const w = createWorld(1);
  const staged = stageShot(name, w);
  check(`shot ${name} stages (screen=${staged.screen}, score=${w.score})`, ['title', 'play', 'over'].includes(staged.screen));
}
const endW = createWorld(1);
const endStaged = stageShot('end', endW);
check('end shot reaches game over', endStaged.screen === 'over' && endW.over);
const playW = createWorld(1);
const playStaged = stageShot('play', playW);
check('play shot is mid-game', playStaged.screen === 'play' && playW.score > 0 && !playW.over);

// 6. Reset restores a fresh run.
const w6 = createWorld(1);
for (let i = 0; i < 10 / STEP; i += 1) stepWorld(w6, STEP, autopilot(w6), null);
resetWorld(w6);
check('reset restores wave 1 / 3 lives / 0 score', w6.wave === 1 && w6.lives === 3 && w6.score === 0 && w6.enemies.length === 0);

console.log(failures === 0 ? 'ALL PASS' : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
