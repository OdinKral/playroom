/* Her, jointed. Cut into boot and shin for each leg, and the long coat with her arms and head. Hip and foot come from
   the gait; the knee is solved from them (two bones). Boots and shins ride their bones. The coat is cloth: it hangs
   from shoulders that ride her hips, and each side of the skirt is carried by the thigh under it, so it is pushed out
   behind a trailing leg, falls slack over a forward one, and drifts in the water. Her lantern swings from her hand. */
'use strict';
const THIGH = .425, SHIN = .42, ANKLE = .077;       // metres
const ROW = { hip: 430, knee: 645, ankle: 850, cuff: 772, belt: 340, hem: 700 };    // rows of her picture (900 tall)
const HAND = [301, 488];                            // where the right hand closes, in her picture
const NX = 36, NY = 64;

const HER_VS = `attribute vec2 q; attribute vec2 uv; attribute float sh; varying vec2 v; varying vec2 p; varying float s;
void main(){ v=uv; p=q; s=sh; gl_Position=vec4(q.x/${f(ASP)}*2.-1., 1.-q.y*2., 0., 1.); }`;
const HER_FS = `precision highp float; varying vec2 v; varying vec2 p; varying float s; uniform sampler2D her;
uniform float travel, clock, hasHead; uniform vec4 look; uniform vec3 hair; uniform vec2 lamp;
const vec2 PX = vec2(346., 900.);
${WATER}
/* half width of her head and neck at a row of her picture */
float girth(float r){ return r < 24. ? mix(12., 30., clamp((r-8.)/16., 0., 1.)) : r < 60. ? mix(30., 47., (r-24.)/36.) : r < 96. ? mix(47., 37., (r-60.)/36.) : mix(37., 26.5, clamp((r-96.)/8., 0., 1.)); }
/* the top edge of her collar (dx from the middle of her neck); the hose and brass at the sides stay below it */
float collarAt(float dx){ return min(118. + dx*dx*.012, 131.); }
/* The head turns on a neck whose foot never leaves the collar: movement grows from nothing there to whole at the
   skull, which turns by its own surface going round. The collar is drawn over the neck, so no gap can open. */
vec4 headed(vec2 uv){
  vec2 q = uv*PX; float dx = q.x - 172., edge = collarAt(dx);
  float inside = step(abs(dx), 52.);
  vec4 body = texture2D(her, uv)*(1. - inside*(1. - smoothstep(edge - .8, edge + .8, q.y)));
  if (q.y > edge + 6. || abs(dx) > 64.) return body;
  float w = 1. - smoothstep(96., 119., q.y);                            // 0 at the collar, 1 from the skull up
  float a = look.y*w, ct = cos(a), st = sin(a);
  vec2 n = q - vec2(172., 112.);
  n = vec2(ct*n.x + st*n.y, -st*n.x + ct*n.y);
  n.y += w*(8. - look.z);                                               // she holds her head up, clear of the collar
  float low = smoothstep(30., 100., n.y + 112.);
  n.x -= w*((1.-low*.5)*(hair.z*sin(look.w*1.3 + n.y*.08)) + low*hair.x);    // loose strands drift
  float R = girth(n.y + 112.), k = n.x/R;
  float x = n.x + R*look.x*w*max(0., 1. - k*k);
  vec2 from = vec2(x + 172., min(n.y + 112., collarAt(x) - 1.5));       // behind the collar the neck carries on down
  vec4 h = texture2D(her, from/PX)*step(abs(x), 52.)*(1. - smoothstep(edge + 2., edge + 5., q.y));
  h.rgb *= 1. - .34*smoothstep(edge - 8., edge + .5, q.y)*(1. - w);     // the collar's soft shadow on her neck
  return body + h*(1. - body.a);
}
void main(){
  vec4 c = hasHead > .5 ? headed(v) : texture2D(her, v);
  float X = (p.x - ${f(CX)})*${f(Z0)}, Y = ${f(H)} - (p.y - ${f(HZ)})*${f(Z0)};
  vec3 col = c.rgb*s*vec3(.66,.88,.92);                                   // blue water, textures premultiplied
  float up = smoothstep(.55, 1.75, Y);
  col *= .84 + .24*up;
  col += c.rgb*vec3(.42,.55,.40)*caustic(vec2(X, ${f(Z0)} + travel + Y*.6), clock)*up;
  float near = exp(-dot(p - lamp, p - lamp)*${f(Z0 * Z0)}*7.);
  col += c.rgb*vec3(.75,.46,.14)*near;                                     // lamp light on the coat
  col = mix(col, water(p.y)*c.a, .07);
  gl_FragColor = vec4(col, c.a);
}`;

