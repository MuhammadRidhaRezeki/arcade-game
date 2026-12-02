// Keyboard + mouse + touch input, read once per frame. The game polls
// `direction()` for steering and `takeActions()` for one-shot buttons, so a
// held key never double-fires a pause or a bomb.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BOMB = 4;
export const ACTION_MUTE = 8;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyX: ACTION_BOMB,
  KeyC: ACTION_BOMB,
  KeyM: ACTION_MUTE,
};

const KEY_DIRECTIONS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let firing = false;
  let pointer = null;

  function onKeyDown(event) {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space' || event.code === 'KeyZ') firing = true;
    const action = KEY_ACTIONS[event.code];
    if (action) queued |= action;
  }

  function onKeyUp(event) {
    held.delete(event.code);
    if (event.code === 'Space' || event.code === 'KeyZ') firing = false;
  }

  function onPointer(event, down) {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    if (down) {
      firing = true;
      queued |= ACTION_CONFIRM;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', (event) => onPointer(event, true));
  canvas.addEventListener('pointermove', (event) => onPointer(event, false));
  window.addEventListener('pointerup', () => { firing = false; });
  window.addEventListener('blur', () => { held.clear(); firing = false; });

  return {
    /** Steering vector for this frame, normalised, from keys or pointer. */
    direction(playerX, playerY) {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const d = KEY_DIRECTIONS[code];
        if (d) { x += d[0]; y += d[1]; }
      }
      if (x !== 0 || y !== 0) {
        const len = Math.hypot(x, y);
        return { x: x / len, y: y / len };
      }
      if (pointer && firing) {
        const dx = pointer.x - playerX;
        const dy = pointer.y - playerY;
        const dist = Math.hypot(dx, dy);
        if (dist > 12) return { x: dx / dist, y: dy / dist };
      }
      return { x: 0, y: 0 };
    },
    /** True while the fire button (Space, Z or pointer) is held. */
    isFiring() {
      return firing;
    },
    /** One-shot actions pressed since the last read; reading clears them. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
