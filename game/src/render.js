// Lumen Harvest — everything the eye sees. One canvas, one draw call
// per frame: the field (starfield, nebula, drift grid), every entity,
// the HUD (score on top, lives in the top-left corner, wave top-right),
// and the title / pause / game-over screens.
import { FIELD, PLAYER } from './config.js';
import { makeRng, range } from './random.js';
import { comboMult } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const STARS = (() => {
  const rng = makeRng(1337);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({
      x: range(rng, 0, FIELD.width),
      y: range(rng, 0, FIELD.height),
      r: range(rng, 0.6, 2.0),
      tw: range(rng, 0, Math.PI * 2),
      speed: range(rng, 0.4, 1.6),
    });
  }
  return stars;
})();

const NEBULAE = [
  { x: 170, y: 130, r: 190, color: '88, 60, 180' },
  { x: 800, y: 480, r: 220, color: '20, 120, 140' },
  { x: 760, y: 110, r: 150, color: '180, 60, 110' },
];

function drawBackground(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, '#070b1e');
  grad.addColorStop(0.55, '#0b1030');
  grad.addColorStop(1, '#12082a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  for (const n of NEBULAE) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, `rgba(${n.color},0.20)`);
    g.addColorStop(1, `rgba(${n.color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }

  ctx.strokeStyle = 'rgba(90, 120, 220, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= FIELD.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FIELD.height);
    ctx.stroke();
  }
  for (let y = 0; y <= FIELD.height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.width, y);
    ctx.stroke();
  }

  for (const s of STARS) {
    const a = 0.35 + 0.4 * Math.sin(time * s.speed + s.tw);
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
}

function drawShard(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.t * 2.2);
  ctx.fillStyle = '#7CFC9A';
  ctx.shadowColor = '#7CFC9A';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, 0);
  ctx.lineTo(0, 8);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPower(ctx, pw) {
  const bob = Math.sin(pw.t * 4) * 3;
  const colors = { triple: '#ffd93d', rapid: '#7ed6ff', shield: '#9df2ff', life: '#ff8fa3' };
  const labels = { triple: '3', rapid: '»', shield: '◈', life: '+1' };
  ctx.save();
  ctx.translate(pw.x, pw.y + bob);
  ctx.fillStyle = 'rgba(10, 14, 34, 0.9)';
  ctx.strokeStyle = colors[pw.kind];
  ctx.lineWidth = 2;
  ctx.shadowColor = colors[pw.kind];
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = colors[pw.kind];
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels[pw.kind], 0, 1);
  ctx.restore();
}

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.kind === 'mite') {
    ctx.rotate(Math.sin(e.t * 3 + e.phase) * 0.35);
    ctx.fillStyle = '#ff5d8f';
    ctx.shadowColor = '#ff5d8f';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, 13);
    ctx.lineTo(11, -9);
    ctx.lineTo(0, -4);
    ctx.lineTo(-11, -9);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-4, 2, 2.2, 0, Math.PI * 2);
    ctx.arc(4, 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'seeker') {
    ctx.rotate(Math.atan2(e.vy, e.vx) + Math.PI / 2);
    ctx.fillStyle = '#ff9f43';
    ctx.shadowColor = '#ff9f43';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(12, 10);
    ctx.lineTo(0, 5);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2b0a00';
    ctx.beginPath();
    ctx.arc(0, -2, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'spinner') {
    ctx.rotate(e.t * 1.8);
    ctx.strokeStyle = '#2ed573';
    ctx.fillStyle = 'rgba(46, 213, 115, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#2ed573';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const px = Math.cos(a) * 16;
      const py = Math.sin(a) * 16;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#d9ffe6';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'warden') {
    ctx.rotate(e.t * 0.5);
    ctx.fillStyle = '#5b2a86';
    ctx.strokeStyle = '#c56cf0';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#c56cf0';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      const px = Math.cos(a) * 42;
      const py = Math.sin(a) * 42;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath();
    ctx.arc(0, 0, 12 + Math.sin(e.t * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    // Health ring above the warden.
    ctx.save();
    ctx.rotate(-e.t * 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 52, -Math.PI / 2, -Math.PI / 2 + (e.hp / 42) * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  if (!p.alive) return;
  // Blink while invulnerable after a hit.
  if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.aim + Math.PI / 2);
  // Engine flame.
  const flame = 10 + Math.sin(time * 30) * 4;
  ctx.fillStyle = '#ff9f43';
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 12 + flame);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  // Hull: a sleek salvage skiff.
  ctx.fillStyle = '#e8f4ff';
  ctx.shadowColor = '#7ed6ff';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 10);
  ctx.lineTo(5, 14);
  ctx.lineTo(-5, 14);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1d6f9f';
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(5, 6);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath();
  ctx.arc(0, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Aegis shield ring.
  if (p.shield > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = `rgba(126, 214, 255, ${0.6 + 0.3 * Math.sin(time * 5)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** The HUD every screen shares: score on top, lives top-left, wave top-right. */
function drawHud(ctx, state, best) {
  ctx.save();
  ctx.textBaseline = 'top';
  // Score, centred on top.
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#7ed6ff';
  ctx.shadowBlur = 10;
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 10);
  ctx.shadowBlur = 0;
  ctx.font = '11px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('SCORE', FIELD.width / 2, 44);
  if (best > 0) {
    ctx.font = '11px monospace';
    ctx.fillStyle = '#7d8aa5';
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 62);
  }
  // Combo, under the score while it is hot.
  if (state.chain >= WAVES_COMBO_SHOW) {
    const mult = comboMult(state);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#7CFC9A';
    ctx.fillText(`COMBO x${mult}  ·  ${state.chain} CHAIN`, FIELD.width / 2, 84);
    ctx.fillStyle = 'rgba(124, 252, 154, 0.35)';
    ctx.fillRect(FIELD.width / 2 - 50, 104, 100, 4);
    ctx.fillStyle = '#7CFC9A';
    ctx.fillRect(FIELD.width / 2 - 50, 104, 100 * (state.chainTimer / 4), 4);
  }
  // Lives, top-left corner, as little skiffs.
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('LIVES', 16, 12);
  for (let i = 0; i < state.lives; i += 1) {
    const x = 24 + i * 26;
    const y = 40;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#e8f4ff';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(7, 7);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('WAVE', FIELD.width - 16, 12);
  ctx.font = 'bold 26px monospace';
  ctx.fillStyle = '#ffd93d';
  ctx.fillText(String(state.wave), FIELD.width - 16, 26);
  // Active power-up timers, bottom-left.
  const p = state.player;
  let row = 0;
  const timers = [];
  if (state.time < p.tripleUntil) timers.push(['TRIPLE', (p.tripleUntil - state.time) / 12, '#ffd93d']);
  if (state.time < p.rapidUntil) timers.push(['RAPID', (p.rapidUntil - state.time) / 10, '#7ed6ff']);
  ctx.textAlign = 'left';
  for (const [label, frac, color] of timers) {
    const y = FIELD.height - 22 - row * 18;
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = color;
    ctx.fillText(label, 16, y);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(78, y + 2, 90, 6);
    ctx.fillStyle = color;
    ctx.fillRect(78, y + 2, 90 * Math.max(0, frac), 6);
    row += 1;
  }
  ctx.restore();
}

const WAVES_COMBO_SHOW = 2;

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 11, 30, 0.88)';
  ctx.strokeStyle = '#3d5a80';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, state, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 300, 96, 600, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd93d';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('A NEON SALVAGE ARCADE', FIELD.width / 2, 120);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#7ed6ff';
  ctx.shadowBlur = 18;
  ctx.font = 'bold 64px monospace';
  ctx.fillText('LUMEN', FIELD.width / 2, 182);
  ctx.fillText('HARVEST', FIELD.width / 2, 248);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px monospace';
  ctx.fillText('Blast the drift-mites. Catch every star shard.', FIELD.width / 2, 300);
  ctx.fillText('Chain shards to raise your combo — one hit breaks it.', FIELD.width / 2, 324);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire', FIELD.width / 2, 360);
  ctx.fillText('P — pause      M — mute', FIELD.width / 2, 384);
  const blink = 0.7 + 0.3 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255, 217, 61, ${blink.toFixed(2)})`;
  ctx.font = 'bold 20px monospace';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', FIELD.width / 2, 432);
  if (best > 0) {
    ctx.fillStyle = '#7CFC9A';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`BEST SCORE  ${best}`, FIELD.width / 2, 466);
  }
  ctx.restore();
}

function drawPause(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 190, FIELD.height / 2 - 80, 380, 160);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 52);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px monospace';
  ctx.fillText('P or ESC to resume', FIELD.width / 2, FIELD.height / 2 + 8);
  ctx.restore();
}

function drawOver(ctx, state, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 4, 12, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 280, 120, 560, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d8f';
  ctx.shadowColor = '#ff5d8f';
  ctx.shadowBlur = 16;
  ctx.font = 'bold 52px monospace';
  ctx.fillText('GAME OVER', FIELD.width / 2, 178);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 240);
  ctx.font = 'bold 54px monospace';
  ctx.fillStyle = '#ffd93d';
  ctx.fillText(String(state.score), FIELD.width / 2, 308);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '16px monospace';
  ctx.fillText(`Reached wave ${state.wave}  ·  ${state.kills} foes down`, FIELD.width / 2, 350);
  if (state.score >= best && state.score > 0) {
    ctx.fillStyle = '#7CFC9A';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('NEW BEST!', FIELD.width / 2, 384);
  } else if (best > 0) {
    ctx.fillStyle = '#7d8aa5';
    ctx.font = '15px monospace';
    ctx.fillText(`Best ${best}`, FIELD.width / 2, 384);
  }
  const blink = 0.7 + 0.3 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255, 217, 61, ${blink.toFixed(2)})`;
  ctx.font = 'bold 18px monospace';
  ctx.fillText('CLICK OR PRESS ENTER TO FLY AGAIN', FIELD.width / 2, 428);
  ctx.restore();
}

/** Draw the whole frame for `screen` over `state`. */
export function draw(ctx, state, screen, best) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 22, (Math.random() - 0.5) * state.shake * 22);
  }
  drawBackground(ctx, state.time);
  for (const s of state.shards) drawShard(ctx, s);
  for (const pw of state.powers) drawPower(ctx, pw);
  for (const e of state.enemies) drawEnemy(ctx, e);
  for (const b of state.bullets) {
    ctx.strokeStyle = '#aef3ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (const b of state.ebullets) {
    ctx.fillStyle = '#ff6b6b';
    ctx.shadowColor = '#ff6b6b';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  drawPlayer(ctx, state.player, state.time);
  for (const pt of state.parts) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life / 0.9);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawHud(ctx, state, best);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
  else if (screen === SCREEN_PAUSE) drawPause(ctx, state);
  else if (screen === SCREEN_OVER) drawOver(ctx, state, best);
}
