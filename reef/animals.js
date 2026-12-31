/* The few single animals: a turtle, a spotted ray and jellyfish. Every one is a pure function of time and travel.
   Each is a real shape in metres: flippers rotate at the shoulder, the ray's wings carry a wave, the bell contracts. */
'use strict';
/* where each is relative to her: [X, Y, depth ahead of her]. The paths never cross the column she walks in. */
const turtlePath = t => [1.0 + .25 * Math.sin(t * .11), .74 + .14 * Math.sin(t * .19 + 1), 1.5 + 1.7 * Math.sin(t * .083 + .1)];
const rayPath = t => [-1.05 + .25 * Math.sin(t * .09 + 1), .34 + .08 * Math.sin(t * .21), 1.1 + 1.6 * Math.sin(t * .071 + .6)];
const JELLY = { gap: 2.6, n: 5 };

function jellyAt(k, clock) {
  const h = i => hash(k, 11, i), side = k & 1 ? 1 : -1, beat = clock * (1.0 + .35 * h(4)) + h(5) * 6.283;
  return {
    k, W: k * JELLY.gap + h(2) * 1.2,
    X: side * (1.25 + 1.0 * h(1)) + .12 * Math.sin(clock * .13 + k),
    Y: 1.25 + .9 * h(3) + .14 * Math.sin(clock * .17 + k * 2) - .03 * Math.cos(beat),
    R: .12 + .08 * h(6), beat,
  };
}
function eachJelly(travel, clock, fn) {
  const first = Math.floor((travel + .8) / JELLY.gap);
  for (let k = first; k < first + JELLY.n; k++) fn(jellyAt(k, clock));
}
/* what the fish must go round */
function animalSpheres(travel, clock) {
  const out = [], put = (p, r) => out.push([p[0], p[1], travel + Z0 + p[2], r]);
  put(turtlePath(clock), .42); put(rayPath(clock), .45);
  eachJelly(travel, clock, j => out.push([j.X, j.Y - j.R, j.W, j.R * 1.5]));
  return out;
}

/* heading in the water: the path's own motion plus her walking, smoothed so it never snaps */
function headingOf(path, t, pace) {
  const a = path(t - .2), b = path(t + .2);
  let x = (b[0] - a[0]) / .4, y = (b[1] - a[1]) / .4, z = (b[2] - a[2]) / .4 + V * pace;
  z += .18;                                   // a little way of its own even when she stands
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}
/* an animal's own axes: fwd, right, up -> world */
function frameAt(C, h0, roll, pitch) {
  const py = clamp(h0[1] + (pitch || 0), -.7, .7), pk = Math.sqrt(1 - py * py) / (Math.hypot(h0[0], h0[2]) || 1), h = [h0[0] * pk, py, h0[2] * pk];
  let sx = h[2], sz = -h[0]; const l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l;
  const ux = -h[1] * sz, uy = h[0] * sz - h[2] * sx, uz = h[1] * sx, c = Math.cos(roll), n = Math.sin(roll);
  const rx = sx * c + ux * n, ry = uy * n, rz = sz * c + uz * n, vx = ux * c - sx * n, vy = uy * c, vz = uz * c - sz * n;
  return (f_, r, u) => [C[0] + h[0] * f_ + rx * r + vx * u, C[1] + h[1] * f_ + ry * r + vy * u, C[2] + h[2] * f_ + rz * r + vz * u];
}
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* The turtle and the ray: a picture of each, seen from above (art, src/), laid on geometry that moves.
   Points are in picture coordinates, 0..1, head at the top. */
function paintSkin(list, name, tint, alpha, fog) {
  const t = CELL[name];
  list.sort((a, b) => (b[0].p[2] + b[1].p[2] + b[2].p[2]) - (a[0].p[2] + a[1].p[2] + a[2].p[2]));
  for (const tr of list) for (const q of tr) vert(q.p[0], q.p[1], q.p[2], lerp(t[0], t[2], q.u), lerp(t[1], t[3], q.v), tint[0], tint[1], tint[2], alpha, fog);
}
/* an outline filled in rings from a middle point, so the inside can bend and dome */
function patch(list, outline, mid, rings, place) {
  const n = outline.length;
  const at = (i, k) => { const q = outline[i % n], u = lerp(mid[0], q[0], k / rings), v = lerp(mid[1], q[1], k / rings); return { p: place(u, v), u, v }; };
  for (let i = 0; i < n; i++) for (let k = 0; k < rings; k++) {
    list.push([at(i, k), at(i, k + 1), at(i + 1, k + 1)]);
    if (k) list.push([at(i, k), at(i + 1, k + 1), at(i + 1, k)]);
  }
}