function initHer() {
  const gl = G.gl, ix = [];
  G.hv = new Float32Array((NX + 1) * (NY + 1) * 5);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  G.ni = ix.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
}

/* where a foot is (sole under the ankle) at walk time tw, leg offset 0 or .5 of the cycle */
function footAt(tw, off) {
  const p = frac(tw / TC + off);
  if (p < STANCE) {
    const u = p / STANCE, rise = sm(.76, 1, u);
    return { p, Z: Z0 + HALF - 2 * HALF * u, Y: .05 * rise, lift: rise * .5, down: u < .76 };
  }
  const v = (p - STANCE) / (1 - STANCE), e = v * v * (3 - 2 * v), air = Math.sin(Math.PI * Math.pow(v, .8));
  return { p, Z: Z0 - HALF + 2 * HALF * e, Y: .05 * (1 - sm(0, .5, v)) + .10 * air, lift: Math.max(.5 * (1 - v * 2), air), down: false };
}

/* the whole skeleton at walk time tw */
function pose(her, tw) {
  const s = SIZE / her.h, top = FOOT - SIZE + her.pad;
  const worldX = col => (col - her.mid) * s * Z0;
  const phase = frac(tw / TC), weight = Math.cos(2 * Math.PI * (phase - .3));
  const sway = -.022 * weight;
  const legs = [0, 1].map(i => {
    const foot = footAt(tw, i * .5), ax = her.ax[i], side = i ? 1 : -1;
    return { ax, side, foot, footX: worldX(ax.boot), hipX: worldX(ax.hip) + sway, tilt: -side * .014 * weight, ankleY: foot.Y + ANKLE };
  });
  const rest = H - (top + ROW.hip * s - HZ) * Z0;
  let hipY = rest + .004;
  const reach = legs.map(l => { const dz = l.foot.Z - Z0, dx = l.footX - l.hipX; return l.ankleY + Math.sqrt(Math.max(.2, (THIGH + SHIN - .006) ** 2 - dz * dz - dx * dx)) - l.tilt; });
  for (const r of reach) { const k = .025, h = clamp(.5 + .5 * (r - hipY) / k, 0, 1); hipY = lerp(r, hipY, h) - k * h * (1 - h); }
  for (const l of legs) {
    l.hip = [l.hipX, hipY + l.tilt, Z0];
    l.ankle = [l.footX, l.ankleY, l.foot.Z];
    const dx = l.ankle[0] - l.hip[0], dy = l.ankle[1] - l.hip[1], dz = l.ankle[2] - l.hip[2];
    const D = clamp(Math.hypot(dx, dy, dz), .25, THIGH + SHIN - .001);
    const a = Math.acos(clamp((THIGH * THIGH + D * D - SHIN * SHIN) / (2 * THIGH * D), -1, 1));
    const b = Math.atan2(dz, -dy) + a;
    l.knee = [l.hip[0] + dx * THIGH / D, l.hip[1] - Math.cos(b) * THIGH, l.hip[2] + Math.sin(b) * THIGH];
  }
  return { legs, sway, hipY, rest, weight, phase, s, top };
}

function mesh(her, map) {
  const M = G.hv;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const u = i / NX, v = j / NY, k = (j * (NX + 1) + i) * 5, o = map(u * her.w, v * her.h);
    M[k] = o[0]; M[k + 1] = o[1]; M[k + 2] = u; M[k + 3] = v; M[k + 4] = o[2];
  }
}
function boneMap(P, a, b, shade) {
  return (col, row) => {
    const t = (row - a.row) / (b.row - a.row), k = lerp(a.near, b.near, clamp(t, 0, 1));
    return [lerp(a.at[0], b.at[0], t) + (col - lerp(a.col, b.col, t)) * P.s * k, lerp(a.at[1], b.at[1], t), shade];
  };
}
const joint = (col, row, X) => ({ col, row, at: proj(X[0], X[1], X[2]), near: Z0 / X[2] });

