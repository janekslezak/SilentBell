# Audit — 29 November 2026

## Main defects corrected

- **Timer depended on `requestAnimationFrame`/`setInterval`:** Android may throttle both. Session timing now derives from wall-clock timestamps; callbacks only refresh the UI.
- **Bells depended on JavaScript timeouts:** all bells are scheduled ahead on the `AudioContext` timeline. A generated quiet media stream is used as a best-effort Android background-audio aid, with a standard wake lock when available.
- **Lost/repeated sessions after interruption:** a validated active-session snapshot is stored separately. Late recovery completes once, skips missed interval bells, and offers the end bell once. Manual early-stop entries retain a unique `completionId`.
- **Audio failure blocked the UI:** audio and timer failures are separated; the timer still runs, Stop remains available, and a Restore audio action is exposed when necessary.
- **Volume did not reliably persist:** one normalized volume value is shared by settings, test sounds, and session sounds.
- **Duration/arrow inconsistencies:** arrow controls adjust one second (Shift: one minute), drag preserves exact selected seconds, and Settings preserves seconds when changing minutes.
- **Log/CSV robustness:** safer CSV parsing, duplicate protection, entry deletion, value validation, notes saved without gating the session, and no user-provided HTML rendering.
- **Legacy platform-specific implementation removed:** NoSleep, Apple-specific installation/help and metadata, platform detection, external sound files, and the `audio` directory were removed.
- **Offline and project hygiene:** complete same-origin pre-cache with atomic installation, no runtime sound downloads, Android-oriented documentation, local tests, and a lockfile.

## Remaining boundary

A web-only PWA cannot register an Android exact alarm or native foreground service. Android/Chrome may suspend or kill the page and prevent a scheduled bell. Audio pre-scheduling and media playback improve resilience but **do not guarantee lock-screen/background alarms**. Reopening the app can reconcile the elapsed session but cannot retroactively play a bell that was missed while the page was dead.

Test on the intended Android device and Chrome version with screen lock, battery saver, Bluetooth/speaker output, and a real-length session. If guaranteed delivery is essential, the next stage must be a native Android wrapper using a foreground media service and/or alarm scheduling, subject to Play Store policy and user permissions.

## Verification

- `npm test`: 7 timing/session-validation/CSV tests passed.
- `npm run test:browser`: 4 Chromium tests passed, including a real one-minute session, generated audio, note/CSV persistence, late recovery without duplicates, offline reload, audio denial, and silent mode.
- JavaScript syntax checks passed; `npm audit` found 0 vulnerabilities.
- No physical Android device was available in this environment; actual lock-screen audio remains to be device-tested.

For local browser tests use `npx playwright install chromium` first, or set `CHROMIUM_PATH` to an installed binary. The test runner starts an isolated server on `127.0.0.1:8765` when needed.
