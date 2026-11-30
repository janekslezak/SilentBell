// Wall-clock timer. UI callbacks may be throttled; session timestamps do not
// depend on them. Bells are pre-scheduled in audio-engine.js.

import { t } from './i18n.js';
import {
  startAudioSession, finishAudioSession, stopAudioSession,
  scheduleBells, cancelScheduledBells, onAudioStateChange, getAudioInfo
} from './audio-engine.js';
import { saveSession, showNoteField } from './log.js';
import { get, set, saveToStorage } from './state.js';
import { acquireWakeLock, releaseWakeLock } from './wakelock.js';

import {
  createSession, getTiming, buildBellSchedule, validateSession,
  clampDuration, MIN_DURATION_SECONDS, MAX_DURATION_SECONDS
} from './timing.js';

export const ACTIVE_SESSION_KEY = 'silent_bell_active_session_v1';
const COMPLETED_ID_KEY = 'silent_bell_last_completed_id';
let session = null;
let tickTimer = null;
let cleanupTimer = null;
let ui = {};
let finishing = false;
let recoveredLate = false;
let audioError = false;
let audioNeedsGesture = false;

function setMeditating(active) {
  document.body.classList.toggle('meditating', active);
  document.querySelectorAll('nav, footer, #view-log, #view-settings, #note-wrap').forEach(element => {
    element.inert = active;
  });
  // Keep the normal header visible but remove its secondary navigation controls.
  document.querySelectorAll('.header-controls button').forEach(button => {
    button.tabIndex = active ? -1 : 0;
  });
  updatePhaseLayout();
}

function updatePhaseLayout() {
  const preparing = !!session && getTiming(session).phase === 'preparing';
  document.body.classList.toggle('preparing', preparing);
  const preparationDisplay = document.getElementById('prepare-display');
  if (preparationDisplay) preparationDisplay.hidden = !preparing;
}

function showAudioRecovery(show) {
  document.body.classList.toggle('audio-needs-recovery', show);
  ui.statusEl?.setAttribute('role', show ? 'button' : 'status');
  ui.statusEl?.setAttribute('tabindex', show ? '0' : '-1');
  if (ui.statusEl) ui.statusEl.style.cursor = show ? 'pointer' : '';
}

export function getTotalSeconds() {
  return (get('timer.selectedMinutes') || 0) * 60 + (get('timer.selectedSeconds') || 0);
}

export function setTime(totalSeconds, displayEl) {
  const seconds = clampDuration(totalSeconds);
  set('timer.selectedMinutes', Math.floor(seconds / 60));
  set('timer.selectedSeconds', seconds % 60);
  if (displayEl) displayEl.textContent = formatTime(seconds);
  return seconds;
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(Number(seconds) || 0));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function getTimerState() {
  return {
    currentSound: get('audio.currentSound'), selectedMinutes: get('timer.selectedMinutes'),
    selectedSeconds: get('timer.selectedSeconds'), prepareSeconds: get('timer.prepareSeconds'),
    notesEnabled: get('settings.notes'), isRunning: !!session, phase: session ? getTiming(session).phase : 'idle'
  };
}

export function setCurrentSound(sound) { set('audio.currentSound', sound); }
export function setPrepareSeconds(seconds) { set('timer.prepareSeconds', Math.max(0, Math.min(60, Number(seconds) || 0))); }
export function setNotesEnabled(enabled) { set('settings.notes', enabled); }
export function setSelectedMinutes(minutes) { setTime(Number(minutes) * 60 + (get('timer.selectedSeconds') || 0)); }
export function setSelectedSeconds(seconds) { setTime((get('timer.selectedMinutes') || 0) * 60 + Number(seconds)); }
export function changeTime() { return !session; }
export function isTimerRunning() { return !!session; }
export function isFinishing() { return finishing; }
export function getActiveSession() { return session; }

function persistActive() {
  if (!session) return false;
  try { localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session)); return true; }
  catch { return false; }
}

function clearActive() {
  try { localStorage.removeItem(ACTIVE_SESSION_KEY); } catch { /* storage is optional */ }
}

function readActive() {
  try { return validateSession(JSON.parse(localStorage.getItem(ACTIVE_SESSION_KEY))); }
  catch { return null; }
}

function hasCompleted(id) {
  try { return localStorage.getItem(COMPLETED_ID_KEY) === String(id); }
  catch { return false; }
}

function markCompleted(id) {
  try { localStorage.setItem(COMPLETED_ID_KEY, String(id)); }
  catch { /* storage denial must not block the timer */ }
}

