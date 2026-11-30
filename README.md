# Silent Bell 2.1.0 - PWA Android Timer

**A private meditation timer with generated audio. No accounts, tracking, ads, or downloaded sound files.**

- **Timestamp-based timing** — elapsed time does not depend on animation frames or refresh intervals.
- **Generated bells** — temple bell and high bell are synthesized with Web Audio.
- **Offline PWA** — all required resources are cached after the first successful load.
- **Private session log** — notes, charts, manual sessions, CSV import/export, and per-entry deletion.
- **Persistent volume** — the selected level applies to test sounds and session bells.
- **English, Polish, and Chinese** — light and dark themes, keyboard shortcuts, and reduced-motion support.

## Use

1. Choose the duration and press **Start**. Drag the left side of the timer for minutes and the right side for seconds. Arrow buttons adjust by one second; hold Shift for one minute.
2. Optionally add a note after a session. The session is saved immediately, before the note is edited.
3. Open **Log** to export/import CSV, add a manual session, or delete entries.

Settings include default duration, preparation countdown, interval bells, volume, notes, and screen dimming.

**Keyboard:** Space starts/stops; Escape stops. Shortcuts do not fire while editing a form.

### Android / Chrome installation

1. Open the site in Chrome on Android.
2. Open the browser menu and choose **Install app** or **Add to Home screen**.
3. Allow media playback and, where offered, disable battery restriction for the installed app/browser.
4. Test a short session with the screen off before using a long session.

### Screen-off limitation

The timer now schedules bell sounds on the Web Audio timeline and uses a quiet media stream to request ongoing playback. A native Screen Wake Lock is used when available while the app is visible. **This is best effort, not an exact Android alarm.** Chrome, Android power management, or the operating system may suspend or kill a PWA, particularly with a locked screen. No browser PWA can guarantee an alarm under those conditions.

The app persists an active session so reopening or reloading can reconcile elapsed time, complete an overdue session once, and avoid duplicate logs. This recovery cannot itself make a missed sound play while the page is killed. **Sound: None** does not enable the background audio workaround.

## Run locally

Serve over HTTP; ES modules and service workers do not work reliably from `file://`.

```sh
python3 -m http.server 8000
# Open http://localhost:8000
```

For production use HTTPS (localhost is also allowed for development). Deploy the entire directory as static files. No build or external services are required.

## Tests

```sh
npm test
npm install
npx playwright install chromium
# Browser tests start an isolated server on port 8765 if needed:
npm run test:browser
# Optional: choose a preinstalled Chromium binary
CHROMIUM_PATH=/path/to/chromium npm run test:browser
```

Browser tests use a mobile Chromium viewport and cover a real one-minute session, generated audio, reload recovery, offline startup, note/log persistence, CSV round-trips, and unavailable-audio handling. These tests do not replace a real Android screen-off test.

## Structure

- `app.js` — UI integration and keyboard handling
- `modules/timing.js` — pure timestamp/session calculations
- `modules/timer.js` — session lifecycle and persistence
- `modules/audio-engine.js` — synthesized sounds and pre-scheduled audio
- `modules/wakelock.js` — screen wake behavior
- `modules/log.js`, `csv.js`, `state.js` — local data and validation
- `sw.js` — atomic offline caching with network-first updates

## Privacy and license

Session logs and settings are stored only in browser local storage. Export your log before clearing browser data. MIT License; see `LICENSE`.

[GitHub](https://github.com/janekslezak/SilentBell) · [Hosted on Netlify](https://silentbell.netlify.app/)