const TURTLE = {
  size: 1.2,                                    // metres across the whole picture
  body: [[.50, .16], [.535, .175], [.54, .25], [.545, .305], [.60, .34], [.65, .40], [.685, .47], [.685, .55], [.66, .64], [.61, .72], [.55, .775], [.515, .825],
    [.485, .825], [.45, .775], [.39, .72], [.34, .64], [.315, .55], [.315, .47], [.35, .40], [.40, .34], [.455, .305], [.46, .25], [.465, .175]],
  fore: { root: [.385, .355], line: [[.43, .46], [.355, .395], [.35, .36], [.33, .345], [.28, .315], [.20, .305], [.115, .30], [.105, .275], [.15, .25], [.23, .23], [.31, .245], [.375, .28], [.41, .31], [.46, .36]] },
  hind: { root: [.415, .73], line: [[.39, .70], [.435, .74], [.43, .79], [.39, .835], [.36, .87], [.33, .86], [.325, .82], [.35, .77]] },
};

function drawTurtle(C, h, clock, fog, alpha) {
  const at = frameAt(C, h, -.30 + .10 * Math.sin(clock * .4), .34), S = TURTLE.size, beat = clock * 1.3, tint = [.82, .94, .96];
  const flat = (u, v) => [(u - .5) * S, (.5 - v) * S];          // -> (right, forward)
  const domeAt = (r, f_) => Math.sqrt(Math.max(0, 1 - (r / .23) ** 2 - ((f_ + .055) / .36) ** 2)) * .13;
  const legs = [];
  for (const [part, lift0, sweep0] of [[TURTLE.hind, .22, .18], [TURTLE.fore, .48, .34]]) for (const side of [-1, 1]) {
    const fore = part === TURTLE.fore, mirror = u => side < 0 ? u : 1 - u;
    const line = part.line.map(q => [mirror(q[0]), q[1]]), root = [mirror(part.root[0]), part.root[1]];
    const [r0, f0] = flat(root[0], root[1]), lift = Math.sin(beat - (fore ? 0 : 1.6)) * lift0, sweep = Math.cos(beat - (fore ? 0 : 1.6)) * sweep0;
    patch(legs, line, root, 3, (u, v) => {
      const [r, f_] = flat(u, v), dr = r - r0, df = f_ - f0, far = Math.min(1, Math.hypot(dr, df) / (fore ? .34 : .17));
      const turn = -side * sweep * (.4 + .6 * far), bend = lift * (.45 + .55 * far), c = Math.cos(turn), n = Math.sin(turn);
      const rr = dr * c - df * n, ff = dr * n + df * c;
      return at(f0 + ff, r0 + rr * Math.cos(bend), Math.abs(rr) * Math.sin(bend) + domeAt(r0, f0) * (1 - .8 * far));
    });
  }
  const shell = [];
  patch(shell, TURTLE.body, [.5, .545], 5, (u, v) => {
    const [r, f_] = flat(u, v);
    return at(f_, r, domeAt(r, f_) + .035 * sm(.22, .34, f_));            // the head held a little up
  });
  paintSkin(legs, 'turtle', tint, alpha, fog);
  paintSkin(shell, 'turtle', tint, alpha, fog);
}

function drawRay(C, h, clock, fog, alpha) {
  const at = frameAt(C, h, .22 + .08 * Math.sin(clock * .33), .30), beat = clock * 1.1, S = 1.24, list = [];
  const place = (u, v) => {
    const r = (u - .5) * S, f_ = (.42 - v) * S, s = Math.min(1, Math.abs(u - .5) / .44);
    const wave = Math.sin(beat - s * 2.2 + f_ * 3) * Math.pow(s, 1.5) * .17;                        // runs from shoulder to tip
    const dome = Math.max(0, 1 - s * 3.2) * .07 * Math.sin(Math.PI * clamp((v - .14) / .55, 0, 1));
    const tail = v > .66 ? .016 * Math.sin(beat * .7 - (v - .66) * 16) * (v - .66) / .3 : 0;
    return at(f_, r, wave + dome + tail);
  };
  const nu = 24, nv = 24, pt = (i, j) => { const u = .04 + .92 * i / nu, v = .13 + .84 * j / nv; return { p: place(u, v), u, v }; };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) list.push([pt(i, j), pt(i + 1, j), pt(i, j + 1)], [pt(i, j + 1), pt(i + 1, j), pt(i + 1, j + 1)]);
  paintSkin(list, 'ray', [.86, .98, 1.0], alpha, fog);
}

