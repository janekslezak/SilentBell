import { get, set, saveToStorage } from './state.js';
import { setVolume } from './audio-engine.js';

const refs = {};
const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function initSettingsRefs() {
  for (const key of ['duration', 'sound', 'prepare', 'notes', 'volume']) {
    refs[key] = document.getElementById(`settings-${key}`);
  }
  refs.interval = document.getElementById('interval-select');
  refs.volumeValue = document.getElementById('volume-value');
}

export function loadSettings(displayEl) {
  const duration = get('settings.duration');
  const seconds = getTotalSelectedSeconds();
  if (refs.duration && document.activeElement !== refs.duration) refs.duration.value = duration;
  if (refs.sound) refs.sound.value = get('settings.sound');
  if (refs.prepare) refs.prepare.value = get('settings.prepare');
  if (refs.interval) {
    const interval = String(get('settings.interval'));
    // Old interval values are whole minutes. Custom minute intervals still
    // remain in state even if the select does not contain that exact option.
    refs.interval.value = interval;
  }
  if (refs.notes) refs.notes.value = get('settings.notes') ? 'on' : 'off';
  if (refs.volume) refs.volume.value = Math.round(get('settings.volume') * 100);
  if (refs.volumeValue) refs.volumeValue.textContent = `${Math.round(get('settings.volume') * 100)}%`;
  setVolume(get('settings.volume'));
  if (displayEl) {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    displayEl.textContent = `${m}:${s}`;
  }
}

function getTotalSelectedSeconds() {
  return (get('timer.selectedMinutes') || 0) * 60 + (get('timer.selectedSeconds') || 0);
}

export function setupSettingsListeners(displayEl, { onTimerChange } = {}) {
  refs.duration?.addEventListener('change', () => {
    const value = Math.round(clamp(refs.duration.value, 1, 480, 20));
    refs.duration.value = value;
    set('settings.duration', value);
    const seconds = get('timer.selectedSeconds') || 0;
    set('timer.selectedMinutes', value);
    saveToStorage();
    if (displayEl) displayEl.textContent = `${String(value).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    onTimerChange?.();
  });
  refs.sound?.addEventListener('change', () => {
    set('settings.sound', refs.sound.value);
    set('audio.currentSound', refs.sound.value);
    saveToStorage();
  });
  refs.prepare?.addEventListener('change', () => {
    const value = Math.round(clamp(refs.prepare.value, 0, 60, 10));
    refs.prepare.value = value;
    set('settings.prepare', value);
    set('timer.prepareSeconds', value);
    saveToStorage();
  });
  refs.interval?.addEventListener('change', () => {
    const value = Number(refs.interval.value);
    if (![0, 5, 10, 15, 20, 30].includes(value)) return;
    set('settings.interval', value);
    saveToStorage();
  });
  refs.notes?.addEventListener('change', () => {
    set('settings.notes', refs.notes.value === 'on');
    saveToStorage();
  });
  refs.volume?.addEventListener('input', () => {
    const value = clamp(refs.volume.value, 0, 100, 80) / 100;
    set('settings.volume', value);
    set('audio.volume', value);
    setVolume(value);
    if (refs.volumeValue) refs.volumeValue.textContent = `${Math.round(value * 100)}%`;
    saveToStorage();
  });
}
