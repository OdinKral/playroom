/* The Salt Mirror: the sky turns about the pole, and each footfall rings the water */
const TAU = Math.PI * 2;
/* ---------- 2 stars: the sky turns about the pole; footsteps ring the mirror ---------- */
const POLE = [CX, .2];
function starsInit(st) {
  reseed(2); st.s.stars = [];
  for (let i = 0; i < 330; i++) st.s.stars.push({ r: .012 + Math.sqrt(rnd()) * .56, a: rnd() * TAU, m: rnd() ** 3, c: rnd() });
  st.gal = APP.gal; st.roll = 2.2; st.s.way = [];
  while (st.s.way.length < 1100) {                                    // directions all round the sky, crowded toward the galaxy's plane
    const z = 2 * rnd() - 1, a = rnd() * TAU, h = Math.sqrt(1 - z * z), d = [h * Math.cos(a), h * Math.sin(a), z], la = d[0] * .968 + d[1] * .1 + d[2] * .23;
    if (rnd() < .22 + .78 * Math.exp(-la * la / .012)) st.s.way.push({ d, m: rnd() ** 5, c: rnd() });
  }
}
function skyStep(st) { st.gal += (APP.gal - st.gal) * Math.min(1, st.dt * 1.6); st.roll += (.012 + .05 * st.wild) * st.dt; }
function wayGlow(D, st) {
  const g = st.gal; if (g < .02) return;
  const at = (d, r) => { const c = Math.cos(r), s = Math.sin(r), y = d[1] * c + d[2] * s, z = d[2] * c - d[1] * s; return z > .12 && y > 0 ? [CX + .62 * d[0] / z, .637 - .62 * y / z] : null; };
  for (const s of st.s.way) {
    const p = at(s.d, st.roll); if (!p || p[1] < -.01 || p[1] > .6 || p[0] < -.01 || p[0] > 2 * CX + .01) continue;
    const col = s.c < .25 ? [1, .85, .7] : s.c > .75 ? [.7, .82, 1] : [.95, .95, 1], low = Math.min(1, (.6 - p[1]) * 9), al = g * low * (.22 + .7 * s.m), z = .0009 + .0024 * s.m;
    D.dot(p[0], p[1], z, col, al);
    const my = 1.274 - p[1]; if (my < 1.02) D.dot(p[0] + .0022 * Math.sin(my * 210 - st.time * 2.4) * Math.min(1, (my - .637) * 9), my, z * .8, col, al * .45);
  }
}
const omegaSky = st => .022 + .06 * st.wild;                          // time-lapse: real Earth is 0.0000729 rad/s
function starsGlow(D, st) {
  const w = omegaSky(st), expo = 4, on = 1 - st.gal; if (on < .02) return;
  for (const s of st.s.stars) {
    const col = s.c < .2 ? [1, .85, .7] : s.c > .8 ? [.7, .82, 1] : [.95, .95, 1];
    const a1 = s.a - w * st.time;
    let px = null, py = 0;
    for (let k = 0; k <= 5; k++) {
      const a = a1 + w * expo * (k / 5), x = POLE[0] + s.r * Math.cos(a), y = POLE[1] + s.r * Math.sin(a);
      if (px !== null && y < .615 && py < .615) D.line(px, py, x, y, .0006 + .0012 * s.m, col, on * (.08 + .30 * s.m) * (1 - (k - 1) / 6));
      if (k === 0 && y < .615) D.dot(x, y, .0011 + .0021 * s.m, col, on * (.35 + .5 * s.m));
      const my = 1.274 - y, wob = v => .0022 * Math.sin(v * 210 - st.time * 2.4) * Math.min(1, (v - .637) * 9);   // the same star, below
      if (px !== null && my > .655 && my < 1.02 && 1.274 - py > .655) D.line(px + wob(1.274 - py), 1.274 - py, x + wob(my), my, .0006 + .001 * s.m, col, on * (.04 + .14 * s.m) * (1 - (k - 1) / 6));
      if (k === 0 && my > .655 && my < 1.02) D.dot(x + wob(my), my, .0010 + .0016 * s.m, col, on * (.14 + .26 * s.m));
      px = x; py = y;
    }
  }
}
/* capillary-gravity waves: w^2 = g k + (sigma/rho) k^3 */
const ripK = TAU / .16, ripW = Math.sqrt(9.81 * ripK + .072 / 1000 * ripK ** 3);
const WORLDS = [
  { id: '2-stars', name: 'The Salt Mirror', sub: 'the turning sky', hz: .637, wallW: 2.4, foot: .845, size: .585, stanceW: .036, hem: .83, fx: 2, mirror: true, split: true, pad: .0078,
    tint: [.84, .82, .95], rim: [.22, .18, .34], shadow: .22,
    init: starsInit, step: skyStep, glow: (D, st) => { starsGlow(D, st); wayGlow(D, st); },
    skies: [
      { sub: 'the turning sky', eq: ['θ(t) = θ₀ + Ω t   about the pole', 'trail = ∫ star(θ(t)) dt over the exposure', 'ω² = g k + (σ/ρ) k³'],
        say: 'Every star keeps its distance from the pole and only turns. The streak is where it has been while the shutter stayed open. Each footfall sends out a ring that travels as fast as a real ripple of that size.' },
      { sub: 'the galaxy goes over', eq: ['latitude b = arcsin( d · n )', 'brightness ≈ e^(−b² / width²) × clouds × dust', 'ω² = g k + (σ/ρ) k³'],
        say: 'Our galaxy is a flat disc and we live inside it, so we see it edge on, as a strip right round the sky. The dark rift down the middle is dust in front of the stars. The strip, its clouds and its stars are invented here, not a map; the sky is sped up so you can watch it go over.' }],
    live: st => `sky ${Math.round((APP.gal ? .012 + .05 * st.wild : omegaSky(st)) / 7.29e-5)}× faster than the real one · crests of 16 cm ripples travel at ${(ripW / ripK).toFixed(2)} m/s`, tone: 'night' },
];
