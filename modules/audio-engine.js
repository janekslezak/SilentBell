// Generated audio for Android and desktop. No audio files are required.
// Bell events use AudioContext timestamps, not animation frames or intervals.
// A quiet, continuous media stream keeps the playback session active where
// Chrome/Android permits background audio. This is best effort, not an alarm.

import { supportsWebAudio } from './platform.js';

const AudioContextClass = () => window.AudioContext;

// A genuine (near-zero) silent MP3 loop. Playing a real <audio> source helps
// Chrome/Android keep media focus and the WebAudio context alive when the
// screen is manually turned off. It is inaudible to humans and animals.
const SILENT_MP3 = 'data:audio/mpeg;base64,SUQzBAAAAAAA' +
  'IVRSQ0sAAAAZAAAAA0xlbmd0aAAAAAAAAAAAAAAAAAAAAAAAAAD/+0DEAAAB' +
  'aABgAAAAAA0gAAAAAAxhTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
  'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';

// A low, gently inharmonic bell. The strongest partials stay below 300 Hz;
// the quieter upper partials give it shape without a bright, glassy ring.

const END_STRIKE_INTERVAL = 1.55;     // pre-sound -> first main strike
const END_STRIKE_INTERVAL_LONG = 2.75; // spacing between the remaining main strikes, allowing more resonance

let context = null;
let masterGain = null;
let mediaElement = null;
let mediaDestination = null;
let keepAliveOscillator = null;
let keepAliveGain = null;
let silentAudio = null;
let sessionWanted = false;
let endingUntil = 0;
let wallClockOrigin = 0;
let audioClockOrigin = 0;
let scheduledEvents = new Map();
let voices = new Set();
let volume = 0.8;
let stateListener = null;
let recoveryBound = false;
let playbackWarning = false;
let pendingEndBell = null; // fallback when the end bell could not fire with the screen off

export class AudioUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AudioUnavailableError';
  }
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, Number(value) || 0));
  if (masterGain && context) {
    masterGain.gain.setTargetAtTime(volume, context.currentTime, 0.02);
  }
  return volume;
}

export function getVolume() { return volume; }

function createContext() {
  if (context && context.state !== 'closed') return context;
  const Ctor = AudioContextClass();
  if (!Ctor) throw new AudioUnavailableError('Web Audio is not supported');
  context = new Ctor();
  masterGain = context.createGain();
  masterGain.gain.value = volume;
  masterGain.connect(context.destination);
  context.addEventListener('statechange', notifyState);
  bindRecovery();
  return context;
}

function notifyState() {
  if (!context) return;
  const mediaBlocked = sessionWanted && !!mediaElement && mediaElement.paused;
  playbackWarning = sessionWanted && (context.state !== 'running' || mediaBlocked);
  stateListener?.({ state: context.state, active: sessionWanted, warning: playbackWarning });
}

export function onAudioStateChange(listener) {
  stateListener = listener;
  return () => { if (stateListener === listener) stateListener = null; };
}

function bindRecovery() {
  if (recoveryBound || typeof document === 'undefined') return;
  recoveryBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (pendingEndBell) {
      const sound = pendingEndBell;
      pendingEndBell = null;
      void playPendingEndBell(sound);
    }
    if (sessionWanted) void attemptResume();
  });
  window.addEventListener('pageshow', () => {
    if (pendingEndBell) {
      const sound = pendingEndBell;
      pendingEndBell = null;
      void playPendingEndBell(sound);
    }
    if (sessionWanted) void attemptResume();
  });
}

// Call synchronously from Start or Test Sound. Do not create a second context.
export async function unlockAudio() {
  const ctx = createContext();
  if (ctx.state !== 'running') {
    try { await ctx.resume(); } catch (error) {
      notifyState();
      throw new AudioUnavailableError(`Audio could not start: ${error.message}`);
    }
  }
  if (ctx.state !== 'running') throw new AudioUnavailableError('Audio is suspended');
  notifyState();
  return ctx;
}

async function attemptResume() {
  if (!context || context.state === 'closed') return false;
  try {
    if (context.state !== 'running') await context.resume();
    if (mediaElement?.paused && (sessionWanted || Date.now() < endingUntil)) {
      await mediaElement.play();
    }
    await resumeSilentLoop();
    notifyState();
    return context.state === 'running';
  } catch {
    notifyState();
    return false;
  }
}

