import { t, initI18n, setLang, getCurrentLang } from './modules/i18n.js';
import { playTestSound, getAudioInfo } from './modules/audio-engine.js';
import {
  setTime, changeTime, isTimerRunning, isFinishing, getTotalSeconds,
  startSession, stopSession, initTimer, getActiveSession, resumeAudio
} from './modules/timer.js';
import { renderLog, exportCSV, importCSV, saveManualSession, clearLog } from './modules/log.js';
import { initSettingsRefs, loadSettings, setupSettingsListeners } from './modules/settings.js';
import { loadFromStorage, saveToStorage } from './modules/state.js';
import { createDragHandler } from './modules/debounced-drag.js';

import { releaseWakeLock } from './modules/wakelock.js';
import { isStandalone, isIOS, isAndroid } from './modules/platform.js';

const $ = id => document.getElementById(id);
const display = $('display');
const statusEl = $('status');
const btnStart = $('btn-start');
const btnStop = $('btn-stop');

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

function setNavigationEnabled(enabled) {
  document.querySelectorAll('.nav-btn').forEach(button => { button.disabled = !enabled; });
}

document.querySelectorAll('.nav-btn').forEach(button => {
  button.addEventListener('click', () => {
    if (isTimerRunning()) return;
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b === button);
      b.setAttribute('aria-selected', String(b === button));
    });
    document.querySelectorAll('.view').forEach(view => { view.classList.toggle('active', view.id === `view-${button.dataset.view}`); });
    if (button.dataset.view === 'log') renderLog();
  });
});

function initDragHandler() {
  createDragHandler($('display-wrap'), {
    pixelsPerUnit: 12, minDelta: 2, minValue: 60, maxValue: 28800,
    smoothing: true, smoothingFactor: 0.3, hapticFeedback: true, visualFeedback: true,
    getValue: getTotalSeconds,
    shouldIgnore: () => isTimerRunning() || isFinishing(),
    onValueChange: info => { setTime(info.value, display); },
    onEnd: () => { saveToStorage(); }
  });
}

for (const [id, direction] of [['display-up', 1], ['display-down', -1]]) {
  $(id)?.addEventListener('click', event => {
    if (!changeTime()) return;
    const delta = (event.shiftKey ? 60 : 1) * direction;
    setTime(getTotalSeconds() + delta, display);
    saveToStorage();
  });
}

async function handleStart() {
  if (isFinishing() || btnStart.disabled) return;
  if (isTimerRunning()) {
    await resumeAudio();
    return;
  }
  btnStart.disabled = true;
  btnStart.classList.add('loading');
  btnStart.textContent = t('status_loading');
  statusEl.textContent = t('status_preparing');
  setNavigationEnabled(false);
  const sound = $('settings-sound')?.value || 'bell';
  try {
    // startSession unlocks Web Audio directly within this trusted gesture.
    await startSession(display, statusEl, btnStart, btnStop, {
      durationSeconds: getTotalSeconds(), sound, intervalMinutes: Number($('interval-select')?.value || 0)
    });
  } catch {
    statusEl.textContent = t('status_error');
    btnStart.disabled = false;
    setNavigationEnabled(true);
  } finally {
    btnStart.classList.remove('loading');
    btnStart.textContent = t('btn_start');
    if (!isTimerRunning() && !isFinishing()) btnStart.disabled = false;
  }
}

btnStart?.addEventListener('click', handleStart);
statusEl?.addEventListener('click', () => {
  if (isTimerRunning() && document.body.classList.contains('audio-needs-recovery')) {
    void resumeAudio();
  }
});
statusEl?.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && document.body.classList.contains('audio-needs-recovery')) {
    event.preventDefault();
    void resumeAudio();
  }
});
$('display-wrap')?.addEventListener('click', () => {
  if (isTimerRunning() && document.body.classList.contains('audio-needs-recovery')) {
    void resumeAudio();
  }
});
btnStop?.addEventListener('click', () => {
  stopSession(display, statusEl, btnStart, btnStop);
  setNavigationEnabled(true);
  void releaseWakeLock();
});

$('btn-export')?.addEventListener('click', exportCSV);
$('btn-import-csv')?.addEventListener('click', () => $('import-csv-file')?.click());
$('import-csv-file')?.addEventListener('change', event => {
  const file = event.target.files[0];
  if (!file) return;
  importCSV(file,
    count => { alert(t('import_success').replace('{count}', count)); renderLog(); },
    error => { alert(`${t('import_error')}: ${error}`); }
  );
  event.target.value = '';
});