function updateUI() {
  if (!session) return;
  const timing = getTiming(session);
  updatePhaseLayout();
  const audioInfo = getAudioInfo();
  const recoveryNeeded = audioError || audioNeedsGesture || (session.sound !== 'none' && audioInfo.warning);
  showAudioRecovery(recoveryNeeded);
  if (timing.phase === 'preparing') {
    const preparationDisplay = document.getElementById('prepare-display');
    if (preparationDisplay) preparationDisplay.textContent = t('status_prepare').replace('{secs}', timing.remainingSeconds);
    // Preparation never replaces or consumes the selected meditation time.
    if (ui.displayEl) ui.displayEl.textContent = formatTime(session.durationSeconds);
  } else {
    if (ui.displayEl) ui.displayEl.textContent = formatTime(timing.remainingSeconds);
  }
  if (ui.statusEl && recoveryNeeded) ui.statusEl.textContent = audioError ? t('status_audio_unavailable') : t('status_audio_tap');
  else if (ui.statusEl) ui.statusEl.textContent = '';
  if (ui.btnStart) ui.btnStart.disabled = !recoveryNeeded;
  if (ui.btnStop) ui.btnStop.disabled = false;
}

function queueTick() {
  clearTimeout(tickTimer);
  tickTimer = setTimeout(() => {
    if (!session || finishing) return;
    const timing = getTiming(session);
    if (timing.phase === 'complete') {
      void completeSession();
      return;
    }
    updateUI();
    queueTick();
  }, 250); // refreshes only; timestamp calculations carry the actual timing
}

function scheduleAudio() {
  if (session?.sound !== 'none') scheduleBells(buildBellSchedule(session), { includeLateEnd: recoveredLate });
}

function startTicker() {
  clearTimeout(tickTimer);
  recoveredLate = false;
  setMeditating(true);
  scheduleAudio();
  updateUI();
  queueTick();
}

export async function startSession(displayEl, statusEl, btnStart, btnStop, options = {}) {
  if (session || finishing) return { started: false, reason: 'busy' };
  ui = { displayEl, statusEl, btnStart, btnStop };
  clearTimeout(cleanupTimer);
  // Hide any lingering note field from a previous stopped session.
  const noteWrap = document.getElementById('note-wrap');
  if (noteWrap) noteWrap.style.display = 'none';
  const durationSeconds = clampDuration(options.durationSeconds ?? getTotalSeconds());
  // Persist the exact selected duration, including seconds set by dragging.
  setTime(durationSeconds, displayEl);
  const sound = options.sound || get('audio.currentSound') || 'bell';
  audioError = false;
  audioNeedsGesture = false;
  session = createSession({
    durationSeconds,
    prepareSeconds: get('timer.prepareSeconds'),
    intervalMinutes: options.intervalMinutes ?? get('settings.interval'),
    sound,
    volume: get('audio.volume'),
    notesEnabled: get('settings.notes')
  });
  persistActive();
  updateUI();
  try {
    // Start is called by a trusted click. Audio is unlocked before any awaits
    // that could delay preparation or lose the user activation.
    if (session.sound !== 'none') await startAudioSession();
  } catch (error) {
    // Timing and logging must remain usable if media focus/autoplay is denied.
    console.warn('[Timer] Audio unavailable:', error.message);
    audioError = true;
    if (statusEl) statusEl.textContent = t('status_audio_unavailable');
  }
  await acquireWakeLock().catch(() => {});
  startTicker();
  return { started: true, session };
}

async function completeSession() {
  if (!session || finishing) return;
  const completed = session;
  finishing = true;
  clearTimeout(tickTimer);
  tickTimer = null;
  setMeditating(false);
  void releaseWakeLock();
  const audioInfo = getAudioInfo();
  const mayHaveMissedEndBell = document.hidden || !audioInfo.active || audioInfo.state !== 'running';
  if (completed.sound !== 'none') await finishAudioSession();
  if (mayHaveMissedEndBell) setPendingEndBell(completed.sound);
  clearActive();
  // Do not mark before writing the log: a failed write must remain retryable.
  if (!hasCompleted(completed.id)) {
    if (completed.notesEnabled) {
      showNoteField(true, completed.durationSeconds, '', {
        id: completed.id, startedAt: completed.startedAt, planned: completed.durationSeconds,
        sound: completed.sound, completionId: completed.id
      });
    } else {
      saveSession(true, completed.durationSeconds, '', {
        id: completed.id, startedAt: completed.startedAt, planned: completed.durationSeconds,
        sound: completed.sound, completionId: completed.id
      });
    }
    markCompleted(completed.id);
  }
  session = null;
  finishing = false;
  recoveredLate = false;
  document.querySelectorAll('.nav-btn').forEach(button => { button.disabled = false; });
  updateIdleUI(t('status_complete'));
  cleanupTimer = setTimeout(() => { void stopAudioSession(); }, 15000);
}

