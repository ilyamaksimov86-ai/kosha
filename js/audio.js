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
  if (purrActive) return true;
  const ctx = getCtx();
  if (!ctx) return false;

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
  return true;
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

// Fixed, offline Russian prompts. Offsets and durations in the app's voice track.
// A newer cue always replaces the previous one, even during the first decode.
export const GUIDE_CUES = {
  welcome: [0.000, 3.750],
  inhale: [4.000, 1.840],
  more: [6.090, 1.090],
  exhale: [7.430, 2.290],
  pause: [9.970, 1.840],
  stone: [12.060, 9.820],
  five: [22.130, 3.220],
  four: [25.600, 2.350],
  three: [28.200, 3.260],
  two: [31.710, 3.140],
  one: [35.100, 2.580],
  rest: [37.930, 3.770],
  bedtime: [41.950, 24.370],
};

let track = null;
let activeCue = null;

export function stopGuide() {
  const cue = activeCue;
  if (!cue) return;
  activeCue = null;
  if (cue.source) {
    cue.source.onended = () => cue.gain.disconnect();
    const now = cue.source.context.currentTime;
    cue.gain.gain.setTargetAtTime(0, now, 0.008);
    cue.source.stop(now + 0.04);
  }
  window.dispatchEvent(new Event('guideend'));
}

export function guidePlaying() {
  return activeCue !== null;
}

async function loadGuide(ctx) {
  const response = await fetch(new URL('../assets/voice/kosha-ru.mp3', import.meta.url));
  if (!response.ok) throw new Error('Нет записи');
  return ctx.decodeAudioData(await response.arrayBuffer());
}

export async function speakGuide(id, onUnavailable, phaseEnd = Infinity) {
  stopGuide();
  const cue = {};
  activeCue = cue;
  try {
    const ctx = getCtx();
    if (!ctx || !Object.hasOwn(GUIDE_CUES,id)) throw new Error('Нет звука');
    track ??= loadGuide(ctx).catch(error => { track = null; throw error; });
    const buffer = await track;
    if (activeCue !== cue) return;
    const [offset, duration] = GUIDE_CUES[id];
    // If enabled midway through a breath, wait for the next full prompt.
    if (performance.now() + duration * 1000 > phaseEnd) {
      activeCue = null;
      return;
    }
    cue.source = ctx.createBufferSource();
    cue.source.buffer = buffer;
    cue.gain = ctx.createGain();
    cue.gain.gain.value = id === 'bedtime' ? 0.58 : 0.74;
    cue.source.connect(cue.gain);
    cue.gain.connect(ctx.destination);
    cue.source.onended = () => {
      cue.gain.disconnect();
      if (activeCue === cue) {
        activeCue = null;
        window.dispatchEvent(new Event('guideend'));
      }
    };
    cue.source.start(0,offset,duration);
  } catch {
    if (activeCue === cue) {
      activeCue = null;
      onUnavailable();
    }
  }
}

// Generate a stereo texture locally. Sea swells line up at the loop boundary.
// Smooth both ends of the other noise sources too, so repeats never click.
export function soundTexture(kind, sampleRate, seconds, random = Math.random) {
  const samples = new Float32Array(sampleRate * seconds);
  let bass = 0, soft = 0, crackle = 0, drops = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    const s = random() * 2 - 1;
    bass += 0.012 * (s - bass);
    soft += 0.15 * (s - soft);
    let value;
    if (kind === 'sea') {
      const phase = 2 * Math.PI * t / seconds;
      const swell = (1 - Math.cos(phase * 2 + 0.5 * Math.sin(phase))) / 2;
      value = (bass * 2.6 + soft * 0.34 + s * swell * 0.045) * (0.12 + 0.88 * swell);
    } else if (kind === 'fire') {
      if (random() < 5 / sampleRate) crackle = 0.12 + random() * 0.42;
      crackle *= 0.996;
      value = bass * 1.9 + soft * 0.06 + s * crackle;
    } else {
      if (random() < 46 / sampleRate) drops = random() * 0.27;
      drops *= 0.998;
      value = bass * 0.8 + soft * (0.45 + drops) + s * (0.07 + drops * 0.23);
    }
    samples[i] = Math.max(-1, Math.min(1, value)) * Math.min(1, t * 50, (seconds - t) * 50);
  }
  return samples;
}

export function playSoundscape(kind, seconds) {
  const ctx = getCtx();
  if (!ctx) throw new Error('Нет доступа к звуку');
  const volume = ctx.createGain();
  const now = ctx.currentTime;
  const end = now + seconds;
  const level = kind === 'purr' ? 0.075 : 0.32;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(level, now + Math.min(1, seconds / 3));
  volume.gain.setValueAtTime(level, end - Math.min(12, seconds / 3));
  volume.gain.linearRampToValueAtTime(0, end);
  volume.connect(ctx.destination);
  let source;
  if (kind === 'purr') {
    // A separate purr for sleep, with a scheduled stop even if JS timers stall.
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = 155;
    filter.connect(volume);
    const motor = ctx.createGain();
    motor.connect(filter);
    const mod = ctx.createOscillator();
    const depth = ctx.createGain();
    depth.gain.value = 0.48;
    mod.frequency.value = 0.27;
    mod.connect(depth);
    depth.connect(motor.gain);
    mod.start();
    mod.stop(end);
    source = ctx.createOscillator();
    source.type = 'sawtooth';
    source.frequency.value = 27;
    source.connect(motor);
    source.onended = () => { mod.stop(); volume.disconnect(); };
  } else {
    const rate = 24000;
    const buffer = ctx.createBuffer(2, rate * 16, rate);
    for (let ch = 0; ch < 2; ch++) buffer.copyToChannel(soundTexture(kind, rate, 16), ch);
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(volume);
    source.onended = () => volume.disconnect();
  }
  source.start();
  source.stop(end);
  return () => {
    const t = ctx.currentTime;
    if (t >= end) return;
    const v = volume.gain.value;
    volume.gain.cancelScheduledValues(t);
    volume.gain.setValueAtTime(v, t);
    volume.gain.linearRampToValueAtTime(0, t + 0.22);
    source.stop(t + 0.23);
  };
}
