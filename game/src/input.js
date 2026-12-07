// Derby Senja — keyboard + mouse input.
// Arrow keys / WASD move, Space or X passes, C or Shift shoots, Shift sprints
// (hold with a direction), M mutes, Enter / click starts and restarts.

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pass: ['Space', 'KeyX'],
  shoot: ['KeyC'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  mute: ['KeyM'],
  start: ['Enter', 'NumpadEnter'],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let mouse = { x: -1, y: -1, clicked: false, down: false };

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    const code = codeOf(event);
    if (Object.values(KEYS).flat().includes(code)) event.preventDefault();
    if (!event.repeat) pressed.add(code);
    held.add(code);
  }
  function onKeyUp(event) {
    held.delete(codeOf(event));
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  function isDown(group) {
    return KEYS[group].some((code) => held.has(code));
  }
  function wasPressed(group) {
    return KEYS[group].some((code) => pressed.has(code));
  }

  return {
    get mouse() {
      return mouse;
    },
    axis() {
      let x = 0;
      let y = 0;
      if (isDown('left')) x -= 1;
      if (isDown('right')) x += 1;
      if (isDown('up')) y -= 1;
      if (isDown('down')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.sqrt(2);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    get sprint() {
      return isDown('sprint');
    },
    get passPressed() {
      return wasPressed('pass');
    },
    get shootPressed() {
      return wasPressed('shoot');
    },
    get mutePressed() {
      return wasPressed('mute');
    },
    get startPressed() {
      return wasPressed('start') || mouse.clicked;
    },
    get mouseClicked() {
      return mouse.clicked;
    },
    // Called once per frame after the game has read the inputs.
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
