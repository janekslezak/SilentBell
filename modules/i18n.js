// ─── i18n Module ─────────────────────────────────────────────────
// Internationalization support for multiple languages.

const translations = {
  en: {
    nav_timer: 'Timer',
    nav_log: 'Log',
    nav_settings: 'Settings',
    btn_start: 'Start',
    btn_stop: 'Stop',
    btn_save: 'Save',
    btn_clear: 'Clear Log',
    btn_export: 'Export CSV',
    btn_import: 'Import CSV',
    btn_manual: 'Log Manual Session',
    btn_test: 'Test Sound',
    status_ready: 'Ready',
    status_loading: 'Loading...',
    status_preparing: 'Preparing audio...',
    status_meditating: 'Meditating...',
    status_complete: 'Meditation complete. Thank you 🙏',
    status_stopped: 'Stopped early',
    status_prepare: 'Prepare... {secs}s',
    status_error: 'Error - tap to retry',
    settings_duration: 'Default duration (min)',
    settings_sound: 'Sound',
    settings_interval: 'Interval bell (min)',
    settings_prepare: 'Prepare countdown (sec)',
    settings_notes: 'Session notes',
    notes_on: 'Enabled',
    notes_off: 'Disabled',
    sound_bell: 'Temple Bell',
    sound_bowl: 'Singing Bowl',
    sound_none: 'None',
    interval_none: 'None',
    log_sessions: 'Sessions',
    log_total: 'Total',
    log_completed: 'Completed',
    log_planned: 'planned',
    log_stopped: '(stopped)',
    log_manual: 'manual',
    log_days: 'days',
    log_avg_daily: 'Avg daily',
    log_avg_daily_all: 'Avg daily (all days)',
    log_include_empty: 'Include days with no meditation',
    chart_last7: 'Last 7 days',
    chart_avg_weekday: 'Avg / weekday',
    note_placeholder: 'Notes (optional)',
    note_save: 'Save',
    manual_title: 'Log Manual Session',
    manual_saved: 'Session saved',
    manual_err_dur: 'Please enter a valid duration',
    confirm_clear: 'Clear all session history? This cannot be undone.',
    confirm_delete: 'Delete this session? This cannot be undone.',
    export_success: 'Exported {count} sessions to CSV',
    export_error: 'Nothing to export',
    import_success: 'Imported {count} sessions from CSV',
    import_error: 'Could not import CSV',
    settings_volume: 'Volume',
    btn_resume_audio: 'Restore audio',
    manual_cancel: 'Cancel',
    manual_err_date: 'Please enter a valid date and time',
    status_audio_warning: 'Audio paused — keep the app open to restore sound',
    status_audio_tap: 'Tap here to restore audio',
    status_audio_unavailable: 'Audio is unavailable. Check browser audio permission',
    settings_background_hint: 'Best with the installed app and background audio allowed. Screen can stay off during meditation. Lock-screen reliability depends on Android and Chrome; test before relying on a bell.'
  },
  pl: {
    nav_timer: 'Timer',
    nav_log: 'Dziennik',
    nav_settings: 'Ustawienia',
    btn_start: 'Start',
    btn_stop: 'Stop',
    btn_save: 'Zapisz',
    btn_clear: 'Wyczyść dziennik',
    btn_export: 'Eksport CSV',
    btn_import: 'Import CSV',
    btn_manual: 'Dodaj ręcznie',
    btn_test: 'Testuj dźwięk',
    status_ready: 'Gotowy',
    status_loading: 'Ładowanie...',
    status_preparing: 'Przygotowywanie dźwięku...',
    status_meditating: 'Medytacja...',
    status_complete: 'Medytacja zakończona. Dziękuję 🙏',
    status_stopped: 'Przerwano',
    status_prepare: 'Przygotuj się... {secs}s',
    status_error: 'Błąd - dotknij, aby spróbować',
    settings_duration: 'Domyślny czas (min)',
    settings_sound: 'Dźwięk',
    settings_interval: 'Dzwonek co (min)',
    settings_prepare: 'Odliczanie (sek)',
    settings_notes: 'Notatki',
    notes_on: 'Włączone',
    notes_off: 'Wyłączone',
    sound_bell: 'Dzwon świątynny',
    sound_bowl: 'Misa tybetańska',
    sound_none: 'Brak',
    interval_none: 'Brak',
    log_sessions: 'Sesje',
    log_total: 'Razem',
    log_completed: 'Ukończone',
    log_planned: 'planowane',
    log_stopped: '(przerwane)',
    log_manual: 'ręcznie',
    log_days: 'dni',
    log_avg_daily: 'Śr. dzienna',
    log_avg_daily_all: 'Śr. dzienna (wszystkie dni)',
    log_include_empty: 'Uwzględnij dni bez medytacji',
    chart_last7: 'Ostatnie 7 dni',
    chart_avg_weekday: 'Śr. / dzień tyg.',
    note_placeholder: 'Notatki (opcjonalnie)',
    note_save: 'Zapisz',
    manual_title: 'Dodaj sesję ręcznie',
    manual_saved: 'Sesja zapisana',
    manual_err_dur: 'Podaj prawidłowy czas',
    confirm_clear: 'Wyczyścić całą historię? Tej operacji nie można cofnąć.',
    confirm_delete: 'Usunąć tę sesję? Tej operacji nie można cofnąć.',
    export_success: 'Wyeksportowano {count} sesji do CSV',
    export_error: 'Nic do wyeksportowania',
    import_success: 'Zaimportowano {count} sesji z CSV',
    import_error: 'Nie udało się zaimportować CSV',
    settings_volume: 'Głośność',
    btn_resume_audio: 'Przywróć dźwięk',
    manual_cancel: 'Anuluj',
    manual_err_date: 'Podaj prawidłową datę i godzinę',
    status_audio_warning: 'Dźwięk wstrzymany — otwórz aplikację, aby go przywrócić',
    status_audio_tap: 'Dotknij tutaj, aby przywrócić dźwięk',
    status_audio_unavailable: 'Dźwięk niedostępny. Sprawdź uprawnienia przeglądarki',
    settings_background_hint: 'Najlepiej używać zainstalowanej aplikacji z dozwolonym dźwiękiem w tle. Ekran może pozostać wyłączony podczas medytacji. Niezawodność po zablokowaniu zależy od Androida i Chrome; przetestuj przed medytacją.'
  },
  zh: {
    nav_timer: '定時器',
    nav_log: '紀錄',
    nav_settings: '設定',
    btn_start: '開始',
    btn_stop: '停止',
    btn_save: '儲存',
    btn_clear: '清除紀錄',
    btn_export: '匯出 CSV',
    btn_import: '匯入 CSV',
    btn_manual: '手動記錄',
    btn_test: '測試聲音',
    status_ready: '準備就緒',
    status_loading: '載入中...',
    status_preparing: '準備音訊...',
    status_meditating: '入定中...',
    status_complete: '禪修完成，感謝您 🙏',
    status_stopped: '提早停止',
    status_prepare: '準備... {secs}秒',
    status_error: '錯誤，輕觸重試',
    settings_duration: '預設時間（分）',
    settings_sound: '聲音',
    settings_interval: '間隔鐘聲（分）',
    settings_prepare: '倒數準備（秒）',
    settings_notes: '會議備註',
    notes_on: '啟用',
    notes_off: '停用',
    sound_bell: '廟鐘',
    sound_bowl: '鉤鉤',
    sound_none: '無',
    interval_none: '無',
    log_sessions: '次數',
    log_total: '總時長',
    log_completed: '完成',
    log_planned: '計畫',
    log_stopped: '（已停止）',
    log_manual: '手動',
    log_days: '天',
    log_avg_daily: '每日平均',
    log_avg_daily_all: '每日平均（含空白日）',
    log_include_empty: '包含未禪修的日子',
    chart_last7: '過去 7 天',
    chart_avg_weekday: '平均 / 週間',
    note_placeholder: '備註（選填）',
    note_save: '儲存',
    manual_title: '手動記錄座次',
    manual_saved: '已儲存座次',
    manual_err_dur: '請輸入有效的時長',
    confirm_clear: '確定清除所有座次紀錄？此操作無法復原。',
    confirm_delete: '確定刪除此座次？此操作無法復原。',
    export_success: '已匯出 {count} 筆座次至 CSV',
    export_error: '沒有可匯出的資料',
    import_success: '已從 CSV 匯入 {count} 筆座次',
    import_error: '無法匯入 CSV',
    settings_volume: '音量',
    btn_resume_audio: '恢復音訊',
    manual_cancel: '取消',
    manual_err_date: '請輸入有效的日期與時間',
    status_audio_warning: '音訊已暫停，請保持應用程式開啟以恢復',
    status_audio_tap: '輕觸此處以恢復音訊',
    status_audio_unavailable: '音訊無法使用，請檢查瀏覽器音訊權限',
    settings_background_hint: '建議安裝應用程式並允許背景音訊。禪修時螢幕可保持關閉。螢幕鎖定後的穩定性取決於 Android 和 Chrome，請先測試。'
  }
};

let currentLang = (() => { try { return localStorage.getItem('lang') || 'en'; } catch { return 'en'; } })();
if (!translations[currentLang]) currentLang = 'en';

export function t(key) {
  return translations[currentLang]?.[key] || translations.en[key] || key;
}
export function getCurrentLang() { return currentLang; }
export function setLang(lang) {
  if (translations[lang]) {
    currentLang = lang;
    try { localStorage.setItem('lang', lang); } catch { /* storage is optional */ }
    updatePageText();
    document.documentElement.lang = lang;
  }
}

function updatePageText() {
  document.documentElement.lang = currentLang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (key) el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
}

export function initI18n() {
  if (!translations[currentLang]) { currentLang = 'en'; try { localStorage.setItem('lang', 'en'); } catch { /* optional */ } }
  updatePageText();
}

export { translations };
