/* The schools. Each fish is simulated in three dimensions. The schools keep company with her: positions are across,
   up, and depth from the camera, so what you see is each fish's own swimming, not her walking added to it.
   Rules and numbers: forge-work/living-science-1230/fish.md (2026-12-30). Each fish bursts and coasts, and picks a new
   heading only at a flick, from the two neighbours that would turn it most: the smooth push, pull and line-up
   curves fitted to rummy-nose tetras (Calovi et al. 2018; Lei et al. 2020). The body wave is Di Santo et al. 2021.
   Ours, not measured: the third dimension, the big schools, their goals and calm pace, and steering round her.
   EVERY NUMBER IS IN THE TABLE BELOW so it can be swapped (metres, seconds, radians; BL = body lengths). */
'use strict';
const FISH = {
  dt: 1 / 60,
  held: true,                // the schools keep company with her (depth is from the camera, not along the path)
  k: 2,                      // neighbours attended to (fish.md: keep 2, and lower the jitter for big schools)
  att: { g: .12, d: .97, l: 6.45 },      // gain (rad), distances in BL: the tetra's 0.03 and 0.20 m over 3.1 cm
  ali: { g: .09, d: 1.94, l: 6.45 },     // 0.06 and 0.20 m
  gain: 2.2,                 // our tuning of both gains for schools this size
  jitter: .2,                // rad of random turn at a flick (fish.md's figure for bigger schools)
  flick: [.6, 1.2],          // seconds between flicks: unhurried cruising
  glide: 1.3,                // speed decays as exp(-t / glide)
  kick: .20,                 // seconds to take up the burst
  turn: 1.6,                 // most a fish turns, radians a second
  turnFright: 4.5,
  dart: .35, calm: .7,       // startled: extra m/s, and seconds to settle again
  climb: .35,                // largest up or down part of the heading
  wGoal: .9,                 // pull toward where the school is going, felt beyond the school's slack
  her: { x: .46, z: .36, top: 1.92, sense: .8, push: 3.0, round: 1.4 },   // half widths of the hard shell
  floor: .35, ceil: 2.75, side: 2.9, camNear: 1.6,
  wave: { a0: .05, a1: -.13, a2: .28, lambda: .93 },   // peak-to-peak envelope (BL) and wavelength, trout-like
  strouhal: 1.45,            // beats a second = 1.45 x speed in BL/s, so the tail slows as the fish does
  slow: .45,                 // the beat is shown slowed, to be calm on the eye
  schools: [
    /* name, count, length, cruise and top speed, how far it strays from its goal, how much it shares the goal's heading,
       and how it wanders round her (slowly: under the cruising speed) */
    { name: 'silver', n: 170, len: .105, cruise: .16, top: .55, slack: .15, stream: .9, stripe: 0,
      back: [.20, .36, .46], flank: [.80, .90, .93], belly: [.95, .97, .96], fin: [.45, .60, .66],
      path: t => [.90 * Math.sin(t * .080 + 1.6), 1.10 + .38 * Math.cos(t * .080 + 1.6), .20 + 1.0 * Math.cos(t * .080 + 1.6)] },  // a slow loop round her, low in front
    { name: 'gold', n: 95, len: .112, cruise: .14, top: .50, slack: .35, stream: .4, stripe: 1,
      back: [.82, .52, .08], flank: [1.0, .82, .18], belly: [1.0, .93, .55], fin: [.98, .72, .10],
      path: t => [-.35 + .85 * Math.sin(t * .065 + 4.4), .75 + .20 * Math.sin(t * .09 + 2), .25 + .95 * Math.cos(t * .065 + 4.4)] },
    { name: 'blue', n: 75, len: .128, cruise: .13, top: .45, slack: .40, stream: .4, stripe: 2,
      back: [.05, .14, .46], flank: [.12, .45, .86], belly: [.45, .75, .92], fin: [.98, .80, .15],
      path: t => [1.0 * Math.sin(t * .05 + 2.2), 1.70 + .22 * Math.sin(t * .08), 2.0 + .9 * Math.cos(t * .065 + 1)] },
  ],
};
/* the water they have to themselves: the coral stands higher the further it is from the path */
const floorAt = x => FISH.floor + Math.max(0, Math.abs(x) - .9) * .9;

