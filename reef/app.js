/* clock, loading, walking and standing, the science panel, and the hooks the checks use.
   The world moves in fixed steps of 1/60 s from a seeded start, so any moment can be made again; the picture
   is drawn between the last two steps, so it never jumps when frames come unevenly. */
'use strict';
const APP = { art: null, speed: 1, walking: true, frozen: false, frames: 0, err: '' };
window.APP = APP;
addEventListener('error', e => { APP.err = e.message; });

/* ---------- the world ---------- */
function newWorld() { return { n: 0, travel: 0, clock: 0, pace: 1, gaze: 0, gazeV: 0, prev: { travel: 0, clock: 0, pace: 1, gaze: 0, gazeV: 0 }, fish: makeFish() }; }
function stepWorld(w, walking, speed) {
  const dt = FISH.dt, pr = w.prev;
  pr.travel = w.travel; pr.clock = w.clock; pr.pace = w.pace; pr.gaze = w.gaze; pr.gazeV = w.gazeV;
  /* to stand, she finishes the step and stops with both feet down */
  const step = TC / 2, phase = frac(w.travel / V / step), settled = !walking && phase > .03 && phase < .20;
  const want = walking ? speed : settled ? 0 : Math.max(.45, w.pace);
  w.pace = settled ? 0 : w.pace + (want - w.pace) * Math.min(1, dt * 3);
  w.travel += V * w.pace * dt; w.clock += dt; w.n++;
  w.startle = w.going !== undefined && w.going !== walking; w.going = walking;      // stopping or setting off startles the near fish
  /* her head follows its wish like something with weight */
  w.gazeV += ((gazeWish(w) - w.gaze) * 2.6 - w.gazeV * 3.1) * dt;          // slowly: she is curious, not startled
  w.gaze += w.gazeV * dt;
  stepFish(w.fish, w);
}
/* the world as it is a share `mix` of the way from the step before to the latest one */
function view(w, mix) {
  const p = w.prev, at = k => lerp(p[k], w[k], mix);
  return { travel: at('travel'), clock: at('clock'), pace: at('pace'), gaze: at('gaze'), gazeRate: at('gazeV'), fish: w.fish, mix };
}

/* ---------- loading ---------- */
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('bad picture')); i.src = src; });
async function load() {
  initGL(document.getElementById('view'));
  const corals = await Promise.all(ART.coral.map(image));
  const [turtle, ray, tanks] = await Promise.all([image(ART.turtle), image(ART.ray), image(ART.tanks)]);
  const [coat, ...legs] = await Promise.all([image(ART.her.coat), ...ART.her.legs.flatMap(l => [image(l.shin), image(l.boot)])]);
  G.atlas = texture(makeAtlas(corals, turtle, ray, tanks), true);
  WU = (CELL.white[0] + CELL.white[2]) / 2; WV = (CELL.white[1] + CELL.white[3]) / 2;
  const tex = i => texture(i, false);
  APP.art = { her: { ...ART.her, coat: tex(coat), tex: [0, 1].map(i => ({ shin: tex(legs[i * 2]), boot: tex(legs[i * 2 + 1]) })) } };
  APP.world = newWorld();
}
const ready = APP.ready = load().catch(e => { APP.err = e.message; document.getElementById('note').textContent = 'Could not open: ' + e.message; });

let last = 0, owed = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  if (!APP.art || APP.frozen) return;
  const w = APP.world;
  owed += dt;
  let k = 0;
  while (owed >= FISH.dt && k < 4) { stepWorld(w, APP.walking, APP.speed); owed -= FISH.dt; k++; }
  if (owed > FISH.dt) owed = FISH.dt;                    // a slow machine sees slow water, never a leap
  render(APP.art, view(w, owed / FISH.dt)); APP.frames++;
}
requestAnimationFrame(loop);

