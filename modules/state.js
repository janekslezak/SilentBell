// Versioned settings with deep merging and validation. Meditation logs and
// active-session snapshots deliberately use separate localStorage keys.

export const STORAGE_KEY = 'silent_bell_state';

export const defaultState = {
  version: 2,
  timer: { selectedMinutes: 20, selectedSeconds: 0, prepareSeconds: 10 },
  audio: { currentSound: 'bell', volume: 0.8 },
  settings: {
    duration: 20, sound: 'bell', volume: 0.8, interval: 0,
    prepare: 10, notes: true, chartMode: 'week', includeEmptyDays: false
  }
};

function merge(defaults, saved) {
  const result = { ...defaults };
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return result;
  for (const [key, value] of Object.entries(saved)) {
    if (!(key in defaults)) continue; // drop obsolete keys such as timer.isRunning
    if (defaults[key] && typeof defaults[key] === 'object' && !Array.isArray(defaults[key])) {
      result[key] = merge(defaults[key], value);
    } else if (typeof value === typeof defaults[key]) {
      result[key] = value;
    }
  }
  return result;
}

export let state = merge(defaultState, null);

const numberIn = (value, fallback, min, max) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function sanitizeState(value) {
  const result = merge(defaultState, value);
  result.version = 2;
  result.settings.duration = Math.round(numberIn(result.settings.duration, 20, 1, 480));
  result.settings.interval = numberIn(result.settings.interval, 0, 0, 480);
  result.settings.prepare = Math.round(numberIn(result.settings.prepare, 10, 0, 60));
  result.settings.volume = numberIn(result.settings.volume, 0.8, 0, 1);
  result.settings.notes = result.settings.notes === true;
  result.settings.includeEmptyDays = result.settings.includeEmptyDays === true;
  if (!['week', 'average'].includes(result.settings.chartMode)) result.settings.chartMode = 'week';
  if (!['bell', 'bowl', 'none'].includes(result.settings.sound)) result.settings.sound = 'bell';
  result.timer.selectedMinutes = Math.round(numberIn(result.timer.selectedMinutes, result.settings.duration, 0, 480));
  result.timer.selectedSeconds = Math.round(numberIn(result.timer.selectedSeconds, 0, 0, 59));
  if (result.timer.selectedMinutes === 0 && result.timer.selectedSeconds < 60) result.timer.selectedSeconds = 60;
  result.timer.prepareSeconds = result.settings.prepare;
  result.audio.currentSound = result.settings.sound;
  result.audio.volume = result.settings.volume;
  return result;
}

export function loadFromStorage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    state = sanitizeState(stored ? JSON.parse(stored) : null);
  } catch {
    state = sanitizeState(null);
  }
  return state;
}

export function saveToStorage() {
  state = sanitizeState(state);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // The current session can still run in memory.
  }
}

export function get(key) {
  return key.split('.').reduce((value, part) => value?.[part], state);
}

export function set(key, value) {
  const keys = key.split('.');
  let target = state;
  for (const part of keys.slice(0, -1)) {
    if (!target[part] || typeof target[part] !== 'object') target[part] = {};
    target = target[part];
  }
  target[keys.at(-1)] = value;
}