/* a small seeded generator, so any moment can be made again */
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeFish() {
  const rand = rng(1230), all = [];
  FISH.schools.forEach((S, s) => {
    const at = S.path(0);
    for (let i = 0; i < S.n; i++) {
      let x, z;
      do { x = at[0] + (rand() - .5) * .9; z = Z0 + at[2] + (rand() - .5) * .9; } while (insideHer(x, at[1], z - Z0) < 1.3);
      const yaw = (rand() - .5) * .6, p = [x, clamp(at[1] + (rand() - .5) * .4, floorAt(x), 2.6), z];
      const h = [Math.sin(yaw), 0, Math.cos(yaw)];
      const own = rng(7000 + all.length);
      all.push({ s, p, h, aim: h.slice(), v: S.cruise, phase: rand() * 6.283, size: .85 + .3 * rand(), tone: .9 + .2 * rand(), t: rand() * .5, T: rand(), burst: 1, scare: 0, amp: 1, rand: own, prev: null });
    }
  });
  for (const a of all) a.prev = { p: a.p.slice(), h: a.h.slice(), phase: a.phase, amp: a.amp };
  return all;
}

/* how far a point is from her, 1 on her hard shell (dz is depth relative to her) */
function insideHer(x, y, dz) {
  const H_ = FISH.her, over = Math.max(0, y - H_.top) / .25;
  return Math.hypot(x / H_.x, dz / H_.z, over);
}

/* what else they keep out of: the larger animals, as [X, Y, depth, radius] */
function obstacles(travel, clock) {
  return animalSpheres(travel, clock).map(([x, y, along, r]) => [x, y, along - travel, r]);
}

/* what one neighbour asks of a fish: a change of yaw (fish.md, attraction with repulsion, and alignment) */
function social(dx, dz, yaw, yawJ, BL) {
  const d = Math.hypot(dx, dz) / BL, psi = Math.atan2(dx, dz) - yaw, phi = yawJ - yaw, A = FISH.att, B = FISH.ali;
  const att = A.g * (d / A.d - 1) / (1 + (d / A.l) ** 2)
    * 1.395 * Math.sin(psi) * (1 - .33 * Math.cos(psi)) * .9326 * (1 - .48 * Math.cos(phi) - .31 * Math.cos(2 * phi));
  const ali = B.g * (d / B.d + 1) * Math.exp(-((d / B.l) ** 2))
    * 1.6385 * Math.sin(phi) * (1 + .30 * Math.cos(2 * phi)) * .9012 * (1 + .60 * Math.cos(psi) - .32 * Math.cos(2 * psi));
  return att + ali;
}
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());

/* a flick: choose where to go from the K neighbours that would turn it most, the school's goal and chance */
function chooseAim(all, i, from, to, S, goal, way) {
  const me = all[i], p = me.p, h = me.h, BL = S.len, K = FISH.k, yaw = Math.atan2(h[0], h[2]);
  const top = new Array(K).fill(0);
  let rise = 0, near = 0, ax = 0, ay = 0, az = 0;
  for (let j = from; j < to; j++) {
    if (j === i) continue;
    const o = all[j], dx = o.p[0] - p[0], dy = o.p[1] - p[1], dz = o.p[2] - p[2], d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > (10 * BL) ** 2) continue;
    const d = Math.sqrt(d2) + 1e-6;
    if (d < BL) { const k = (1 - d / BL + .2) / d; ax -= dx * k; ay -= dy * k; az -= dz * k; }        // too close: apart, in all three
    const turn = social(dx, dz, yaw, Math.atan2(o.h[0], o.h[2]), BL);
    let low = 0;
    for (let n = 1; n < K; n++) if (Math.abs(top[n]) < Math.abs(top[low])) low = n;
    if (Math.abs(turn) > Math.abs(top[low])) top[low] = turn;
    if (d < 5 * BL) { rise += o.h[1] + dy * .5; near++; }
  }
  let dphi = FISH.jitter * normal(me.rand);
  for (const t of top) dphi += t * FISH.gain;
  const a = yaw + clamp(dphi, -1.4, 1.4);
  let x = Math.sin(a), y = near ? rise / near : h[1] * .5, z = Math.cos(a);
  const al = Math.hypot(ax, ay, az);
  if (al > 1e-6) { const k = Math.min(2.5, al * 3) / al; x += ax * k; y += ay * k; z += az * k; }
  const tx = goal[0] - p[0], ty = goal[1] - p[1], tz = goal[2] - p[2], td = Math.hypot(tx, ty, tz) || 1, pull = FISH.wGoal * sm(S.slack, S.slack + 1.1, td);
  x += tx / td * pull + way[0] * S.stream; y += ty / td * pull + way[1] * S.stream; z += tz / td * pull + way[2] * S.stream;
  const l = Math.hypot(x, y, z) || 1;
  me.aim[0] = x / l; me.aim[1] = y / l; me.aim[2] = z / l;
}

