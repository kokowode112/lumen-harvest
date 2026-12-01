// Lumen Harvest — keyboard and mouse. The game reads this once a frame:
// which way the skiff should thrust, where it should aim, whether the
// trigger is held. Edge presses (start, pause, mute) go out as events.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    /** Callbacks the main loop wires up: onStart, onPause, onMute. */
    onStart: null,
    onPause: null,
    onMute: null,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 960,
      y: ((event.clientY - rect.top) / rect.height) * 640,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') {
      if (input.onStart) input.onStart();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (input.onPause) input.onPause();
    }
    if (event.code === 'KeyM') {
      if (input.onMute) input.onMute();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    if (input.onStart) input.onStart();
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Thrust direction from WASD / arrows, normalised. */
  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  /** The frame's control state for the world step. */
  input.read = function read(player) {
    const move = moveVector();
    return {
      mx: move.x,
      my: move.y,
      aimX: input.mouseX || player.x,
      aimY: input.mouseY || player.y - 80,
      fire: input.mouseDown || keys.has('Space'),
    };
  };

  return input;
}