function ensureMediaStream() {
  const ctx = createContext();
  if (mediaElement) return;
  // An ongoing low-level oscillator avoids a JS scheduling dependency. Its
  // WebAudio stream is attached to an HTMLMediaElement for Android media focus.
  keepAliveOscillator = ctx.createOscillator();
  keepAliveOscillator.type = 'sine';
  keepAliveOscillator.frequency.value = 55;
  keepAliveGain = ctx.createGain();
  keepAliveGain.gain.value = 0.00001; // effectively inaudible; user volume is separate
  mediaDestination = ctx.createMediaStreamDestination();
  keepAliveOscillator.connect(keepAliveGain);
  keepAliveGain.connect(ctx.destination);
  keepAliveGain.connect(mediaDestination);
  keepAliveOscillator.start();
  mediaElement = new Audio();
  mediaElement.srcObject = mediaDestination.stream;
  mediaElement.loop = true;
  mediaElement.setAttribute('playsinline', '');
  mediaElement.preload = 'auto';
  mediaElement.addEventListener('play', notifyState);
  mediaElement.addEventListener('pause', notifyState);
  mediaElement.addEventListener('stalled', notifyState);
  mediaElement.addEventListener('pause', () => {
    if (!sessionWanted || endingUntil > Date.now()) return;
    void playMedia().catch(() => { playbackWarning = true; notifyState(); });
    void resumeSilentLoop();
  });
}

function startSilentLoop() {
  if (!silentAudio) {
    silentAudio = new Audio(SILENT_MP3);
    silentAudio.loop = true;
    silentAudio.volume = 0.001;
    silentAudio.setAttribute('playsinline', '');
    silentAudio.setAttribute('x-webkit-airplay', 'deny');
  }
  silentAudio.play().catch(() => {});
}

function stopSilentLoop() {
  if (!silentAudio) return;
  silentAudio.pause();
  silentAudio.currentTime = 0;
}

async function resumeSilentLoop() {
  if (!silentAudio) return;
  try { await silentAudio.play(); } catch { /* background playback may be blocked */ }
}

function updateMediaMetadata(title = 'Silent Bell', artist = 'Meditation timer') {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: 'Silent Bell' });
    navigator.mediaSession.playbackState = sessionWanted || Date.now() < endingUntil ? 'playing' : 'none';
  } catch { /* Media Session is optional. */ }
}

async function playMedia() {
  ensureMediaStream();
  updateMediaMetadata();
  try { await mediaElement.play(); }
  catch (error) { throw new AudioUnavailableError(`Background audio could not start: ${error.message}`); }
}

export async function startAudioSession() {
  endingUntil = 0;
  await unlockAudio();
  sessionWanted = true;
  try {
    await playMedia();
    startSilentLoop();
    notifyState();
  } catch (error) {
    await stopAudioSession();
    throw error;
  }
}

export function getAudioInfo() {
  return {
    supported: supportsWebAudio(),
    state: context?.state || 'uninitialized',
    active: sessionWanted,
    mediaPlaying: !!mediaElement && !mediaElement.paused,
    warning: playbackWarning,
    scheduledBells: scheduledEvents.size,
    activeVoices: voices.size,
    volume
  };
}

function disconnectNodes(nodes) {
  for (const node of nodes) {
    try { node.disconnect(); } catch { /* already disconnected */ }
  }
}

function trackVoice(nodes, endAt) {
  const voice = { nodes, timer: null };
  voices.add(voice);
  voice.timer = setTimeout(() => {
    disconnectNodes(nodes);
    voices.delete(voice);
  }, Math.max(100, (endAt - context.currentTime + 0.2) * 1000));
}