/* one step: flicks are chosen from the school as it was, then all move together */
function stepFish(all, w) {
  const dt = FISH.dt, { travel, clock } = w, K = FISH.her, solids = obstacles(travel, clock);
  const wish = new Float64Array(all.length * 3), fright = new Float32Array(all.length);
  let from = 0;
  for (const S of FISH.schools) {
    const to = from + S.n, g = S.path(clock), goal = [g[0], g[1], Z0 + g[2]];
    const was = S.path(clock - .5), will = S.path(clock + .5), vl = Math.hypot(will[0] - was[0], will[1] - was[1], will[2] - was[2]) || 1;
    const way = [0, 1, 2].map(n => (will[n] - was[n]) / vl);                 // the way the school is going
    for (let i = from; i < to; i++) {
      const me = all[i], p = me.p, h = me.h;
      let wx = 0, wy = 0, wz = 0;
      const add = (x, y, z, k) => { const l = Math.hypot(x, y, z); if (l > 1e-6) { wx += x / l * k; wy += y / l * k; wz += z / l * k; } };
      /* her: push away, and slide round the side already nearer */
      const rx = p[0], rz = p[2] - Z0, e = insideHer(rx, p[1], rz);
      const reach = 1 + K.sense / K.x;
      if (e < reach) {
        const k = ((reach - e) / (reach - 1)) ** 2, nx = rx / (K.x * K.x), nz = rz / (K.z * K.z), nl = Math.hypot(nx, nz) || 1;
        add(nx / nl, p[1] > 1.55 ? .5 : 0, nz / nl, K.push * Math.min(1.6, k));
        const sx = rx >= 0 ? 1 : -1;
        add(sx * Math.abs(nz / nl), 0, -sx * nz / nl * nx / Math.max(1e-6, Math.abs(nx)) * .6, K.round * k);
      }
      /* a startle: she stops or sets off close by (w.startle), or something is nearly touching. It wears off. */
      if (w.startle && e < 2.4) me.scare = 1;
      me.scare = Math.max(me.scare * Math.exp(-dt / FISH.calm), sm(1.2, 1.0, e));
      fright[i] = me.scare;
      me.t += dt;
      if (me.t >= me.T || (fright[i] > .25 && me.t > .15)) {
        chooseAim(all, i, from, to, S, goal, way);
        me.t = 0; me.T = lerp(FISH.flick[0], FISH.flick[1], me.rand());
        me.burst = 1 + .25 * (me.rand() - .5);
      }
      /* what cannot wait for the next flick */
      for (const o of solids) {
        const dx = p[0] - o[0], dy = p[1] - o[1], dz = p[2] - o[2], r = o[3] + .35;
        if (dx > r || dx < -r || dz > r || dz < -r || dy > r || dy < -r) continue;
        const d = Math.hypot(dx, dy, dz);
        if (d < r) add(dx, dy + .1, dz, 2.6 * ((r - d) / .35) ** 2);
      }
      const low = floorAt(p[0]) + .25;
      if (p[1] < low) wy += ((low - p[1]) / .25) ** 2 * 1.2;
      if (p[1] > FISH.ceil - .35) wy -= ((p[1] - FISH.ceil + .35) / .35) ** 2;
      if (Math.abs(p[0]) > FISH.side - .5) wx -= Math.sign(p[0]) * (Math.abs(p[0]) - FISH.side + .5) * 2;
      const near = p[2] - FISH.camNear;                                   // keep out of our face
      if (near < 1) wz += (1 - near) ** 2 * 3;
      wish[i * 3] = me.aim[0] + wx; wish[i * 3 + 1] = me.aim[1] + wy; wish[i * 3 + 2] = me.aim[2] + wz;
    }
    from = to;
  }
  for (let i = 0; i < all.length; i++) {
    const me = all[i], S = FISH.schools[me.s], p = me.p, h = me.h, pr = me.prev;
    pr.p[0] = p[0]; pr.p[1] = p[1]; pr.p[2] = p[2]; pr.h[0] = h[0]; pr.h[1] = h[1]; pr.h[2] = h[2]; pr.phase = me.phase; pr.amp = me.amp;
    let x = wish[i * 3], y = wish[i * 3 + 1], z = wish[i * 3 + 2], l = Math.hypot(x, y, z) || 1;
    x /= l; y = clamp(y / l, -FISH.climb, FISH.climb); z /= l; l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
    /* turn toward the wish, no faster than a fish can */
    const cos = clamp(h[0] * x + h[1] * y + h[2] * z, -1, 1), ang = Math.acos(cos);
    const most = lerp(FISH.turn, FISH.turnFright, fright[i]) * dt;
    if (ang > 1e-4) {
      let px = x - h[0] * cos, py = y - h[1] * cos, pz = z - h[2] * cos, pl = Math.hypot(px, py, pz);
      if (pl < 1e-5) { px = h[2]; py = 0; pz = -h[0]; pl = Math.hypot(px, pz) || 1; }        // dead astern: turn flat
      const t = Math.min(ang, most, ang * dt * 10 + .002), c = Math.cos(t), s = Math.sin(t) / pl;
      h[0] = h[0] * c + px * s; h[1] = h[1] * c + py * s; h[2] = h[2] * c + pz * s;
      const n = Math.hypot(h[0], h[1], h[2]); h[0] /= n; h[1] /= n; h[2] /= n;
    }
    /* burst and coast, at a cruising pace; a startled fish darts, then settles */
    const want = Math.min(S.top, S.cruise * me.burst * 1.3 * Math.exp(-me.t / FISH.glide) + fright[i] * FISH.dart);
    me.v += (want - me.v) * Math.min(1, dt / FISH.kick);
    let mx = h[0] * me.v * dt, my = h[1] * me.v * dt, mz = h[2] * me.v * dt;
    /* close to her, motion toward her is lost, and she carries the water ahead of her: it slides round, never a shove */
    const rz = p[2] - Z0, near = insideHer(p[0], p[1], rz);
    if (near < 1.35) {
      let nx = p[0] / (FISH.her.x * FISH.her.x), nz = rz / (FISH.her.z * FISH.her.z); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      const inward = mx * nx + mz * nz, k = sm(1.35, 1.02, near);
      if (inward < 0) { mx -= inward * nx * k; mz -= inward * nz * k; }
    }
    p[0] += mx; p[1] += my; p[2] += mz;
    /* the shell is solid: whatever steering failed to do, she never passes through a fish */
    const dz = p[2] - Z0, e = insideHer(p[0], p[1], dz);
    if (e < 1) {
      const over = Math.max(0, p[1] - FISH.her.top) / .25, flat = Math.hypot(p[0] / FISH.her.x, dz / FISH.her.z);
      const k = Math.sqrt(Math.max(0, 1 - over * over)) / Math.max(flat, .2), nx = p[0] * k, nz = dz * k, move = Math.hypot(nx - p[0], nz - dz), f_ = Math.min(1, .03 / (move || 1));
      p[0] += (nx - p[0]) * f_; p[2] += (nz - dz) * f_;
    }
    p[1] = clamp(p[1], FISH.floor, FISH.ceil);
    /* the tail beats faster the faster it goes, hardest during the burst */
    const len = S.len * me.size;
    me.phase += 2 * Math.PI * clamp(FISH.strouhal * me.v / len, 1, 14) * FISH.slow * dt;
    const amp = .45 + .55 * Math.max(1 - sm(.15, .7, me.t), fright[i]);
    me.amp += (amp - me.amp) * Math.min(1, dt * 8);
  }
}

