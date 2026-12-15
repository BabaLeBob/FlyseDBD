// Sons synthétisés (aucun fichier à charger). L'AudioContext démarre au premier clic.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
export const audio = {
  unlock() { ac(); },
  beat(v) { tone(58, 0.16, 'sine', 0.3 * v + 0.06); tone(46, 0.2, 'sine', 0.24 * v + 0.05, 0, 0.17); },
  warn() { tone(1200, 0.12, 'square', 0.07); },
  good() { tone(880, 0.1, 'triangle', 0.1); },
  great() { tone(880, 0.08, 'triangle', 0.1); tone(1320, 0.12, 'triangle', 0.1, 0, 0.08); },
  bad() { tone(140, 0.35, 'sawtooth', 0.15, -60); },
  hit() { tone(180, 0.2, 'square', 0.18, -100); },
  whoosh() { tone(500, 0.25, 'sawtooth', 0.05, -350); },
  groan() { tone(130, 0.5, 'sawtooth', 0.07, -50); },
  clang() { tone(1900, 0.18, 'square', 0.05, -700); tone(2600, 0.12, 'square', 0.04, -900, 0.05); },
  tick(v = 0.5) { tone(700, 0.05, 'square', Math.max(0.01, 0.07 * v)); },
  meow() { tone(700, 0.35, 'sine', 0.1, 400); tone(1100, 0.2, 'sine', 0.08, -300, 0.3); },
  boom() { tone(90, 0.5, 'sawtooth', 0.22, -60); tone(60, 0.6, 'square', 0.18, -30, 0.05); },
  laugh() { for (let i = 0; i < 5; i++) tone(260 + (i % 2) * 90, 0.13, 'sawtooth', 0.09, -30, i * 0.15); },
  tp() { tone(300, 0.6, 'sine', 0.1, 500); },
  page() { tone(660, 0.12, 'triangle', 0.12); tone(990, 0.18, 'triangle', 0.12, 0, 0.1); },
};