/* shin and boot of one leg as maps from her picture to the screen */
function legMaps(her, P, l) {
  const knee = joint(l.ax.knee, ROW.knee, l.knee), ankle = joint(l.ax.boot, ROW.ankle, l.ankle);
  const ct = (ROW.cuff - ROW.knee) / (ROW.ankle - ROW.knee);
  const cuff = { col: lerp(knee.col, ankle.col, ct), row: ROW.cuff, near: lerp(knee.near, ankle.near, ct), at: [lerp(knee.at[0], ankle.at[0], ct), lerp(knee.at[1], ankle.at[1], ct)] };
  const soleRow = (FOOT - P.top) / P.s;
  const sole = joint(l.ax.boot, soleRow, [l.footX, l.foot.Y, l.foot.Z]);
  const tipped = 1 - .14 * clamp((l.knee[2] - l.ankle[2]) / SHIN, 0, 1);
  return { shin: boneMap(P, knee, ankle, tipped * .9), boot: boneMap(P, cuff, sole, tipped), soleRow };
}

/* the coat: a rigid top that rides the hips, and a skirt that the legs push and the water drags */
function coatMap(her, P, clock, go) {
  const dx = P.sway / Z0 * .8, dy = (P.rest - P.hipY) / Z0, roll = .022 * P.weight;
  const cc = her.mid, cr = 430, ox = CX + (cc - her.mid) * P.s, oy = P.top + cr * P.s, c = Math.cos(roll), n = Math.sin(roll);
  /* per side: how far its knee is ahead (+) or behind (-) of her hips, and how far it has swung sideways */
  const push = P.legs.map(l => ({ dz: l.knee[2] - Z0, x: (l.knee[0] - l.hip[0]) / Z0 }));
  const swing = Math.sin(2 * Math.PI * (P.phase + .05));
  return (col, row) => {
    const out = col - her.mid, side = sm(-55, 55, out), arm = sm(92, 125, Math.abs(out)) * sm(230, 430, row);
    const w = sm(ROW.belt + 30, ROW.hem, row) * (1 - arm), w2 = w * w;
    const dz = lerp(push[0].dz, push[1].dz, side), kx = lerp(push[0].x, push[1].x, side);
    const back = Math.max(0, -dz), ahead = Math.max(0, dz);
    const flare = 1 + w * (back * .34 - ahead * .10 + .025 * go);
    const x = out * P.s * flare, y = (row - cr) * P.s;
    let X = ox + dx + x * c - y * n, Y = oy + dy + x * n + y * c;
    X += kx * w * .9 + .0042 * w2 * Math.sin(clock * 1.5 + row * .021 + col * .035);
    Y += back * .040 * w - ahead * .016 * w + .0030 * w2 * Math.sin(clock * 1.9 + col * .05) - .004 * go * w2;
    Y += arm * .010 * swing * (out < 0 ? 1 : -1) * sm(230, 470, row);
    const fold = Math.sin(col * .085 + Math.sin(row * .012 + clock * .8) * 1.4 + dz * 5);
    const shade = 1 + w * (back * .50 - ahead * .42 + .07 * fold) - w * .10 * Math.exp(-((out / 16) ** 2)) * (back + ahead) * 3;
    return [X, Y, shade];
  };
}

/* She is exploring: now and then something passing has her eye. She turns to it, rests there, following it, and
   comes back to the path. Things to see give [across, depth beyond her] at a moment; she takes them in turn. */
