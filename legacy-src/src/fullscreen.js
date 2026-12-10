// Web build only: go fullscreen + lock landscape on the first touch gesture (Android Chrome is the target), plus a
// visible toggle for players who want it (or who exited fullscreen). Everything is best-effort and silent on failure.
//   - Skipped when the page is inside an iframe, and in the portal builds (CrazyGames / Playgama handle their own frame).
//   - Auto-request only on touch devices; desktop players get just the toggle button.
//   - Auto-request is attempted once (the first user gesture); the toggle can be used any time.
//   - iPhone Safari has no element fullscreen (document.fullscreenEnabled is false/undefined): the toggle stays hidden;
//     use Add to Home Screen (manifest + apple-mobile-web-app-capable) for a chrome-less launch there.

const st = { enabled: false, attempted: false, touchOnly: true };

export function isFramed() {
  try { return window.self !== window.top; } catch (e) { return true; }
}
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
function apiAvailable() {
  const el = document.documentElement;
  const on = document.fullscreenEnabled !== undefined ? document.fullscreenEnabled : document.webkitFullscreenEnabled;
  return !!(el && (el.requestFullscreen || el.webkitRequestFullscreen) && on !== false && on !== undefined);
}

async function lockLandscape() {
  try {
    const o = window.screen && window.screen.orientation;
    if (o && typeof o.lock === 'function') await o.lock('landscape');
  } catch (e) { /* unsupported or refused: ignore */ }
}

// Must run inside a user gesture. Never throws.
export async function enterFullscreen() {
  try {
    const el = document.documentElement;
    let p;
    if (el.requestFullscreen) p = el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) p = el.webkitRequestFullscreen();
    if (p && typeof p.then === 'function') await p;
  } catch (e) { /* refused / unsupported: ignore */ }
  await lockLandscape();
}
export async function exitFullscreen() {
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  } catch (e) { /* ignore */ }
  try { const o = window.screen && window.screen.orientation; if (o && o.unlock) o.unlock(); } catch (e) { /* ignore */ }
}

function syncButtons(shown) {
  document.querySelectorAll('.fsToggle').forEach((b) => {
    b.classList.toggle('hidden', !shown);
    b.textContent = fsElement() ? 'Exit fullscreen' : 'Fullscreen';
  });
}

// platformId: 'web' | 'crazygames' | 'playgama'; isTouch(): current touch-UI state.
export function initFullscreen(platformId, isTouch) {
  st.enabled = platformId === 'web' && !isFramed();
  const show = () => st.enabled && apiAvailable();
  syncButtons(show());
  if (!st.enabled) return st;
  const toggle = (e) => {
    e && e.preventDefault && e.preventDefault();
    st.attempted = true;
    if (fsElement()) exitFullscreen(); else enterFullscreen();
  };
  document.querySelectorAll('.fsToggle').forEach((b) => b.addEventListener('click', toggle));
  document.addEventListener('fullscreenchange', () => syncButtons(show()));
  document.addEventListener('webkitfullscreenchange', () => syncButtons(show()));
  // first completed touch tap (pointerup / touchend count as user activation on Android Chrome)
  const onGesture = (e) => {
    if (st.attempted) return;
    const touch = (e && e.pointerType === 'touch') || isTouch();
    if (!touch) return;
    if (e.target && e.target.closest && e.target.closest('.fsToggle')) return; // the toggle handles itself
    st.attempted = true;
    window.removeEventListener('pointerup', onGesture, true);
    if (fsElement()) return;
    enterFullscreen();
  };
  window.addEventListener('pointerup', onGesture, true);
  return st;
}
export const fullscreenState = st;