/* ---------- drawing one fish: a real body of rings, bent by a wave travelling to the tail ---------- */
const PROFILE = [0, .55, .9, 1, .86, .62, .34, .13];       // half height along the body, nose to tail
const AT = [0, .09, .22, .38, .53, .68, .83, .94];
const RING = [[0, 1], [.82, .5], [.82, -.5], [0, -1], [-.82, -.5], [-.82, .5]];
/* this runs for hundreds of fish every frame, so it makes no new arrays: rings and colours live in fixed buffers */
const RP = new Float32Array(8 * 6 * 3), RC = new Float32Array(8 * 6 * 3), SP = new Float32Array(8 * 3);
const COLS = FISH.schools.map(S => {
  const c = new Float32Array(8 * 6 * 3);
  for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) {
    let v = k === 0 ? S.back : k === 3 ? S.belly : (k === 1 || k === 5) ? S.back.map((x, n) => (x + S.flank[n] * 2) / 3) : S.flank;
    if (S.stripe === 1 && (i === 2 || i === 4)) v = [v[0] * .25, v[1] * .22, v[2] * .25];
    if (S.stripe === 2 && i >= 6) v = S.fin;
    c.set(v, (i * 6 + k) * 3);
  }
  return c;
});
let FA = 1, FH = 0;
function ringVert(o) {
  const d = Q.d; let n = Q.n++ * STRIDE;
  d[n++] = RP[o]; d[n++] = RP[o + 1]; d[n++] = RP[o + 2]; d[n++] = WU; d[n++] = WV; d[n++] = RC[o]; d[n++] = RC[o + 1]; d[n++] = RC[o + 2]; d[n++] = FA; d[n] = FH;
}
function finVert(x, y, z, c, lit, a) { vert(x, y, z, WU, WV, c[0] * lit, c[1] * lit, c[2] * lit, a, FH); }