function playTempleBell(startTime, velocity, destination) {
  velocity = velocity !== undefined ? velocity : 1.0;
  const ctx = context;
  const t0 = startTime;
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -18; master.knee.value = 20; master.ratio.value = 1.5;
  master.attack.value = 0.02; master.release.value = 0.5;
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass'; lpf.frequency.value = 6000; lpf.Q.value = 0.5;
  const tailFade = ctx.createGain();
  tailFade.gain.setValueAtTime(1.0, t0);
  tailFade.gain.setValueAtTime(1.0, t0 + 10.0);
  tailFade.gain.exponentialRampToValueAtTime(0.0001, t0 + 17.0);
  master.connect(lpf); lpf.connect(tailFade); tailFade.connect(destination);
  const nodes = [master, lpf, tailFade];

  const clankSize = Math.floor(ctx.sampleRate * 0.04);
  const clankBuf = ctx.createBuffer(1, clankSize, ctx.sampleRate);
  const clankData = clankBuf.getChannelData(0);
  for (let i = 0; i < clankSize; i++)
    clankData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clankSize, 3);
  const clankSrc = ctx.createBufferSource();
  clankSrc.buffer = clankBuf;
  const clankBp = ctx.createBiquadFilter();
  clankBp.type = 'bandpass'; clankBp.frequency.value = 4000; clankBp.Q.value = 0.5;
  const clankGain = ctx.createGain();
  clankGain.gain.setValueAtTime(0.0, t0);
  clankGain.gain.linearRampToValueAtTime(0.30 * velocity, t0 + 0.004);
  clankGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
  clankSrc.connect(clankBp); clankBp.connect(clankGain); clankGain.connect(master);
  clankSrc.start(t0); clankSrc.stop(t0 + 0.08);
  nodes.push(clankSrc, clankBp, clankGain);

  function addPartial(freq, gainPeak, attackTime, decayTime) {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0, t0);
    env.gain.linearRampToValueAtTime(gainPeak * velocity, t0 + attackTime);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decayTime);
    osc.connect(env); env.connect(master);
    osc.start(t0); osc.stop(t0 + decayTime + 2.0);
    nodes.push(osc, env);
  }
  addPartial(110,  0.32, 0.015, 16.0);
  addPartial(304,  0.22, 0.010, 11.0);
  addPartial(594,  0.14, 0.008,  8.0);
  addPartial(982,  0.08, 0.005,  5.5);
  addPartial(1627, 0.04, 0.004,  3.5);

  const shimmerLfo = ctx.createOscillator();
  shimmerLfo.type = 'sine'; shimmerLfo.frequency.value = 4.5;
  const shimmerDepth = ctx.createGain(); shimmerDepth.gain.value = 0.02;
  const shimmerFund = ctx.createOscillator();
  shimmerFund.type = 'sine'; shimmerFund.frequency.value = 110;
  const shimmerEnv = ctx.createGain();
  shimmerEnv.gain.setValueAtTime(0.0, t0);
  shimmerEnv.gain.linearRampToValueAtTime(0.06 * velocity, t0 + 0.08);
  shimmerEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 14.0);
  shimmerLfo.connect(shimmerDepth); shimmerDepth.connect(shimmerEnv.gain);
  shimmerFund.connect(shimmerEnv); shimmerEnv.connect(master);
  shimmerLfo.start(t0); shimmerFund.start(t0);
  shimmerLfo.stop(t0 + 16.0); shimmerFund.stop(t0 + 16.0);
  nodes.push(shimmerLfo, shimmerDepth, shimmerFund, shimmerEnv);

  trackVoice(nodes, t0 + 19);
}

