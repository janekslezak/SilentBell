// General capability checks and platform detection.
export const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
export const isTouchDevice = navigator.maxTouchPoints > 0;
export const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /android/i.test(navigator.userAgent);
export const supportsWebAudio = () => !!window.AudioContext;
export const supportsWakeLock = () => 'wakeLock' in navigator;
export const supportsVibration = () => 'vibrate' in navigator;
export function supportsLocalStorage() {
  try {
    localStorage.setItem('__storage_test__', '1');
    localStorage.removeItem('__storage_test__');
    return true;
  } catch { return false; }
}
