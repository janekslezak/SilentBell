# Silent Bell 2.0 

# This is a legacy web version, it works but kept having issues with manually turning the screen off: project continued as an Android-native app, you may download a beta from /android-native directory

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

[GitHub](https://github.com/janekslezak/SilentBell) · Hosted on Netlify.
