// Procedural WebAudio: stone rumble, granite clack, brush swish, and a
// soft chime when an end is scored. No audio files, no network.
let ctx = null;
let muted = false;
let rumble = null;

export function setMuted(m) { muted = m; if (m) stopRumble(); }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function noiseBuffer(c, seconds) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

// Looping low rumble whose gain follows the delivered stone's speed.
export function startRumble() {
  if (muted || rumble) return;
  const c = ensure(); if (!c) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 2); src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 240;
  const gain = c.createGain(); gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(c.destination);
  src.start();
  rumble = { src, gain, filter };
}

export function rumbleLevel(speed, sweeping) {
  if (!rumble || !ctx) return;
  const t = ctx.currentTime;
  const g = Math.min(0.16, speed / 2600) + (sweeping ? 0.035 : 0);
  rumble.gain.gain.setTargetAtTime(g, t, 0.08);
  rumble.filter.frequency.setTargetAtTime(sweeping ? 900 : 240, t, 0.1);
}

export function stopRumble() {
  if (!rumble || !ctx) return;
  const { src, gain } = rumble;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
  setTimeout(() => { try { src.stop(); } catch (e) { /* already stopped */ } }, 260);
  rumble = null;
}

// Granite on granite: a short bright clack, louder for a harder hit.
export function clack(power) {
  if (muted) return;
  const c = ensure(); if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(2100 + Math.min(power, 300) * 3, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.07);
  const gain = c.createGain();
  const peak = Math.min(0.32, 0.05 + power / 900);
  gain.gain.setValueAtTime(peak, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain).connect(c.destination);
  osc.start(t); osc.stop(t + 0.14);
}

export function release() {
  if (muted) return;
  const c = ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.25);
  const filter = c.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = 650; filter.Q.value = 0.8;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t);
}

// Two soft notes when points go on the board; a low one for a blank.
export function scoreChime(good) {
  if (muted) return;
  const c = ensure(); if (!c) return;
  const notes = good ? [659.25, 987.77] : [392, 329.63];
  notes.forEach((f, i) => {
    const t = c.currentTime + i * 0.16;
    const osc = c.createOscillator();
    osc.type = "sine"; osc.frequency.value = f;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(gain).connect(c.destination);
    osc.start(t); osc.stop(t + 0.6);
  });
}
