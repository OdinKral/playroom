/* Her diving gear, one set: two brass cylinders on her back in leather straps, the yellow hose, the brass collar ring
   and a clear glass helmet, with a few bubbles now and then. Everything is placed in the rows and columns of her
   picture and carried by the coat's own map, so it rides her torso. */
'use strict';
const HELMET = { col: 172, row: 61, r: 76, ring: { row: 122, rx: 51, ry: 13, thick: 10 } };
const TANK = { col: 172, top: 204, width: 94, straps: [.31, .80] };     // picture px; straps: share of its height
const BREATH = 4.6;                                                    // seconds between bubbles

const GLASS_VS = `attribute vec2 q; attribute vec2 l; varying vec2 v; void main(){ v=l; gl_Position=vec4(q.x/${f(ASP)}*2.-1., 1.-q.y*2., 0., 1.); }`;
/* the bubble from behind: a faint tint over what is behind it, then the light on the glass. Nothing is copied from
   the screen: that stalls an older chip. */
const GLASS_FS = `precision highp float; varying vec2 v; uniform float travel, clock;
void main(){
  float r = length(v);
  if (r > 1.) discard;
  float edge = 1. - smoothstep(.985, 1., r);
  float tint = .035;                                                               // how much red the glass takes
  vec3 col = vec3(.06, .25, .27)*pow(r, 4.)*.30*(1. + .35*v.y);                    // the sea, caught round the edge
  float up = smoothstep(.35, -.75, v.y);
  float ray = pow(.5 + .5*sin((v.x*.85 + v.y*.30)*8. + travel*1.7 + sin(clock*.37)*1.6), 10.);
  float ray2 = pow(.5 + .5*sin((v.x*.95 - v.y*.20)*13. - travel*1.1 + clock*.23), 14.);
  col += vec3(.45, .95, .88)*(ray*.17 + ray2*.10)*up*smoothstep(.30, .95, r);      // light rays sliding over it
  float rim = smoothstep(.955, .978, r)*(1. - smoothstep(.980, .998, r));
  col += vec3(.86, .94, .92)*rim*(.24 + .42*max(0., dot(v/r, vec2(-.55, -.83))));
  vec2 w = v - vec2(-.50, -.52);                                                   // a soft window of light, upper left
  w = vec2(.766*w.x - .643*w.y, .643*w.x + .766*w.y);
  col += vec3(.85, .97, 1.)*.34*(1. - smoothstep(.35, 1., length(w/vec2(.26, .10))));
  col += vec3(.9, 1., 1.)*.45*(1. - smoothstep(.2, 1., length((v - vec2(-.64, -.33))/.045)));
  float low = smoothstep(.80, .90, r)*(1. - smoothstep(.91, .95, r))*smoothstep(.55, .95, dot(v/r, vec2(.72, .69)));
  col += vec3(.55, .85, .82)*low*.30;
  gl_FragColor = vec4(col*edge, (tint + .09*pow(r, 4.))*edge);
}`;

function initGear() { G.glass = program(GLASS_VS, GLASS_FS); G.gbuf = G.gl.createBuffer(); }

/* a place in her picture -> metres at her depth */
const onHer = (coat, col, row, Z) => { const s = coat(col, row); return [(s[0] - CX) * Z, H - (s[1] - HZ) * Z, Z]; };
/* a flat polygon given in her picture's columns and rows */
function patchHer(coat, pts, col, alpha) {
  const at = pts.map(p => onHer(coat, p[0], p[1], Z0));
  for (let i = 1; i < at.length - 1; i++) tri(at[0], at[i], at[i + 1], col, col, col, alpha, 0);
}
/* a line through picture points with a width in picture px */
function cord(coat, pts, width, col, alpha, dx, dy) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * width / 2, ny = (bx - ax) / l * width / 2;
    const x = dx || 0, y = dy || 0;
    patchHer(coat, [[ax + nx + x, ay + ny + y], [bx + nx + x, by + ny + y], [bx - nx + x, by - ny + y], [ax - nx + x, ay - ny + y]], col, alpha);
  }
}
const curve = (a, b, c, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; });
function hose(coat, a, b, c) {
  const pts = curve(a, b, c, 12);
  cord(coat, pts, 10, [.02, .05, .05], .30, 3, 5);
  cord(coat, pts, 9, [.22, .27, .12], 1);
  cord(coat, pts, 5.5, [.38, .47, .24], 1, 0, -.8);
  cord(coat, pts, 1.8, [.56, .68, .42], .85, -.4, -2.2);
}