function drawJelly(j, Z, clock) {
  const fog = haze(Z) * .8, a = sm(.9, 1.5, Z) * sm(12, 9, Z);
  if (a <= 0) return;
  const squeeze = Math.pow(.5 + .5 * Math.sin(j.beat), 1.6);          // quick in, slow out
  const R = j.R * (1 - .22 * squeeze), tall = j.R * (.62 + .28 * squeeze), C = [j.X, j.Y, Z];
  const warm = [1.0, .72, .55], rim = [1.0, .50, .62];
  dot(j.X, j.Y, Z + .02, j.R * 2.6, [.95, .62, .46], .20 * a, fog);
  const ring = (n, k) => { const t = k / 16 * 6.283; return [C[0] + Math.cos(t) * n, Math.sin(t) * n]; };
  const ribbon = (ang, long, wide, col, al) => {
    let px = C[0] + Math.cos(ang) * R * .8, py = C[1] - tall * .1, pz = Z + Math.sin(ang) * R * .8;
    for (let i = 1; i <= 12; i++) {
      const u = i / 12, wave = Math.sin(j.beat - u * 5 + ang * 2) * j.R * .35 * u;
      const nx = C[0] + Math.cos(ang) * R * (.8 - .35 * u) + wave, ny = C[1] - long * u, nz = Z + Math.sin(ang) * R * (.8 - .35 * u);
      const w0 = wide * (1 - (i - 1) / 13), w1 = wide * (1 - u * 12 / 13);
      tri([px - w0, py, pz], [px + w0, py, pz], [nx - w1, ny, nz], col, col, col, al * a * (1 - u * .6), fog);
      tri([nx - w1, ny, nz], [px + w0, py, pz], [nx + w1, ny, nz], col, col, col, al * a * (1 - u * .6), fog);
      px = nx; py = ny; pz = nz;
    }
  };
  for (let i = 0; i < 9; i++) ribbon(i / 9 * 6.283, j.R * (3.6 + hash(j.k, i, 3) * 1.6), .0045, warm, .55);
  for (let i = 0; i < 4; i++) ribbon(i / 4 * 6.283 + .4, j.R * 2.2, j.R * .11, rim, .38);
  /* the bell: rings of a dome, lower edge scalloped */
  const layers = 6;
  for (const sideSign of [1, -1]) for (let i = 0; i < layers; i++) {
    const row = v => { const th = v * Math.PI * .52; return [R * Math.sin(th) * (v > .9 ? 1 - .05 * squeeze : 1), tall * Math.cos(th)]; };
    const [r0, y0] = row(i / layers), [r1, y1] = row((i + 1) / layers);
    for (let k = 0; k < 16; k++) {
      const mid = Math.sin((k + .5) / 16 * 6.283);
      if ((mid > 0) !== (sideSign > 0)) continue;                     // far half first
      const [ax, az] = ring(r0, k), [bx, bz] = ring(r0, k + 1), [cx_, cz] = ring(r1, k), [dx_, dz] = ring(r1, k + 1);
      const col = mixc([1, .88, .76], k % 2 ? rim : warm, i / layers);
      const al = a * (.30 + .30 * (i / layers) ** 2 + (i === 0 ? .12 : 0));
      tri([ax, C[1] + y0, Z + az], [bx, C[1] + y0, Z + bz], [cx_, C[1] + y1, Z + cz], col, col, col, al, fog);
      tri([cx_, C[1] + y1, Z + cz], [bx, C[1] + y0, Z + bz], [dx_, C[1] + y1, Z + dz], col, col, col, al, fog);
    }
  }
}

function animalItems(w, items) {
  const { travel, clock, pace } = w;
  for (const [path, draw] of [[turtlePath, drawTurtle], [rayPath, drawRay]]) {
    const p = path(clock), Z = Z0 + p[2];
    items.push([Z, () => draw([p[0], p[1], Z], headingOf(path, clock, pace), clock, haze(Z) * .85, 1)]);
  }
  eachJelly(travel, clock, j => { const Z = j.W - travel; if (Z > .9 && Z < 12) items.push([Z, () => drawJelly(j, Z, clock)]); });
}
