// Harbor Lights Soccer — keyboard and mouse input. Keys are read every frame;
// one-shot actions (shoot, pass, pause, restart, mute, confirm) are queued and
// handed out once, so a held key never fires twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_SHOOT = 16;

export function createPitchInput(canvas) {
  const held = new Set();
  let queued = 0;
  let passPoint = null; // {x, y} in canvas pixels, consumed once
  let movePoint = null; // mouse-held steering target, cleared on release

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      return;
    }
    held.add(event.code);
    if (event.code === 'Space') {
      queued |= ACTION_SHOOT;
      event.preventDefault();
    } else if (event.code === 'Enter') queued |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
    else if (event.code === 'KeyR') queued |= ACTION_RESTART;
    else if (event.code === 'KeyM') queued |= ACTION_MUTE;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    passPoint = point;
    movePoint = point;
  });
  window.addEventListener('mouseup', () => {
    movePoint = null;
  });
  canvas.addEventListener('mousemove', (event) => {
    if (movePoint !== null) movePoint = canvasPoint(event);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let x = 0;
    let y = 0;
    if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
    if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
    if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
    if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
    if (x === 0 && y === 0 && movePoint !== null) return { mx: 0, my: 0, steer: movePoint };
    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }
    return { mx: x, my: y, steer: null };
  }

  return {
    direction,
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    takePassPoint() {
      const point = passPoint;
      passPoint = null;
      return point;
    },
  };
}