function playSingingBowlEdge(startTime, velocity, destination) {
  // Soft rubbing lead-in (pre-sound), not the main full bowl tone.
  velocity = velocity !== undefined ? velocity : 1.0;
  const ctx = context;
  const t0 = startTime;
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -18; master.knee.value = 20; master.ratio.value = 1.5;
  master.attack.value = 0.05; master.release.value = 0.6;
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass'; lpf.frequency.value = 5000; lpf.Q.value = 0.5;
  master.connect(lpf); lpf.connect(destination);
  const nodes = [master, lpf];

  const noiseSize = Math.floor(ctx.sampleRate * 0.8);
  const noiseBuf = ctx.createBuffer(1, noiseSize, ctx.sampleRate);
  const noiseData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseSize; i++) {
    const hann = 0.5 * (1 - Math.cos(2 * Math.PI * i / (noiseSize - 1)));
    noiseData[i] = (Math.random() * 2 - 1) * hann;
  }
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuf;
  const bp1 = ctx.createBiquadFilter();
  bp1.type = 'bandpass'; bp1.frequency.value = 220; bp1.Q.value = 8.0;
  const bp2 = ctx.createBiquadFilter();
  bp2.type = 'bandpass'; bp2.frequency.value = 220; bp2.Q.value = 8.0;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0, t0);
  noiseGain.gain.linearRampToValueAtTime(0.15 * velocity, t0 + 0.5);
  noiseGain.gain.linearRampToValueAtTime(0.12 * velocity, t0 + 0.7);
  noiseGain.gain.linearRampToValueAtTime(0.0, t0 + 0.85);
  noiseSrc.connect(bp1); bp1.connect(bp2); bp2.connect(noiseGain); noiseGain.connect(master);
  noiseSrc.start(t0); noiseSrc.stop(t0 + 0.9);
  nodes.push(noiseSrc, bp1, bp2, noiseGain);

  function addEdgePartial(freq, gainPeak, decayTime) {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0, t0);
    env.gain.linearRampToValueAtTime(gainPeak * velocity, t0 + 0.35);
    env.gain.setValueAtTime(gainPeak * velocity, t0 + 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decayTime);
    osc.connect(env); env.connect(master);
    osc.start(t0); osc.stop(t0 + decayTime + 1.5);
    nodes.push(osc, env);
  }
  addEdgePartial(110, 0.07, 5.5);
  addEdgePartial(304, 0.04, 3.5);
  addEdgePartial(594, 0.02, 2.0);

  trackVoice(nodes, t0 + 7.5);
}

function playSingingBowlEdgeHigh(startTime, velocity, destination) {
  velocity = velocity !== undefined ? velocity : 1.0;
  const ctx = context;
  const t0 = startTime;
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -18; master.knee.value = 20; master.ratio.value = 1.5;
  master.attack.value = 0.05; master.release.value = 0.6;
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass'; lpf.frequency.value = 6000; lpf.Q.value = 0.5;
  master.connect(lpf); lpf.connect(destination);
  const nodes = [master, lpf];

  const noiseSize = Math.floor(ctx.sampleRate * 0.8);
  const noiseBuf = ctx.createBuffer(1, noiseSize, ctx.sampleRate);
  const noiseData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseSize; i++) {
    const hann = 0.5 * (1 - Math.cos(2 * Math.PI * i / (noiseSize - 1)));
    noiseData[i] = (Math.random() * 2 - 1) * hann;
  }
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuf;
  const bp1 = ctx.createBiquadFilter();
  bp1.type = 'bandpass'; bp1.frequency.value = 330; bp1.Q.value = 8.0;
  const bp2 = ctx.createBiquadFilter();
  bp2.type = 'bandpass'; bp2.frequency.value = 330; bp2.Q.value = 8.0;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0, t0);
  noiseGain.gain.linearRampToValueAtTime(0.15 * velocity, t0 + 0.45);
  noiseGain.gain.linearRampToValueAtTime(0.12 * velocity, t0 + 0.65);
  noiseGain.gain.linearRampToValueAtTime(0.0, t0 + 0.80);
  noiseSrc.connect(bp1); bp1.connect(bp2); bp2.connect(noiseGain); noiseGain.connect(master);
  noiseSrc.start(t0); noiseSrc.stop(t0 + 0.85);
  nodes.push(noiseSrc, bp1, bp2, noiseGain);

  function addEdgePartial(freq, gainPeak, decayTime) {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0, t0);
    env.gain.linearRampToValueAtTime(gainPeak * velocity, t0 + 0.30);
    env.gain.setValueAtTime(gainPeak * velocity, t0 + 0.50);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decayTime);
    osc.connect(env); env.connect(master);
    osc.start(t0); osc.stop(t0 + decayTime + 1.5);
    nodes.push(osc, env);
  }
  addEdgePartial(165, 0.07, 4.5);
  addEdgePartial(456, 0.04, 2.8);
  addEdgePartial(891, 0.02, 1.6);

  trackVoice(nodes, t0 + 6.5);
}

