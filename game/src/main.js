// Lumen Harvest — boot, the frame loop and the screen state machine.
// Title -> playing -> paused -> game over, plus the ?shot= mode that
// stages one frozen scene for a screenshot.
import { FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, resetWorld, stepWorld, EVENT_OVER } from './world.js';
import { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const BEST_KEY = 'lumen-harvest-best';
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  best = 0;
}

function saveBest(score) {
  if (score > best) {
    best = score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Private mode or no storage: the session's best still shows.
    }
  }
}

// The canvas keeps the field's 3:2 shape and fits the window.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);

let screen = SCREEN_TITLE;
let last = performance.now();
let acc = 0;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function startGame() {
  audio.ensure();
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
    resetWorld(world);
    screen = SCREEN_PLAY;
    setStatus('Playing. Score 0, 3 lives, wave 1.');
  }
}

function togglePause() {
  if (screen === SCREEN_PLAY) {
    screen = SCREEN_PAUSE;
    setStatus('Paused.');
  } else if (screen === SCREEN_PAUSE) {
    screen = SCREEN_PLAY;
    setStatus('Playing.');
  }
}

input.onStart = () => {
  if (shotName) return;
  startGame();
};
input.onPause = () => {
  if (shotName) return;
  togglePause();
};
input.onMute = () => {
  audio.muted = !audio.muted;
  setStatus(audio.muted ? 'Muted.' : 'Sound on.');
};
canvas.addEventListener('pointerdown', () => audio.ensure());

if (shotName) {
  // Screenshot mode: stage the scene once and hold the frame still.
  const staged = stageShot(shotName, world);
  draw(ctx, world, staged.screen, staged.best);
  setStatus(`Screenshot scene: ${shotName}.`);
} else {
  // A living backdrop behind the title: the autopilot flies on its own.
  const backdrop = { mx: 0, my: 0, aimX: FIELD.width / 2, aimY: 100, fire: false };
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_TITLE) {
      acc += dt;
      while (acc >= STEP) {
        stepWorld(world, STEP, backdrop, null);
        acc -= STEP;
        if (world.over) resetWorld(world);
      }
    } else if (screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        const events = stepWorld(world, STEP, input.read(world.player), audio);
        acc -= STEP;
        if (events & EVENT_OVER) {
          screen = SCREEN_OVER;
          saveBest(world.score);
          setStatus(`Game over. Final score ${world.score}, wave ${world.wave}.`);
          break;
        }
      }
    }
    draw(ctx, world, screen, best);
    requestAnimationFrame(frame);
  }
  setStatus('Lumen Harvest. Click or press Enter to launch.');
  requestAnimationFrame(frame);
}