function drawTanks(coat, P, clock) {
  const t = CELL.tanks, tall = TANK.width * (t[3] - t[1]) / (t[2] - t[0]);
  const sway = 1.3 * Math.sin(2 * Math.PI * (P.phase - .17)) + .4 * Math.sin(clock * 1.1);      // a tiny lag at the bottom
  const L = TANK.col - TANK.width / 2, R_ = TANK.col + TANK.width / 2, T = TANK.top, B = T + tall;
  const pic = (dx, dy, col, alpha) => quad(onHer(coat, L + dx, T + dy, Z0), onHer(coat, R_ + dx, T + dy, Z0),
    onHer(coat, L + dx + sway, B + dy, Z0), onHer(coat, R_ + dx + sway, B + dy, Z0), 'tanks', col, alpha, 0);
  pic(7, 8, [0, 0, 0], .30); pic(3, 4, [0, 0, 0], .28);                                            // their shadow on the coat
  /* harness: leather from under the yoke to the upper band, and round her waist at the lower one */
  const up = T + tall * TANK.straps[0], low = T + tall * TANK.straps[1], leather = [.17, .09, .05], stitch = [.36, .22, .12];
  for (const s of [-1, 1]) {
    const from = [TANK.col + s * 47, 193], to = [TANK.col + s * 34, up];
    cord(coat, [from, to], 9, [0, 0, 0], .28, 3, 4);
    cord(coat, [from, to], 8, leather, 1); cord(coat, [from, to], 1.2, stitch, .8, -s * 2.4, 0);
    const side = [TANK.col + s * 66, low - 2], near = [TANK.col + s * 36, low];
    cord(coat, [near, side], 11, [0, 0, 0], .26, 0, 4);
    cord(coat, [near, side], 9, leather, 1); cord(coat, [near, side], 1.2, stitch, .8, 0, -2.8);
  }
  pic(0, 0, [.74, .88, .86], 1);
  /* water light sliding up over the metal, and the lantern's warmth on the near cylinder */
  for (let i = 0; i < 6; i++) {
    const u = frac(clock * .09 + i * .37), col = TANK.col + (i & 1 ? 1 : -1) * TANK.width * (.22 + .07 * Math.sin(i * 2.1 + clock * .5));
    const p = onHer(coat, col, B - 20 - u * (tall - 45), Z0);
    dot(p[0], p[1], p[2], .030, [.62, .98, .90], .20 * Math.sin(Math.PI * u), 0);
  }
  const lamp = onHer(coat, TANK.col + TANK.width * .34, T + tall * .7, Z0);
  dot(lamp[0], lamp[1], lamp[2], .075, [1, .68, .28], .20, 0);
}

function drawHoses(coat) {
  hose(coat, [112, 213], [128, 236], [151, 213]);       // from the fitting on her shoulder down to the left valve
  hose(coat, [113, 148], [104, 128], [124, 124]);       // and up into the collar ring
}