const SIGHTS = [
  t => [turtlePath(t)[0], turtlePath(t)[2]],
  t => { const p = FISH.schools[0].path(t); return [p[0], p[2]]; },
  t => [rayPath(t)[0], rayPath(t)[2]],
  t => { const p = FISH.schools[1].path(t); return [p[0], p[2]]; },
  t => { const p = FISH.schools[2].path(t); return [p[0], p[2]]; },
  (t, travel) => { const d = shipAt(travel) - CX; return Math.abs(d) < .38 ? [d * 22, 9] : [0, 0]; },     // the wreck, far off
];
const LOOK = { every: 11, from: 3, to: 8.2 };          // seconds
/* -1 left .. 1 right */
function gazeWish(w) {
  const n = Math.floor(w.clock / LOOK.every), u = w.clock - n * LOOK.every;
  if (u < LOOK.from || u > LOOK.to) return 0;
  const start = n * LOOK.every + LOOK.from;
  let see = SIGHTS[n % SIGHTS.length];
  for (let i = 0; i < SIGHTS.length; i++) {           // the next one in turn that is off to a side, worth turning for
    const s = SIGHTS[(n + i) % SIGHTS.length];
    if (Math.abs(s(start, w.travel)[0]) > .35) { see = s; break; }
  }
  const [x, dz] = see(w.clock, w.travel);
  return clamp(1.6 * Math.atan2(x, Math.max(dz, 0) + .9), -.9, .9);
}

function drawPiece(tex) {
  const gl = G.gl, P = G.herP;
  gl.bindBuffer(gl.ARRAY_BUFFER, G.hbuf); gl.bufferData(gl.ARRAY_BUFFER, G.hv, gl.STREAM_DRAW);
  for (const [k, n, o] of [['q', 2, 0], ['uv', 2, 8], ['sh', 1, 16]]) { gl.enableVertexAttribArray(P.a(k)); gl.vertexAttribPointer(P.a(k), n, gl.FLOAT, false, 20, o); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibuf); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.drawElements(gl.TRIANGLES, G.ni, gl.UNSIGNED_SHORT, 0);
  for (const k of ['q', 'uv', 'sh']) gl.disableVertexAttribArray(P.a(k));
}
function useHer(w, lamp) {
  const gl = G.gl, U = G.herP.u;
  gl.useProgram(G.herP.p);
  gl.uniform1f(U.travel, w.travel); gl.uniform1f(U.clock, w.clock); gl.uniform1f(U.hasHead, 0); gl.uniform2f(U.lamp, lamp[0], lamp[1]);
}

/* a flat shape given in metres round a point at her depth */
function flat(Z, pts, col, alpha) {
  const at = p => [p[0], p[1], Z];
  for (let i = 1; i < pts.length - 1; i++) tri(at(pts[0]), at(pts[i]), at(pts[i + 1]), col, col, col, alpha, 0);
}
/* the lantern hangs from her fist and swings like a weight on a short cord */
function lanternAt(P, coat, clock, go) {
  const h = coat(HAND[0], HAND[1]), X = (h[0] - CX) * Z0, Y = H - (h[1] - HZ) * Z0;
  const a = .10 * go * Math.sin(2 * Math.PI * (P.phase - .22)) + .035 * Math.sin(clock * 1.2);
  const at = (u, v) => [X + u * Math.cos(a) + v * Math.sin(a), Y - v * Math.cos(a) + u * Math.sin(a)];      // v: down from the fist
  return { at, glow: proj(...[at(0, .19)].map(p => [p[0], p[1], Z0])[0]) };
}
function drawLantern(L, clock) {
  const Z = Z0 - .03, at = L.at, brass = [.46, .33, .12], dark = [.20, .14, .07], glass = [1.0, .80, .38];
  const flick = .93 + .07 * Math.sin(clock * 3.1) * Math.sin(clock * 1.7);
  const bar = (u0, v0, u1, v1, w, col) => {
    const dx = u1 - u0, dy = v1 - v0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
    flat(Z, [at(u0 + nx, v0 + ny), at(u1 + nx, v1 + ny), at(u1 - nx, v1 - ny), at(u0 - nx, v0 - ny)], col, 1);
  };
  const c = at(0, .19);
  dot(c[0], c[1], Z, .50 * flick, [1, .66, .24], .26, 0);
  for (let i = 0; i < 8; i++) {                                     // the handle
    const a0 = Math.PI * i / 8, a1 = Math.PI * (i + 1) / 8;
    bar(-Math.cos(a0) * .055, .085 - Math.sin(a0) * .085, -Math.cos(a1) * .055, .085 - Math.sin(a1) * .085, .0045, brass);
  }
  flat(Z, [at(-.022, .074), at(.022, .074), at(.058, .112), at(-.058, .112)], brass, 1);
  flat(Z, [at(-.048, .112), at(.048, .112), at(.060, .185), at(.048, .262), at(-.048, .262), at(-.060, .185)], glass, .92);
  dot(c[0], c[1], Z, .055 * flick, [1, .98, .82], 1, 0);
  for (const u of [-.050, 0, .050]) bar(u * .95, .11, u, .264, u ? .0055 : .0022, dark);
  bar(-.060, .186, .060, .186, .003, dark);
  flat(Z, [at(-.062, .262), at(.062, .262), at(.070, .300), at(-.070, .300)], brass, 1);
  bar(-.062, .266, .062, .266, .005, dark);
  dot(c[0], c[1], Z, .12 * flick, [1, .84, .46], .5, 0);
}