export function stopSession(displayEl, statusEl, btnStart, btnStop) {
  if (ui.displayEl !== displayEl) ui = { displayEl, statusEl, btnStart, btnStop };
  if (finishing) return { stopped: false, reason: 'finishing' };
  if (!session) return { stopped: false };
  const stopped = session;
  const actual = Math.min(stopped.durationSeconds, Math.max(0, Math.floor((Date.now() - stopped.startedAt) / 1000)));
  session = null;
  clearTimeout(tickTimer);
  clearTimeout(cleanupTimer);
  tickTimer = null;
  clearActive();
  setMeditating(false);
  cancelScheduledBells();
  void stopAudioSession();
  void releaseWakeLock();
  if (actual >= 1) {
    if (stopped.notesEnabled) {
      showNoteField(false, actual, '', {
        id: Date.now(), startedAt: stopped.startedAt, planned: stopped.durationSeconds,
        sound: stopped.sound, completionId: stopped.id
      });
    } else {
      saveSession(false, actual, '', {
        id: Date.now(), startedAt: stopped.startedAt, planned: stopped.durationSeconds,
        sound: stopped.sound, completionId: stopped.id
      });
    }
  }
  document.querySelectorAll('.nav-btn').forEach(button => { button.disabled = false; });
  updateIdleUI(actual >= 1 ? t('status_stopped') : t('status_ready'));
  return { stopped: true, early: actual > 0, actual };
}

function updateIdleUI(status = t('status_ready')) {
  updatePhaseLayout();
  showAudioRecovery(false);
  const preparationDisplay = document.getElementById('prepare-display');
  if (preparationDisplay) {
    preparationDisplay.hidden = true;
    preparationDisplay.textContent = '';
  }
  if (ui.statusEl) ui.statusEl.textContent = status;
  if (ui.btnStart) { ui.btnStart.disabled = false; ui.btnStart.textContent = t('btn_start'); }
  if (ui.btnStop) ui.btnStop.disabled = true;
  if (ui.displayEl) ui.displayEl.textContent = formatTime(getTotalSeconds());
}

// Kept as a small compatibility wrapper for the existing application API.
export async function startCountdown(displayEl, statusEl, btnStart, btnStop, onComplete, options) {
  return startSession(displayEl, statusEl, btnStart, btnStop, options).then(result => {
    if (result.started) onComplete?.(result.session);
    return result;
  });
}

export function clearCountdown() { return !!session && getTiming(session).phase === 'preparing'; }

export function initTimer(elements) {
  ui = elements;
  onAudioStateChange(({ warning }) => {
    if (!session || finishing || document.hidden) return;
    if (warning) {
      audioNeedsGesture = true;
      elements.statusEl.textContent = t('status_audio_tap');
      if (ui.btnStart) { ui.btnStart.disabled = false; ui.btnStart.textContent = t('btn_resume_audio'); }
    } else if (!audioError) updateUI();
  });
  const restoreWhenVisible = async () => {
    if (!session || finishing || document.hidden || session.sound === 'none') return;
    const info = getAudioInfo();
    if (!info.active || info.warning) {
      const restoredAudio = await resumeAudio();
      if (!restoredAudio && elements.statusEl) {
        elements.statusEl.textContent = t('status_audio_tap');
        if (ui.btnStart) { ui.btnStart.disabled = false; ui.btnStart.textContent = t('btn_resume_audio'); }
      }
    }
  };
  document.addEventListener('visibilitychange', () => { void restoreWhenVisible(); });
  window.addEventListener('pageshow', () => { void restoreWhenVisible(); });
  const restored = readActive();
  if (!restored) {
    clearActive();
    updateIdleUI();
    return false;
  }
  session = restored;
  recoveredLate = getTiming(session).phase === 'complete';
  audioError = false;
  setMeditating(!recoveredLate);
  updateUI();
  // A reload is not a trusted gesture. Reconnect audio where allowed; if the
  // browser requires interaction, the timer still recovers and displays why.
  const restoreAudio = session.sound === 'none' ? Promise.resolve() : startAudioSession();
  void restoreAudio.then(async () => {
    if (!session) return;
    if (recoveredLate) {
      scheduleAudio();
      await completeSession();
    } else {
      await acquireWakeLock().catch(() => {});
      startTicker();
    }
  }).catch(() => {
    if (!session) return;
    if (recoveredLate) void completeSession();
    else {
      audioError = true;
      audioNeedsGesture = true;
      elements.statusEl.textContent = t('status_audio_tap');
      if (ui.btnStart) { ui.btnStart.disabled = false; ui.btnStart.textContent = t('btn_resume_audio'); }
      startTickerWithoutAudio();
    }
  });
  return true;
}

function startTickerWithoutAudio() {
  // Date-based timing and persistence are independent from sound availability.
  setMeditating(true);
  updateUI();
  queueTick();
}

export async function resumeAudio() {
  if (!session || finishing) return false;
  try {
    if (session.sound !== 'none') await startAudioSession();
    await acquireWakeLock().catch(() => {});
    audioError = false;
    audioNeedsGesture = false;
    recoveredLate = false; // never repeat an overdue end bell during audio recovery
    scheduleAudio();
    if (ui.btnStart) { ui.btnStart.disabled = true; ui.btnStart.textContent = t('btn_start'); }
    updateUI();
    return true;
  } catch {
    audioError = true;
    if (ui.statusEl) ui.statusEl.textContent = t('status_audio_unavailable');
    return false;
  }
}

export function getDebugState() {
  return { session, finishing, audio: getAudioInfo(), minDuration: MIN_DURATION_SECONDS, maxDuration: MAX_DURATION_SECONDS };
}