$('btn-manual-log')?.addEventListener('click', () => {
  const form = $('manual-entry');
  if (!form) return;
  if (form.style.display === 'flex') { form.style.display = 'none'; return; }
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  $('manual-date').value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  $('manual-time').value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  $('manual-duration').value = '';
  $('manual-note').value = '';
  form.style.display = 'flex';
});
$('manual-cancel-btn')?.addEventListener('click', () => { $('manual-entry').style.display = 'none'; });
$('manual-save-btn')?.addEventListener('click', () => {
  const date = $('manual-date')?.value;
  const time = $('manual-time')?.value || '00:00';
  const duration = Number($('manual-duration')?.value);
  if (!Number.isInteger(duration) || duration < 1 || duration > 480) { alert(t('manual_err_dur')); return; }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) { alert(t('manual_err_date')); return; }
  const parsed = new Date(`${date}T${time}`);
  if (Number.isNaN(parsed.getTime())) { alert(t('manual_err_date')); return; }
  saveManualSession(date, time, duration, $('manual-note')?.value.trim());
  $('manual-entry').style.display = 'none';
  renderLog();
  alert(t('manual_saved'));
});
$('btn-clear-log')?.addEventListener('click', () => {
  if (confirm(t('confirm_clear'))) { clearLog(); renderLog(); }
});

$('btn-test-sound')?.addEventListener('click', async () => {
  const type = $('settings-sound')?.value;
  if (!type || type === 'none') return;
  const button = $('btn-test-sound');
  button.disabled = true;
  try { await playTestSound(type); }
  catch { statusEl.textContent = t('status_audio_unavailable'); }
  finally { button.disabled = false; }
});

const langButton = $('btn-lang');
langButton?.addEventListener('click', () => {
  const languages = ['en', 'pl', 'zh'];
  const next = languages[(languages.indexOf(getCurrentLang()) + 1) % languages.length];
  setLang(next);
  langButton.textContent = { en: 'EN', pl: 'PL', zh: '中' }[next];
  loadSettings(isTimerRunning() || isFinishing() ? null : display);
  if (!isTimerRunning() && !isFinishing()) statusEl.textContent = t('status_ready');
});

const themeButton = $('btn-theme');
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch { /* optional */ }
  themeButton.textContent = theme === 'dark' ? '☀️' : '🌙';
  const color = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
themeButton?.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

document.addEventListener('keydown', event => {
  if (event.repeat || event.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (isTimerRunning()) btnStop?.click();
    else btnStart?.click();
  }
  if (event.code === 'Escape' && isTimerRunning()) btnStop?.click();
});

window.addEventListener('beforeunload', event => {
  if (isTimerRunning() || isFinishing()) {
    event.preventDefault();
    event.returnValue = '';
  }
});

window.addEventListener('pagehide', () => { saveToStorage(); });

function initInstallPrompt() {
  const banner = $('install-banner');
  const btn = $('install-banner-btn');
  const close = $('install-banner-close');
  const iosWarning = $('ios-warning');
  const iosClose = $('ios-warning-close');

  if (iosWarning && iosClose) {
    iosClose.addEventListener('click', () => { iosWarning.hidden = true; });
    if (isIOS && !isStandalone) {
      iosWarning.hidden = false;
    }
  }

  if (!banner || !btn || !close) return;
  if (isStandalone || isIOS) return;

  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', event => {
    if (isAndroid) {
      event.preventDefault();
      deferredPrompt = event;
      banner.hidden = false;
    }
  });

  close.addEventListener('click', () => {
    banner.hidden = true;
    deferredPrompt = null;
  });

  btn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    banner.hidden = true;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch { /* ignored */ }
    deferredPrompt = null;
  });
}

function init() {
  initI18n();
  loadFromStorage();
  initSettingsRefs();
  loadSettings(display);
  setupSettingsListeners(display);

  initDragHandler();
  saveToStorage();
  const savedTheme = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
  setTheme(savedTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  langButton.textContent = { en: 'EN', pl: 'PL', zh: '中' }[getCurrentLang()];
  const restored = initTimer({ displayEl: display, statusEl, btnStart, btnStop });
  setNavigationEnabled(!restored);
  initInstallPrompt();

  // Development/test inspection is read-only; it is not required by the app.
  window.SilentBell = Object.freeze({ getAudioInfo, getActiveSession, isTimerRunning, isFinishing });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