/* the brass ring the glass sits in: we see its near half */
function drawRing(coat) {
  const C = HELMET.ring, n = 28;
  const at = (i, off, grow) => { const a = -.12 + (Math.PI + .24) * i / n; return [HELMET.col + (C.rx + grow) * Math.cos(a), C.row + C.ry * Math.sin(a) + off]; };
  const band = (o0, o1, c0, c1, alpha, grow) => {
    for (let i = 0; i < n; i++) {
      const lit = k => { const a = Math.PI * k / n; return .80 + .28 * Math.max(0, Math.cos(a - 2.1)) + .14 * Math.max(0, Math.cos(a - .6)); };
      const p = onHer(coat, ...at(i, o0, grow), Z0), q = onHer(coat, ...at(i + 1, o0, grow), Z0), r = onHer(coat, ...at(i, o1, grow), Z0), s = onHer(coat, ...at(i + 1, o1, grow), Z0);
      const m = (c, k) => [c[0] * .72 * lit(k), c[1] * .92 * lit(k), c[2] * .95 * lit(k)];
      tri(p, q, r, m(c0, i), m(c0, i + 1), m(c1, i), alpha, 0); tri(r, q, s, m(c1, i), m(c0, i + 1), m(c1, i + 1), alpha, 0);
    }
  };
  band(C.thick - 1, C.thick + 6, [0, 0, 0], [0, 0, 0], .30, 2);                     // its shadow on the coat
  band(-1, 2.5, [.26, .20, .08], [.70, .58, .26], 1, 0);
  band(2.5, 6.5, [.70, .58, .26], [.42, .33, .13], 1, 0);
  band(6.5, C.thick, [.42, .33, .13], [.16, .12, .05], 1, 0);
  band(.4, 1.8, [.95, .95, .70], [.95, .95, .70], .65, 0);
  for (let i = 3; i <= n - 3; i += 5.5) { const p = onHer(coat, ...at(i, 5.4, .3), Z0); dot(p[0], p[1], p[2], .0085, [.66, .74, .46], 1, 0); }
}

/* the glass itself */
function drawGlass(coat, P, w) {
  const gl = G.gl, g = G.glass, c = coat(HELMET.col, HELMET.row), r = HELMET.r * P.s;
  flush();
  gl.useProgram(g.p);
  const quadData = [];
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) quadData.push(c[0] + u * r, c[1] + v * r, u, v);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.gbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(quadData), gl.STREAM_DRAW);
  for (const [k, o] of [['q', 0], ['l', 8]]) { gl.enableVertexAttribArray(g.a(k)); gl.vertexAttribPointer(g.a(k), 2, gl.FLOAT, false, 16, o); }
  gl.uniform1f(g.u.travel, w.travel); gl.uniform1f(g.u.clock, w.clock);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  for (const k of ['q', 'l']) gl.disableVertexAttribArray(g.a(k));
}

/* a slow breath out: a few bubbles leave the collar, rise wobbling, grow, and fall a little behind as she walks on */
function drawBubbles(coat, w) {
  const now = Math.floor(w.clock / BREATH);
  for (let n = now; n >= now - 1 && n >= 0; n--) {
    const count = 3 + Math.floor(hash(n, 8, 1) * 4), side = hash(n, 8, 2) < .65 ? -1 : 1;
    const from = onHer(coat, HELMET.col + side * HELMET.ring.rx, HELMET.ring.row + 2, Z0);
    for (let k = 0; k < count; k++) {
      const h = j => hash(n, k + 1, j), age = w.clock - n * BREATH - .3 - k * .16 - .1 * h(3);
      if (age < 0 || age > 3.6) continue;
      const rise = .30 * age + .05 * age * age, wob = (.012 + .012 * age) * Math.sin(age * (5 + 3 * h(4)) + 6.283 * h(5));
      const X = from[0] + side * (.05 * Math.min(1, age) + .03 * h(6)) + wob, Y = from[1] + rise, Z = from[2] - .02 - .10 * age * w.pace;
      const r = (.007 + .010 * h(7)) * (1 + .45 * age), a = sm(0, .15, age) * sm(3.6, 2.4, age);
      dot(X, Y, Z, r * 1.25, [.55, .85, .85], .16 * a, 0);
      for (let i = 0; i < 10; i++) {                                        // a thin skin, brightest at the top
        const t0 = i / 10 * 6.283, t1 = (i + 1) / 10 * 6.283, lit = .45 + .45 * Math.max(0, Math.sin(t0 + .5));
        const p = (t, s) => [X + Math.cos(t) * r * s, Y + Math.sin(t) * r * s, Z], c = [.82, .97, .97];
        tri(p(t0, 1), p(t1, 1), p(t0, .74), c, c, c, a * lit, 0); tri(p(t0, .74), p(t1, 1), p(t1, .74), c, c, c, a * lit, 0);
      }
      dot(X - r * .35, Y + r * .38, Z, r * .42, [1, 1, 1], .9 * a, 0);
    }
  }
}
