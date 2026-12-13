// Procedural Web Audio: bell tolls, splashes, chain crackle. No files, no network.
let ctx = null, muted = false;
export const toggleMute = () => { muted = !muted; return muted; };
function ac() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(freq, dur, type = 'sine', gain = .12, slide = 0) {
  if (muted) return;
  try {
    const a = ac(), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
    g.gain.setValueAtTime(gain, a.currentTime);
    g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + dur);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  } catch (e) { /* audio is garnish */ }
}
export const sfx = {
  select: () => tone(660, .07, 'triangle', .06),
  move: () => tone(240, .12, 'sine', .07, -90),
  hit: () => { tone(180, .14, 'square', .08, -80); tone(920, .06, 'triangle', .05); },
  miss: () => tone(420, .1, 'sine', .05, 240),
  bell: () => { tone(196, 1.1, 'sine', .16); tone(392, .8, 'sine', .07); tone(587, .5, 'sine', .04); },
  chain: () => { tone(1400, .16, 'sawtooth', .06, -1100); tone(2100, .1, 'square', .04, -1600); },
  heal: () => { tone(523, .18, 'triangle', .08); setTimeout(() => tone(784, .22, 'triangle', .08), 90); },
  win: () => [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, .4, 'triangle', .1), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, .45, 'sine', .1), i * 160)),
};
