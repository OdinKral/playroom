// His feet are the drummer. The scene counts strides in `phase`: a foot lands each time it passes a whole number.
// We work out WHEN the next whole number comes, so a sound can be placed on the landing instead of after it.
const STALE = 0.5;                       // seconds without a new picture: tab hidden, his stride is unknown

export function strideClock(w = window.WALK()) {
  const since = w.offline ? 0 : (performance.now() - w.at) / 1000, k = w.k;
  const speed = (p) => k * (1 + 0.16 * Math.cos(2 * Math.PI * (p - 0.12)) + 0.05 * Math.sin(p * 0.77));
  return {
    walking: k > 0.25 && since < STALE,
    phase: w.phase + speed(w.phase) * since,
    rate: k * 0.987,                      // steps a second, averaged over the stride's own push and ease
    until(target) {                       // seconds until his stride reaches `target`
      let s = 0;
      const n = Math.max(1, Math.ceil(Math.abs(target - w.phase) * 24)), h = (target - w.phase) / n;
      for (let i = 0; i < n; i++) s += h / speed(w.phase + (i + 0.5) * h);
      return s - since;
    },
  };
}

// What the ground sounds like: [how bright the grit is, how long it lasts, how loud], then the thump's pitch.
const GROUND = [[1700, 0.045, 0.5, 58], [650, 0.13, 0.8, 48], [3000, 0.1, 0.7, 52]];

export function makeSteps(ctx, bus) {
  const len = Math.floor(ctx.sampleRate * 0.4), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  let next = null;
  const log = [];
  const grit = (t, freq, dur, level, pan) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(p).connect(bus); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02);
  };
  const thump = (t, hz, level, pan) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.setValueAtTime(hz * 2.1, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.05); p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g).connect(p).connect(bus); o.start(t); o.stop(t + 0.3);
  };
  return {
    log,
    tick(t, clock, level, world, ahead = 0.2) {
      if (!clock.walking) { next = null; return; }
      if (next === null || next < clock.phase - 0.1 || next > clock.phase + 2) next = Math.floor(clock.phase) + 1;
      for (let dt; (dt = clock.until(next)) < ahead; next++) {
        const at = Math.max(t + 0.005, t + dt), side = next % 2 ? 1 : -1, [f, dur, g, hz] = GROUND[world] ?? GROUND[0];
        log.push({ t: at, n: next });
        if (level <= 0.01) continue;
        thump(at, side > 0 ? hz : hz * 1.12, 0.34 * level, side * 0.12);
        grit(at, f, dur, 0.13 * g * level, side * 0.3);
        grit(at + 0.5 / clock.rate, f * 2.2, 0.05, 0.022 * level, -side * 0.35);  // the other foot brushing past
      }
    },
  };
}