function drawFish(me, x, y, Z, hx, hy, hz, phase, amp) {
  const S = FISH.schools[me.s], L = S.len * me.size, W_ = FISH.wave;
  let sx = hz, sz = -hx; const sl = Math.sqrt(sx * sx + sz * sz) || 1; sx /= sl; sz /= sl;       // to her right of the fish
  const ux = -hy * sz, uy = hx * sz - hz * sx, uz = hy * sx;                                  // up: s x h
  const fog = haze(Z), alpha = sm(1.0, 1.35, Z);
  if (alpha <= 0 || Q.n + 400 > MAXV) return;
  FA = alpha; FH = fog;
  const tall = L * (me.s === 1 ? .19 : me.s === 2 ? .18 : .13), thick = tall * .48;
  const lit = me.tone * (1 + .14 * Math.sin(x * 5 + Z * 4 + y * 3));
  const far = Z > 3.6, step = far ? 2 : 1;
  /* which flank we see; side-on, it alone covers the whole fish */
  const facing = (-sx * x - sz * Z) / Math.sqrt(x * x + Z * Z), seen = facing > 0 ? 1 : -1, both = Math.abs(facing) < .55;
  const C = COLS[me.s];
  for (let i = 0; i < 8; i++) {
    const a = AT[i], off = (W_.a0 + W_.a1 * a + W_.a2 * a * a) * .5 * amp * L * Math.sin(a * 6.283185 / W_.lambda - phase), fwd = (.5 - a) * L;
    const cx = x + hx * fwd + sx * off, cy = y + hy * fwd, cz = Z + hz * fwd + sz * off, j = i * 3;
    SP[j] = cx; SP[j + 1] = cy; SP[j + 2] = cz;
    for (let k = 0; k < 6; k++) {
      const rr = RING[k][0] * PROFILE[i] * thick, uu = RING[k][1] * PROFILE[i] * tall, o = (i * 6 + k) * 3;
      RP[o] = cx + sx * rr + ux * uu; RP[o + 1] = cy + uy * uu; RP[o + 2] = cz + sz * rr + uz * uu;
      RC[o] = C[o] * lit; RC[o + 1] = C[o + 1] * lit; RC[o + 2] = C[o + 2] * lit;
    }
  }
  const tx = SP[21], ty = SP[22], tz = SP[23];
  const at = a => (W_.a0 + W_.a1 * a + W_.a2 * a * a) * .5 * amp * L * Math.sin(a * 6.283185 / W_.lambda - phase);
  const swing = at(1.16) - at(.94), fin = S.fin;
  const tailFin = () => {
    const nx = tx - hx * L * .08 + sx * swing * .4, ny = ty - hy * L * .08, nz = tz - hz * L * .08 + sz * swing * .4;
    for (let u = -1; u <= 1; u += 2) {
      finVert(tx, ty, tz, fin, lit, .92 * alpha);
      finVert(tx - hx * L * .22 + sx * swing + ux * u * tall * 1.15, ty - hy * L * .22 + uy * u * tall * 1.15, tz - hz * L * .22 + sz * swing + uz * u * tall * 1.15, fin, lit, .92 * alpha);
      finVert(nx, ny, nz, fin, lit, .92 * alpha);
    }
  };
  const away = hz > 0;                       // swimming away from us: the tail is the near end
  if (!away) tailFin();
  if (!far) {                                // the fin along its back
    const h2 = PROFILE[2] * tall * .9, h5 = PROFILE[5] * tall * .9;
    finVert(SP[6] + ux * h2, SP[7] + uy * h2, SP[8] + uz * h2, fin, lit, .8 * alpha);
    finVert(SP[15] + ux * tall * .95, SP[16] + uy * tall * .95, SP[17] + uz * tall * .95, fin, lit, .8 * alpha);
    finVert(SP[15] + ux * h5, SP[16] + uy * h5, SP[17] + uz * h5, fin, lit, .8 * alpha);
  }
  const first = both ? 0 : 1;
  for (let n = 0; n < 7; n += step) {
    const i = away ? (far ? 6 - n : 6 - n) : n;
    const i0 = far ? i & ~1 : i, j = Math.min(7, i0 + step);
    for (let half = first; half < 2; half++) {                        // the hidden flank goes down first
      const side = half ? seen : -seen;
      for (let m = 0; m < 3; m++) {
        const k = side > 0 ? m : m + 3, k1 = (k + 1) % 6;
        const a = (i0 * 6 + k) * 3, b = (i0 * 6 + k1) * 3, c = (j * 6 + k) * 3, d = (j * 6 + k1) * 3;
        ringVert(a); ringVert(b); ringVert(c); ringVert(c); ringVert(b); ringVert(d);
      }
    }
  }
  if (away) tailFin();
  if (!far) {                                 // the eye on the flank we see
    const ex = SP[3] + sx * seen * thick * .56 + hx * L * .015, ey = SP[4] + tall * .12, ez = SP[5] + sz * seen * thick * .56;
    dot(ex, ey, ez - .002, L * .045, EYE, alpha, fog);
  }
}
const EYE = [.02, .04, .06];

function fishItems(w, items) {
  const t = w.mix;
  for (const me of w.fish) {
    const a = me.prev, x = lerp(a.p[0], me.p[0], t), y = lerp(a.p[1], me.p[1], t), Z = lerp(a.p[2], me.p[2], t);
    if (Z < 1 || Z > ZFAR || Math.abs(x) > Z * ASP / 2 + .25) continue;
    items.push([Z, () => drawFish(me, x, y, Z, lerp(a.h[0], me.h[0], t), lerp(a.h[1], me.h[1], t), lerp(a.h[2], me.h[2], t), lerp(a.phase, me.phase, t), lerp(a.amp, me.amp, t))]);
  }
}