function playSingingBowl(startTime, velocity, destination) {
  // Full, resonant singing-bowl tone -- higher and softer than the temple bell.
  velocity = velocity !== undefined ? velocity : 1.0;
  const ctx = context;
  const t0 = startTime;
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -18; master.knee.value = 20; master.ratio.value = 1.5;
  master.attack.value = 0.05; master.release.value = 0.6;
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass'; lpf.frequency.value = 5500; lpf.Q.value = 0.5;
  const tailFade = ctx.createGain();
  tailFade.gain.setValueAtTime(1.0, t0);
  tailFade.gain.setValueAtTime(1.0, t0 + 10.0);
  tailFade.gain.exponentialRampToValueAtTime(0.0001, t0 + 18.0);
  master.connect(lpf); lpf.connect(tailFade); tailFade.connect(destination);
  const nodes = [master, lpf, tailFade];

  // Soft, rounded attack with less "clang" than a struck bell.
  const strikeSize = Math.floor(ctx.sampleRate * 0.06);
  const strikeBuf = ctx.createBuffer(1, strikeSize, ctx.sampleRate);
  const strikeData = strikeBuf.getChannelData(0);
  for (let i = 0; i < strikeSize; i++) {
    const windowing = Math.pow(1 - i / strikeSize, 3.0);
    strikeData[i] = (Math.random() * 2 - 1) * windowing;
  }
  const strikeSrc = ctx.createBufferSource();
  strikeSrc.buffer = strikeBuf;
  const strikeBp = ctx.createBiquadFilter();
  strikeBp.type = 'bandpass'; strikeBp.frequency.value = 520; strikeBp.Q.value = 2.0;
  const strikeGain = ctx.createGain();
  strikeGain.gain.setValueAtTime(0.0, t0);
  strikeGain.gain.linearRampToValueAtTime(0.12 * velocity, t0 + 0.010);
  strikeGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
  strikeSrc.connect(strikeBp); strikeBp.connect(strikeGain); strikeGain.connect(master);
  strikeSrc.start(t0); strikeSrc.stop(t0 + 0.20);
  nodes.push(strikeSrc, strikeBp, strikeGain);

  function addPartial(freq, gainPeak, attackTime, decayTime) {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0, t0);
    env.gain.linearRampToValueAtTime(gainPeak * velocity, t0 + attackTime);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decayTime);
    osc.connect(env); env.connect(master);
    osc.start(t0); osc.stop(t0 + decayTime + 2.0);
    nodes.push(osc, env);
  }
  // Higher, more singing-bowl-like partials (fundamental ~185 Hz, ~1.7x temple bell).
  addPartial(185,  0.34, 0.020, 15.0);
  addPartial(512,  0.22, 0.012, 10.0);
  addPartial(998,  0.14, 0.010,  7.5);
  addPartial(1650, 0.08, 0.006,  5.0);
  addPartial(2730, 0.04, 0.004,  3.0);

  const shimmerLfo = ctx.createOscillator();
  shimmerLfo.type = 'sine'; shimmerLfo.frequency.value = 4.2;
  const shimmerDepth = ctx.createGain(); shimmerDepth.gain.value = 0.025;
  const shimmerFund = ctx.createOscillator();
  shimmerFund.type = 'sine'; shimmerFund.frequency.value = 185;
  const shimmerEnv = ctx.createGain();
  shimmerEnv.gain.setValueAtTime(0.0, t0);
  shimmerEnv.gain.linearRampToValueAtTime(0.07 * velocity, t0 + 0.12);
  shimmerEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 14.0);
  shimmerLfo.connect(shimmerDepth); shimmerDepth.connect(shimmerEnv.gain);
  shimmerFund.connect(shimmerEnv); shimmerEnv.connect(master);
  shimmerLfo.start(t0); shimmerFund.start(t0);
  shimmerLfo.stop(t0 + 16.0); shimmerFund.stop(t0 + 16.0);
  nodes.push(shimmerLfo, shimmerDepth, shimmerFund, shimmerEnv);

  trackVoice(nodes, t0 + 20);
}

