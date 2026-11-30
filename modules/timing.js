// Pure timing helpers. Wall-clock timestamps are the source of truth;
// JavaScript callbacks only refresh the UI and persist completion.

export const MIN_DURATION_SECONDS = 60;
export const MAX_DURATION_SECONDS = 8 * 60 * 60;

export function clampDuration(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return MIN_DURATION_SECONDS;
  return Math.min(MAX_DURATION_SECONDS, Math.max(MIN_DURATION_SECONDS, Math.round(number)));
}

export function createSession({
  id = Date.now(),
  createdAt = Date.now(),
  durationSeconds,
  prepareSeconds = 0,
  intervalMinutes = 0,
  sound = 'bell',
  volume = 0.8,
  notesEnabled = true
} = {}) {
  const duration = clampDuration(durationSeconds);
  const preparation = Math.min(60, Math.max(0, Math.round(Number(prepareSeconds) || 0)));
  const startedAt = createdAt + preparation * 1000;
  return {
    version: 1,
    id,
    createdAt,
    startedAt,
    endAt: startedAt + duration * 1000,
    durationSeconds: duration,
    prepareSeconds: preparation,
    intervalMinutes: Math.min(480, Math.max(0, Number(intervalMinutes) || 0)),
    sound: ['bell', 'bowl', 'none'].includes(sound) ? sound : 'bell',
    volume: Math.min(1, Math.max(0, Number(volume) || 0)),
    notesEnabled: notesEnabled !== false
  };
}

export function getTiming(session, now = Date.now()) {
  if (!session) return { phase: 'idle', remainingSeconds: 0, elapsedSeconds: 0 };
  const elapsedSeconds = Math.max(0, (now - session.startedAt) / 1000);
  if (now < session.startedAt) {
    return {
      phase: 'preparing',
      remainingSeconds: Math.max(1, Math.ceil((session.startedAt - now) / 1000)),
      elapsedSeconds: 0
    };
  }
  if (now < session.endAt) {
    return {
      phase: 'meditating',
      remainingSeconds: Math.max(1, Math.ceil((session.endAt - now) / 1000)),
      elapsedSeconds
    };
  }
  return {
    phase: 'complete',
    remainingSeconds: 0,
    elapsedSeconds: session.durationSeconds
  };
}

// Every bell is scheduled up front on the AudioContext timeline. Missed
// intervals are intentionally skipped when an interrupted session resumes.
export function buildBellSchedule(session) {
  if (!session || session.sound === 'none') return [];
  const sound = session.sound;
  const events = [{ id: `${session.id}:start`, kind: 'start', at: session.startedAt, sound }];
  const intervalMs = session.intervalMinutes * 60 * 1000;
  if (intervalMs > 0) {
    for (let at = session.startedAt + intervalMs; at < session.endAt; at += intervalMs) {
      events.push({ id: `${session.id}:interval:${at}`, kind: 'interval', at, sound });
    }
  }
  events.push({ id: `${session.id}:end`, kind: 'end', at: session.endAt, sound });
  return events;
}

export function validateSession(value, now = Date.now()) {
  if (!value || value.version !== 1 || !Number.isFinite(value.id) || value.id <= 0) return null;
  if (!Number.isInteger(value.durationSeconds) || value.durationSeconds < MIN_DURATION_SECONDS || value.durationSeconds > MAX_DURATION_SECONDS) return null;
  if (!Number.isInteger(value.prepareSeconds) || value.prepareSeconds < 0 || value.prepareSeconds > 60) return null;
  if (!Number.isInteger(value.intervalMinutes) || value.intervalMinutes < 0 || value.intervalMinutes > 480) return null;
  if (![value.createdAt, value.startedAt, value.endAt].every(timestamp => Number.isFinite(timestamp) && timestamp > 0)) return null;
  if (value.endAt !== value.startedAt + value.durationSeconds * 1000) return null;
  if (value.startedAt !== value.createdAt + value.prepareSeconds * 1000) return null;
  if (value.startedAt > now + 60000 || value.createdAt > now + 60000) return null;
  if (value.endAt <= now - 24 * 60 * 60 * 1000) return null;
  // Very old/corrupted snapshots are not allowed to create unbounded work.
  if (now - value.startedAt > MAX_DURATION_SECONDS * 1000 + 24 * 60 * 60 * 1000) return null;
  if (!['bell', 'bowl', 'none'].includes(value.sound)) return null;
  if (!Number.isFinite(value.volume) || value.volume < 0 || value.volume > 1) return null;
  return createSession(value);
}
