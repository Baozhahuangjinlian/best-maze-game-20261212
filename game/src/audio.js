// Synthesized WebAudio: splashes, pearl chimes, sluice creaks, tide warnings.
let ctx = null, muted = false;
export function toggleMute() { muted = !muted; return muted; }
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.08, freq = 900) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}
export const sfx = {
  step(wet) { noise(0.07, wet ? 0.1 : 0.035, wet ? 700 : 1400); },
  pearl() { tone(1318, 0.18, 'sine', 0.14); tone(1760, 0.3, 'sine', 0.12, null, 0.09); },
  sluice() { tone(140, 0.45, 'sawtooth', 0.05, 90); noise(0.4, 0.07, 500); },
  whirlpool() { tone(300, 0.5, 'sine', 0.12, 900); noise(0.45, 0.09, 800); },
  chalk() { noise(0.05, 0.06, 2400); },
  warning() { tone(392, 0.16, 'triangle', 0.12); tone(392, 0.16, 'triangle', 0.12, null, 0.22); },
  washed() { noise(0.7, 0.16, 600); tone(220, 0.6, 'sine', 0.1, 110); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, null, i * 0.13)); },
  click() { tone(660, 0.06, 'triangle', 0.08); },
};