/* ---------- controls ---------- */
const toggle = () => { APP.walking = !APP.walking; };
document.getElementById('view').addEventListener('pointerdown', toggle);
const panel = document.getElementById('science'), link = document.getElementById('why');
const show = on => { panel.hidden = !on; link.setAttribute('aria-expanded', on); if (on) panel.focus(); };
link.addEventListener('click', e => { e.preventDefault(); show(panel.hidden); });
document.getElementById('close').addEventListener('click', () => { show(false); link.focus(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !panel.hidden) { show(false); link.focus(); return; }
  if (e.target !== document.body && e.key === ' ') return;              // the link and buttons keep their own space bar
  if (!panel.hidden) return;                                            // arrows and space read the panel
  if (e.key === ' ') { toggle(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { APP.speed = Math.min(1.8, APP.speed + .2); e.preventDefault(); }
  if (e.key === 'ArrowDown') { APP.speed = Math.max(.4, APP.speed - .2); e.preventDefault(); }
});

/* ---------- for checking ---------- */
/* the exact frame after t seconds of walking: stepped forward from where we are, or from the start */
APP.seek = async t => {
  await ready; APP.frozen = true;
  const n = Math.round(t / FISH.dt);
  if (APP.world.n > n || !APP.seeked) { APP.world = newWorld(); APP.seeked = true; }
  while (APP.world.n < n) stepWorld(APP.world, true, 1);
  render(APP.art, view(APP.world, 1));
  return true;
};

/* run the world for `secs`, walking, standing and walking again, and report the worst of everything that must not happen */
APP.audit = async secs => {
  await ready; APP.frozen = true;
  const w = newWorld(), n = Math.round(secs / FISH.dt), dt = FISH.dt;
  const r = { steps: n, fish: w.fish.length, maxMove: 0, maxTurnDeg: 0, minShell: 9, minBody: 9, flips: 0, nan: 0, front: 0, behind: 0, acrossHer: 0, closestNear: 9 };
  let before = w.fish.map(a => a.p.slice()), over = 0;
  const unit = SIZE / APP.art.her.h, helmet = [CX, FOOT - SIZE + APP.art.her.pad + HELMET.row * unit, HELMET.r * unit];
  r.mostOverHelmet = 0;
  const side = w.fish.map(() => 0);
  for (let s = 0; s < n; s++) {
    r.mostOverHelmet = Math.max(r.mostOverHelmet, over); over = 0;
    const u = s / n, walking = !(u > .45 && u < .65), speed = u < .25 ? 1 : u < .45 ? 1.8 : u < .8 ? 1 : .4;
    stepWorld(w, walking, speed);
    w.fish.forEach((a, i) => {
      const move = Math.hypot(a.p[0] - before[i][0], a.p[1] - before[i][1], a.p[2] - before[i][2]);
      const turn = Math.acos(clamp(a.h[0] * a.prev.h[0] + a.h[1] * a.prev.h[1] + a.h[2] * a.prev.h[2], -1, 1)) * 180 / Math.PI;
      const dz = a.p[2] - Z0;
      r.maxMove = Math.max(r.maxMove, move); r.maxTurnDeg = Math.max(r.maxTurnDeg, turn); if (turn > 90) r.flips++;
      r.minShell = Math.min(r.minShell, insideHer(a.p[0], a.p[1], dz));
      if (a.p[1] < 1.8) r.minBody = Math.min(r.minBody, Math.hypot(a.p[0] / .34, dz / .24));      // her body with arms and lantern
      r.closestNear = Math.min(r.closestNear, a.p[2]);
      if (dz < 0 && s % 30 === 0) {                               // fish between us and her helmet
        const x = CX + a.p[0] / a.p[2], y = HZ + (H - a.p[1]) / a.p[2];
        if (Math.hypot(x - helmet[0], y - helmet[1]) < helmet[2]) over++;
      }
      if (!isFinite(a.p[0] + a.p[1] + a.p[2])) r.nan++;
      if (Math.abs(a.p[0]) < .35 && a.p[1] < 1.9) { if (dz < 0) r.front++; else r.behind++; }
      const now = Math.sign(dz);
      if (Math.abs(a.p[0]) < 1 && side[i] && now !== side[i]) r.acrossHer++;
      side[i] = now;
      before[i] = a.p.slice();
    });
  }
  /* does each school still hold together? share heading the same way, and distance from its own middle */
  let from = 0;
  r.schools = FISH.schools.map(S => {
    const g = w.fish.slice(from, from += S.n), mean = i => g.reduce((t, a) => t + a.p[i], 0) / S.n, m = [mean(0), mean(1), mean(2)];
    const d = g.map(a => Math.hypot(a.p[0] - m[0], a.p[1] - m[1], a.p[2] - m[2])).sort((a, b) => a - b);
    const sum = i => g.reduce((t, a) => t + a.h[i], 0);
    return { name: S.name, alignment: +(Math.hypot(sum(0), sum(1), sum(2)) / S.n).toFixed(2), medianFromMiddle: +d[S.n >> 1].toFixed(2), p90: +d[Math.floor(S.n * .9)].toFixed(2) };
  });
  return r;
};

/* how fast the fish look: screen speed in picture widths a second (so 1 / it = seconds to cross), by school, with
   body lengths a second and tail beats a second. Sampled twice a second over a minute, fish in the picture only. */
APP.speeds = async secs => {
  await ready; APP.frozen = true;
  const w = newWorld(), every = 30, n = Math.round(secs / FISH.dt / every);
  const at = p => { const Z = p[2] - (FISH.held ? 0 : w.travel), x = p[0] / (Z * ASP); return Z > 1 && Z < 9 && Math.abs(x) < .5 ? [x, (H - p[1]) / Z / ASP] : null; };
  const seen = FISH.schools.map(() => ({ screen: [], body: [], beat: [] }));
  for (let k = 0; k < n; k++) {
    const was = w.fish.map(a => at(a.p));
    for (let i = 0; i < every; i++) stepWorld(w, true, 1);
    w.fish.forEach((a, i) => {
      const now = at(a.p), S = seen[a.s], len = FISH.schools[a.s].len * a.size;
      if (was[i] && now) S.screen.push(Math.hypot(now[0] - was[i][0], now[1] - was[i][1]) / (every * FISH.dt));
      S.body.push(a.v / len); S.beat.push(Math.min(14, Math.max(1, FISH.strouhal * a.v / len)) * FISH.slow);
    });
  }
  const q = (v, f) => +v.sort((a, b) => a - b)[Math.floor(v.length * f)].toFixed(3);
  return seen.map((S, i) => ({ school: FISH.schools[i].name, secondsToCross: +(1 / q(S.screen, .5)).toFixed(1), quickestTenth: +(1 / q(S.screen, .9)).toFixed(1),
    bodyLengths: q(S.body, .5), tailBeats: q(S.beat, .5) }));
};

/* milliseconds per frame's worth of work: simulating one step, building and sending a frame, and waiting for the chip */
APP.profile = async () => {
  await ready; APP.frozen = true;
  const w = APP.world, gl = G.gl, px = new Uint8Array(4), r = { step: 0, build: 0, chip: 0 };
  for (let i = 0; i < 40; i++) {
    let t = performance.now(); stepWorld(w, true, 1); r.step += performance.now() - t;
    t = performance.now(); render(APP.art, view(w, 1)); r.build += performance.now() - t;
    t = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); r.chip += performance.now() - t;
  }
  for (const k in r) r[k] = +(r[k] / 40).toFixed(1);
  return r;
};

/* the current moment with her head held at g (-1 left .. 1 right), for looking at her neck */
APP.neck = g => { const v = view(APP.world, 1); v.gaze = g; v.gazeRate = 0; render(APP.art, v); return true; };

/* her head turn over the first minute: [seconds, gaze] where it peaks in each look */
APP.gazes = async () => { await ready; const w = newWorld(), out = []; let best = [0, 0];
  for (let i = 1; i <= 3600; i++) { stepWorld(w, true, 1); if (Math.abs(w.gaze) > Math.abs(best[1])) best = [+w.clock.toFixed(1), +w.gaze.toFixed(2)];
    if (i % 660 === 0) { out.push(best); best = [0, 0]; } }
  return out; };

/* where the turtle or the ray is in the picture: x, y, depth */
APP.where = name => { const p = (name === 'turtle' ? turtlePath : rayPath)(APP.world.clock), Z = Z0 + p[2]; return [...proj(p[0], p[1], Z), Z]; };

/* a planted sole keeps its place on the sand: worst drift along and across as a share of ground speed */
APP.skate = async () => {
  await ready; APP.frozen = true;
  const her = APP.art.her;
  const sole = (t, i) => {
    const P = pose(her, t), l = P.legs[i], m = legMaps(her, P, l);
    mesh(her, m.boot);
    const fu = l.ax.boot / her.w * NX, fv = m.soleRow / her.h * NY, a0 = Math.floor(fu), b0 = Math.min(NY - 1, Math.floor(fv)), a = fu - a0, b = fv - b0;
    return [0, 1].map(c => { const at = (di, dj) => G.hv[((b0 + dj) * (NX + 1) + a0 + di) * 5 + c];
      return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b; });
  };
  const ground = (t, i) => { const [x, y] = sole(t, i), Z = H / (y - HZ); return [(x - CX) * Z, Z + V * t]; };
  let along = 0, across = 0, n = 0;
  for (let k = 0; k < 160; k++) for (let i = 0; i < 2; i++) {
    const t0 = 2 + k * .0121, t1 = t0 + .03;
    if (footAt(t0, i * .5).down && footAt(t1, i * .5).down && frac(t1 / TC + i * .5) > frac(t0 / TC + i * .5)) {
      const a = ground(t0, i), b = ground(t1, i);
      across = Math.max(across, Math.abs(b[0] - a[0]) / (V * .03)); along = Math.max(along, Math.abs(b[1] - a[1]) / (V * .03)); n++;
    }
  }
  return [along, across, n];
};
