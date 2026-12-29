// Gentle optional audio (warm purr-like rumble & soft phase tone) and safe haptic cues.
// Audio stays muted until explicitly toggled by the user.

let audioCtx = null;
let purrNodes = null;
let purrActive = false;

function getCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function triggerHaptic(pattern = 18, enabled = true) {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Haptics not supported on this device/browser.
  }
}

export function playSoftPurrBurst(enabled = true) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(26, now);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(1.15, now);
  lfoGain.gain.setValueAtTime(0.032, now);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(125, now);
  filter.Q.setValueAtTime(1.4, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + 1.65);
  lfo.stop(now + 1.65);
}

export function startAmbientPurr() {
  if (purrActive) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const master = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(25.5, now);

  sub.type = 'triangle';
  sub.frequency.setValueAtTime(51, now);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(0.32, now); // slow soothing breath-like swell
  lfoGain.gain.setValueAtTime(0.022, now);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(120, now);
  filter.Q.setValueAtTime(1.2, now);

  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(0.05, now + 0.9);

  lfo.connect(lfoGain);
  lfoGain.connect(master.gain);
  osc.connect(filter);
  sub.connect(filter);
  filter.connect(master);
  master.connect(ctx.destination);

  osc.start(now);
  sub.start(now);
  lfo.start(now);

  purrNodes = { osc, sub, lfo, master };
  purrActive = true;
}

export function stopAmbientPurr() {
  if (!purrActive || !purrNodes || !audioCtx) return;
  const { osc, sub, lfo, master } = purrNodes;
  const now = audioCtx.currentTime;
  try {
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    setTimeout(() => {
      try {
        osc.stop();
        sub.stop();
        lfo.stop();
      } catch {
        // already stopped
      }
    }, 400);
  } catch {
    // ignore cleanup errors
  }
  purrNodes = null;
  purrActive = false;
}

export function playGentleTone(freq = 396, enabled = true) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.032, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.95);
}
