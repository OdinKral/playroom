/* clock, loading, walking and standing, and the checks */
'use strict';
const APP = { art: null, travel: 0, clock: 0, speed: 1, walking: true, pace: 1, frozen: false, frames: 0, err: '' };
window.APP = APP;
addEventListener('error', e => { APP.err = e.message; });

const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('bad picture')); i.src = src; });

async function load() {
  initGL(document.getElementById('view'));
  const [atlas, upper, hips, ...legs] = await Promise.all([image(ART.atlas), image(ART.her.upper), image(ART.her.hips),
    ...ART.her.legs.flatMap(l => [image(l.thigh), image(l.shin), image(l.boot)])]);
  G.atlas = texture(atlas, true); G.tips = ART.plants.tips;
  const tex = i => texture(i, false);
  APP.art = { her: { ...ART.her, upper: tex(upper), hips: tex(hips), tex: [0, 1].map(i => ({ thigh: tex(legs[i * 3]), shin: tex(legs[i * 3 + 1]), boot: tex(legs[i * 3 + 2]) })) } };
}
const ready = APP.ready = load().catch(e => { APP.err = e.message; document.getElementById('note').textContent = 'Could not open: ' + e.message; });

let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000 || 1 / 60); last = now;
  if (!APP.art || APP.frozen) return;
  /* to stand, she finishes the step and stops with both feet down */
  const step = TC / 2, phase = frac(APP.travel / V / step), settled = !APP.walking && phase > .04 && phase < .16;
  const want = APP.walking ? APP.speed : settled ? 0 : Math.max(.45, APP.pace);
  APP.pace = settled ? 0 : APP.pace + (want - APP.pace) * Math.min(1, dt * 3);
  APP.travel += V * APP.pace * dt; APP.clock += dt;
  render(APP.art, APP.travel, APP.clock); APP.frames++;
}
requestAnimationFrame(loop);
const toggle = () => { APP.walking = !APP.walking; };
document.getElementById('view').addEventListener('pointerdown', toggle);
addEventListener('keydown', e => {
  if (e.key === ' ') { toggle(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { APP.speed = Math.min(1.8, APP.speed + .2); e.preventDefault(); }
  if (e.key === 'ArrowDown') { APP.speed = Math.max(.4, APP.speed - .2); e.preventDefault(); }
});

/* ---------- for checking ---------- */
/* the exact frame after t seconds of walking */
APP.seek = async (t, opt) => { await ready; APP.frozen = true; APP.travel = V * t; APP.clock = t; render(APP.art, APP.travel, t, opt); return true; };
APP.where = t => { const p = plantAt(1, SOL_K), Z = p.W - V * t, top = proj(p.X, p.tall, Z); return { Z, x: top[0], y: top[1], r: p.R / Z, start: p.start, full: p.full, g: growth(p, Z), yaw: yawOf(p, Z) * 180 / Math.PI, herZ: Z0 }; };
/* Sol alone at growth g: returns the time and the part of the picture that holds it */
APP.stage = async g => {
  await ready;
  const p = plantAt(1, SOL_K), Z = Z0 + p.start - g * (p.start - p.full), t = (p.W - Z) / V;
  await APP.seek(t, { only: p });
  const foot = proj(p.X, -.08, Z), head = proj(p.X, p.tall + .35, Z);
  return { t, d: Z - Z0, box: [foot[0] - .55 / Z, head[1], foot[0] + .55 / Z, foot[1]] };
};
/* a planted sole keeps its place on the ground: along (Z + V t) and across (X), read off the drawn boot mesh.
   Returns the worst drift of either, as a share of ground speed. Flat-footed part of each stance only. */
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
  for (let k = 0; k < 120; k++) for (let i = 0; i < 2; i++) {
    const t0 = 2 + k * .0121, t1 = t0 + .03;
    if (footAt(t0, i * .5).down && footAt(t1, i * .5).down && frac(t1 / TC + i * .5) > frac(t0 / TC + i * .5)) {
      const a = ground(t0, i), b = ground(t1, i);
      across = Math.max(across, Math.abs(b[0] - a[0]) / (V * .03)); along = Math.max(along, Math.abs(b[1] - a[1]) / (V * .03)); n++;
    }
  }
  return [along, across, n];
};
