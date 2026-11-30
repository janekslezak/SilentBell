// Native Screen Wake Lock only. It does not survive a manually locked screen;
// background audio is handled separately by audio-engine.js.

let sentinel = null;
let wanted = false;
let reacquiring = false;

export async function acquireWakeLock() {
  wanted = true;
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return 'unavailable';
  try {
    if (sentinel && !sentinel.released) return 'screen';
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
      if (wanted && document.visibilityState === 'visible' && !reacquiring) {
        reacquiring = true;
        setTimeout(() => {
          reacquiring = false;
          void acquireWakeLock();
        }, 250);
      }
    }, { once: true });
    return 'screen';
  } catch {
    return 'unavailable';
  }
}

export async function releaseWakeLock() {
  wanted = false;
  const current = sentinel;
  sentinel = null;
  if (current) {
    try { await current.release(); } catch { /* already released */ }
  }
}

export function isWakeLockActive() { return !!sentinel && !sentinel.released; }
export function getWakeLockMethod() { return isWakeLockActive() ? 'screen' : 'none'; }
export function getWakeLockInfo() { return { isActive: isWakeLockActive(), currentMethod: getWakeLockMethod() }; }
