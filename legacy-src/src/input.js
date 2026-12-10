// Keyboard (arrows / WASD, Space or Shift = gear), on-screen touch, and gamepad.
// Held keys are level state; presses are latched and the gear toggle is a queue, so nothing is lost when a rendered
// frame runs zero (or several) fixed sim steps. The main loop drains them one fixed step at a time:
//   readInput()      -> held state (steer / gas / brake), NOT consuming anything
//   takeGearToggle() -> true once per queued press (call once per fixed step)
//   endFrameLatches()-> after the first fixed step of a frame, forget the "tapped since last step" latches
const keys = new Set();
const tapped = new Set();            // keys pressed since the last fixed step (covers taps shorter than one step)
const touchTapped = new Set();
const GEAR_QUEUE_MAX = 8;
let gearQueue = 0;                   // queued gear presses (Space / Shift / touch GEAR / pad X-Y), one toggle each
const pushGear = () => { if (gearQueue < GEAR_QUEUE_MAX) gearQueue++; };
let resetQueue = 0;
const pushReset = () => { if (resetQueue < 4) resetQueue++; };
const touch = { left: false, right: false, gas: false, brake: false };
let padPrevGear = false;
const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function initInput(onAnyKey) {
  window.addEventListener('keydown', (e) => {
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) pushGear();
    if (!e.repeat && e.code === 'KeyR') pushReset();
    if (!e.repeat) tapped.add(e.code);
    keys.add(e.code);
    onAnyKey && onAnyKey(e);
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); });
  window.addEventListener('blur', () => { keys.clear(); tapped.clear(); touchTapped.clear(); gearQueue = 0; resetQueue = 0; Object.keys(touch).forEach((k) => (touch[k] = false)); });
}

export function bindTouch(el, name) {
  const on = (e) => { e.preventDefault(); if (name === 'gear') pushGear(); else if (name === 'reset') pushReset(); else { touch[name] = true; touchTapped.add(name); } el.classList.add('on'); };
  const off = (e) => { e.preventDefault(); if (name !== 'gear') touch[name] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function readInput() {
  const k = (c) => keys.has(c) || tapped.has(c);
  const t = (n) => touch[n] || touchTapped.has(n);
  const touchSteer = t('left') || t('right');
  let steer = (k('ArrowRight') || k('KeyD') || t('right') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') || t('left') ? 1 : 0);
  let throttle = k('ArrowUp') || k('KeyW') || t('gas') ? 1 : 0;
  let brake = k('ArrowDown') || k('KeyS') || t('brake') ? 1 : 0;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const ax = gp.axes[0] || 0;
      if (Math.abs(ax) > 0.15) steer = Math.max(-1, Math.min(1, ax));
      if (gp.buttons[14] && gp.buttons[14].pressed) steer = -1;
      if (gp.buttons[15] && gp.buttons[15].pressed) steer = 1;
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
      if (rt > 0.1 || (gp.buttons[0] && gp.buttons[0].pressed)) throttle = Math.max(throttle, rt || 1);
      const lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      if (lt > 0.1 || (gp.buttons[1] && gp.buttons[1].pressed)) brake = Math.max(brake, lt || 1);
      const gb = !!((gp.buttons[2] && gp.buttons[2].pressed) || (gp.buttons[3] && gp.buttons[3].pressed));
      if (gb && !padPrevGear) pushGear();
      padPrevGear = gb;
    }
  } catch (e) { /* ignore */ }
  return { steer, throttle, brake, gearToggle: false, touchSteer };
}
// One queued gear press per call: true = toggle on this fixed step.
export function takeGearToggle() { if (gearQueue > 0) { gearQueue--; return true; } return false; }
export function takeReset() { if (resetQueue > 0) { resetQueue--; return true; } return false; }
export function endFrameLatches() { tapped.clear(); touchTapped.clear(); }
export function clearInputQueues() { gearQueue = 0; resetQueue = 0; tapped.clear(); touchTapped.clear(); }
export function inputQueueDepth() { return gearQueue; }
export function anyTouchHeld() { return touch.left || touch.right || touch.gas || touch.brake; }