function playSingingBowlHigh(startTime, velocity, destination) {
  velocity = velocity !== undefined ? velocity : 1.0;
  const ctx = context;
  const t0 = startTime;
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -18; master.knee.value = 20; master.ratio.value = 1.5;
  master.attack.value = 0.05; master.release.value = 0.6;
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass'; lpf.frequency.value = 8000; lpf.Q.value = 0.5;
  const tailFade = ctx.createGain();
  tailFade.gain.setValueAtTime(1.0, t0);
  tailFade.gain.setValueAtTime(1.0, t0 + 8.0);
  tailFade.gain.exponentialRampToValueAtTime(0.0001, t0 + 14.0);
  master.connect(lpf); lpf.connect(tailFade); tailFade.connect(destination);
  const nodes = [master, lpf, tailFade];

  const strikeSize = Math.floor(ctx.sampleRate * 0.055);
  const strikeBuf = ctx.createBuffer(1, strikeSize, ctx.sampleRate);
  const strikeData = strikeBuf.getChannelData(0);
  for (let i = 0; i < strikeSize; i++) {
    const windowing = Math.pow(1 - i / strikeSize, 3.0);
    strikeData[i] = (Math.random() * 2 - 1) * windowing;
  }
  const strikeSrc = ctx.createBufferSource();
  strikeSrc.buffer = strikeBuf;
  const strikeBp = ctx.createBiquadFilter();
  strikeBp.type = 'bandpass'; strikeBp.frequency.value = 780; strikeBp.Q.value = 2.0;
  const strikeGain = ctx.createGain();
  strikeGain.gain.setValueAtTime(0.0, t0);
  strikeGain.gain.linearRampToValueAtTime(0.12 * velocity, t0 + 0.008);
  strikeGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
  strikeSrc.connect(strikeBp); strikeBp.connect(strikeGain); strikeGain.connect(master);
  strikeSrc.start(t0); strikeSrc.stop(t0 + 0.17);
  nodes.push(strikeSrc, strikeBp, strikeGain);

  function addPartial(freq, gainPeak, attackTime, decayTime) {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0, t0);
    env.gain.linearRampToValueAtTime(gainPeak * velocity, t0 + attackTime);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decayTime);
    osc.connect(env); env.connect(master);
    osc.start(t0); osc.stop(t0 + decayTime + 2.0);
    nodes.push(osc, env);
  }
  addPartial(278,  0.34, 0.015, 11.0);
  addPartial(768,  0.22, 0.010,  7.5);
  addPartial(1497, 0.14, 0.007,  5.5);
  addPartial(2475, 0.08, 0.005,  3.5);
  addPartial(4095, 0.04, 0.003,  2.0);

  const shimmerLfo = ctx.createOscillator();
  shimmerLfo.type = 'sine'; shimmerLfo.frequency.value = 5.2;
  const shimmerDepth = ctx.createGain(); shimmerDepth.gain.value = 0.025;
  const shimmerFund = ctx.createOscillator();
  shimmerFund.type = 'sine'; shimmerFund.frequency.value = 278;
  const shimmerEnv = ctx.createGain();
  shimmerEnv.gain.setValueAtTime(0.0, t0);
  shimmerEnv.gain.linearRampToValueAtTime(0.07 * velocity, t0 + 0.10);
  shimmerEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 11.0);
  shimmerLfo.connect(shimmerDepth); shimmerDepth.connect(shimmerEnv.gain);
  shimmerFund.connect(shimmerEnv); shimmerEnv.connect(master);
  shimmerLfo.start(t0); shimmerFund.start(t0);
  shimmerLfo.stop(t0 + 13.0); shimmerFund.stop(t0 + 13.0);
  nodes.push(shimmerLfo, shimmerDepth, shimmerFund, shimmerEnv);

  trackVoice(nodes, t0 + 16);
}

function synthesizeBell(when, kind, type, destination = masterGain, velocityScale = 1.0) {
  const baseVelocity = kind === 'interval' ? 0.56 : kind === 'end' ? 0.80 : 0.72;
  const velocity = baseVelocity * velocityScale;
  if (type === 'bowl') playSingingBowl(when, velocity, destination);
  else if (type === 'bowl-high') playSingingBowlHigh(when, velocity, destination);
  else if (type === 'bell-high') playTempleBellHigh(when, velocity, destination);
  else playTempleBell(when, velocity, destination);
}

