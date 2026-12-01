// Keyboard and pointer input. Held keys give a steering direction and an aim; one-shot
// presses (start or restart, pause, mute, dash) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted twice.
// The mouse position is converted from page pixels into arena coordinates.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter', 'KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const DASH = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let firing = false;
  let spaceHeld = false;
  let dashQueued = false;
  let mouseX = FIELD.width / 2;
  let mouseY = FIELD.height / 2 - 120;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * FIELD.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * FIELD.height;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      keys.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (event.code === 'Space') spaceHeld = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (DASH.has(event.code)) {
      // Dash lives apart from the screen actions: the loop reads it through frame(),
      // and takeActions must never swallow it before the world sees it.
      if (!event.repeat) dashQueued = true;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') spaceHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.clear();
    firing = false;
    spaceHeld = false;
    dashQueued = false;
  });
  canvas.addEventListener('pointermove', toField);
  canvas.addEventListener('pointerdown', (event) => {
    toField(event);
    firing = true;
    if (!event.repeat) actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    firing = false;
  });

  function direction() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      if (LEFT.has(code)) x -= 1;
      else if (RIGHT.has(code)) x += 1;
      else if (UP.has(code)) y -= 1;
      else if (DOWN.has(code)) y += 1;
    }
    return { moveX: x, moveY: y };
  }

  /** The frame's input for the world: steering, aim, firing, and a dash if one was queued. */
  function frame() {
    const d = direction();
    const dash = dashQueued;
    dashQueued = false;
    return {
      moveX: d.moveX,
      moveY: d.moveY,
      aimX: mouseX,
      aimY: mouseY,
      firing: firing || spaceHeld,
      dash,
    };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { frame, takeActions };
}