function drawHer(her, w) {
  const gl = G.gl, tw = w.travel / V, P = pose(her, tw), go = clamp(w.pace, 0, 1.4), clock = w.clock;
  /* sand kicked up where a foot has truly landed: it lifts, spreads and settles slowly; soft shadows under the soles */
  for (const s of footfalls(her, tw)) {
    if (s.age < 0 || s.age > 2.4) continue;
    const u = s.age / 2.4, a = .80 * sm(0, .05, u) * (1 - u) ** 1.3, Z = s.s - w.travel - .07;
    for (let k = 0; k < 18; k++) {
      const q = k * 2.39996 + s.s * 3, far = .04 + .24 * Math.sqrt(u) * (.5 + frac(k * .618)), up = .22 * Math.sin(Math.PI * Math.min(1, u * 1.25)) * frac(k * .37 + .2);
      dot(s.X + far * Math.cos(q), .02 + up, Z + far * .7 * Math.sin(q), .028 + .085 * u * (.4 + frac(k * .29)), [.93, .89, .68], a * (.5 + .5 * frac(k * .53)), 0);
    }
  }
  for (const l of P.legs) spot(l.footX, .003, l.foot.Z + .03, .11, .17, [.02, .06, .07], .60 * (1 - clamp(l.foot.Y * 6, 0, .7)), 0);
  spot(0, .002, Z0, .50, .34, [.02, .06, .07], .30, 0);
  const coat = coatMap(her, P, clock, go), lan = lanternAt(P, coat, clock, go);
  spot((HAND[0] - her.mid) * P.s * Z0, .004, Z0, .75, .6, [1, .70, .30], .20, 0);      // lamp light pooled on the sand
  flush();

  const order = P.legs.slice().sort((a, b) => b.foot.Z - a.foot.Z);
  for (const l of order) {
    const m = legMaps(her, P, l), t = her.tex[l.side < 0 ? 0 : 1];
    useHer(w, lan.glow);
    mesh(her, m.boot); drawPiece(t.boot);
    mesh(her, m.shin); drawPiece(t.shin);
  }
  useHer(w, lan.glow);
  const U = G.herP.u, g = w.gaze;
  gl.uniform1f(U.hasHead, 1);
  gl.uniform4f(U.look, .30 * g + .015 * Math.sin(clock * .5), .055 * g - .008 * P.weight, .7 * Math.cos(4 * Math.PI * (P.phase - .12)) * go, clock);
  gl.uniform3f(U.hair, 3.5 * w.gazeRate + 1.2 * go * Math.sin(2 * Math.PI * (P.phase - .1)), 0, 1.3);
  mesh(her, coat); drawPiece(her.coat);
  drawTanks(coat, P, clock); drawHoses(coat);
  drawLantern(lan, clock);
  drawGlass(coat, P, w);
  drawRing(coat);                                   // in front of the glass it holds
  drawBubbles(coat, w);
  flush();
}

/* where and when the last six footfalls landed: X, distance along the path, age */
function footfalls(her, tw) {
  const n0 = Math.floor(tw / (TC / 2)), out = [];
  for (let i = 0; i < 6; i++) {
    const n = n0 - i, t0 = n * TC / 2, ax = her.ax[(n & 1) ? 1 : 0];
    out.push({ X: (ax.boot - her.mid) * SIZE / her.h * Z0, s: Z0 + HALF + V * t0 + .09, age: t0 < 0 ? -1 : tw - t0 });
  }
  return out;
}
