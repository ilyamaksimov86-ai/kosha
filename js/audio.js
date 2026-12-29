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

// Speech is opt-in. Only fixed instructions are spoken, never diary entries.
let utterance = null;
export function stopGuide() {
  if (!utterance) return;
  utterance = null;
  window.speechSynthesis?.cancel();
  window.dispatchEvent(new Event('guideend'));
}

export function guidePlaying() {
  return Boolean(utterance);
}

export function speakGuide(text, onUnavailable) {
  stopGuide();
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) return onUnavailable();
  try {
    const line = new window.SpeechSynthesisUtterance(text);
    line.lang = 'ru-RU';
    const voices = synth.getVoices().filter(v => /^ru([-_]|$)/i.test(v.lang));
    const russian = voices.find(v => v.localService) || voices[0];
    if (russian) line.voice = russian;
    line.rate = 0.9;
    line.volume = 0.72;
    line.onerror = () => {
      if (utterance === line) {
        utterance = null;
        onUnavailable();
      }
    };
    line.onend = () => {
      if (utterance === line) {
        utterance = null;
        window.dispatchEvent(new Event('guideend'));
      }
    };
    utterance = line;
    synth.speak(line);
  } catch {
    utterance = null;
    onUnavailable();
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