function synthesizeEndingStrikes(when, type, destination = masterGain) {
  // Archival pattern: a soft singing-bowl edge lead-in, then three full main
  // strikes. Pre-sound -> first strike stays tight; the remaining strikes are
  // spaced farther apart so each has room to resonate and decay.
  const t1 = when + END_STRIKE_INTERVAL;
  const t2 = t1 + END_STRIKE_INTERVAL_LONG;
  const t3 = t2 + END_STRIKE_INTERVAL_LONG;
  if (type === 'bell-high') {
    playSingingBowlEdgeHigh(when, 0.55, destination);
    playTempleBellHigh(t1, 0.45, destination);
    playTempleBellHigh(t2, 0.55, destination);
    playTempleBellHigh(t3, 0.62, destination);
  } else if (type === 'bowl') {
    playSingingBowlEdge(when, 0.55, destination);
    playSingingBowl(t1, 0.42, destination);
    playSingingBowl(t2, 0.52, destination);
    playSingingBowl(t3, 0.60, destination);
  } else {
    playSingingBowlEdge(when, 0.55, destination);
    playTempleBell(t1, 0.45, destination);
    playTempleBell(t2, 0.55, destination);
    playTempleBell(t3, 0.62, destination);
  }
}

function scheduleEvent(event) {
  if (!context || scheduledEvents.has(event.id)) return;
  const delay = Math.max(0, (event.at - Date.now()) / 1000);
  const when = audioClockOrigin + (event.at - wallClockOrigin) / 1000;
  const start = Math.max(context.currentTime + 0.01, when);
  if (event.kind === 'end') {
    synthesizeEndingStrikes(start, event.sound);
  } else {
    synthesizeBell(start, event.kind, event.sound);
  }
  const record = { event, start };
  scheduledEvents.set(event.id, record);
  // This timeout only frees JS objects; the sound itself is already scheduled.
  setTimeout(() => scheduledEvents.delete(event.id), (delay + 16) * 1000);
}

export function scheduleBells(events, { includeLateEnd = false } = {}) {
  if (!context || context.state === 'closed') return;
  const now = Date.now();
  wallClockOrigin = now;
  audioClockOrigin = context.currentTime;
  for (const event of events) {
    const isRecentStart = event.kind === 'start' && event.at >= now - 2000;
    if (event.at < now && !isRecentStart && !(includeLateEnd && event.kind === 'end' && event.at >= now - 10000)) continue;
    scheduleEvent({ ...event, sound: event.sound || 'bell' });
  }
}

export function cancelScheduledBells() {
  // Stop and disconnect all future/current nodes without suspending the
  // AudioContext timeline; later sessions can schedule from the same context.
  scheduledEvents.clear();
  for (const voice of voices) {
    clearTimeout(voice.timer);
    for (const node of voice.nodes) {
      if (typeof node.stop === 'function') {
        try { node.stop(); } catch { /* already stopped */ }
      }
    }
    disconnectNodes(voice.nodes);
  }
  voices.clear();
}

export async function playTestSound(type = 'bell') {
  await unlockAudio();
  if (type === 'none') return;
  synthesizeBell(context.currentTime + 0.03, 'start', type);
}

export async function finishAudioSession() {
  // Do not call stopAudioSession(): the end bell must finish its full natural decay.
  sessionWanted = false;
  endingUntil = Date.now() + 30000; // allow the lead-in + three closing strikes to decay
  updateMediaMetadata('Meditation complete');
  notifyState();
}

export function setPendingEndBell(sound) {
  pendingEndBell = ['bell', 'bowl', 'none'].includes(sound) ? sound : 'bell';
}

async function playPendingEndBell(sound) {
  try {
    await unlockAudio();
    await resumeSilentLoop();
    if (sound !== 'none') synthesizeEndingStrikes(context.currentTime + 0.05, sound);
  } catch {
    // If the user has not yet interacted with the page, leave the flag set for a later attempt.
    pendingEndBell = pendingEndBell || sound;
  }
}

export async function stopAudioSession() {
  sessionWanted = false;
  endingUntil = 0;
  stopSilentLoop();
  cancelScheduledBells();
  if (mediaElement) {
    try { mediaElement.pause(); } catch { /* optional element */ }
  }
  if (keepAliveOscillator) {
    try { keepAliveOscillator.stop(); } catch { /* already stopped */ }
    disconnectNodes([keepAliveOscillator, keepAliveGain]);
    keepAliveOscillator = null;
    keepAliveGain = null;
    mediaDestination = null;
  }
  if (mediaElement) {
    mediaElement.srcObject = null;
    mediaElement = null;
  }
  updateMediaMetadata();
  if ('mediaSession' in navigator) {
    try { navigator.mediaSession.metadata = null; } catch { /* optional */ }
  }
  notifyState();
}
