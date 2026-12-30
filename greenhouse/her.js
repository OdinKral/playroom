/* Her, jointed. Cut into boot, shin with cuff and thigh for each leg, hips, and jacket with pack and arms.
   Hip and foot come from the gait; the knee is solved from them (two bones). Every piece is carried by its bone,
   so cloth foreshortens and tips as a leg does but is never pulled like rubber, and the cuff stays on its boot. */
'use strict';
const THIGH = .425, SHIN = .42;                    // metres
const ANKLE = .077;                                // height of the ankle above the sole
const ROW = { hip: 420, knee: 640, ankle: 848, cuff: 766, crotch: 505 };   // rows of her picture (900 tall)
const NX = 36, NY = 64;

const HER_VS = `attribute vec2 q; attribute vec2 uv; attribute float sh; varying vec2 v; varying vec2 p; varying float s;
void main(){ v=uv; p=q; s=sh; gl_Position=vec4(q.x/${f(ASP)}*2.-1., 1.-q.y*2., 0., 1.); }`;
const HER_FS = `precision highp float; varying vec2 v; varying vec2 p; varying float s; uniform sampler2D her; uniform float travel;
void main(){
  vec4 c = texture2D(her, v);
  vec3 col = c.rgb*vec3(1.,.97,.90)*s;                                  // textures arrive premultiplied
  float X = (p.x - ${f(CX)})*${f(Z0)}, Y = ${f(H)} - (p.y - ${f(HZ)})*${f(Z0)};
  float bar = abs(fract((${f(Z0)} + travel + X*.55 + Y*.42)/${f(BAY)}) - .5)*${f(BAY)};   // shadows of the roof bars cross her back
  col *= 1. - .15*(1.-smoothstep(.06,.17,bar));
  col *= 1. - .16*smoothstep(${f(FOOT - .09)}, ${f(FOOT)}, p.y);
  gl_FragColor = vec4(col, c.a);
}`;

function initHer() {
  const gl = G.gl, ix = [];
  G.hv = new Float32Array((NX + 1) * (NY + 1) * 5);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  G.ni = ix.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
}

/* where a foot is (sole under the ankle) at time tw, leg offset 0 or .5 of the cycle */
function footAt(tw, off) {
  const p = frac(tw / TC + off);
  if (p < STANCE) {
    const u = p / STANCE, rise = sm(.76, 1, u);              // the heel lifts as she pushes off
    return { p, Z: Z0 + HALF - 2 * HALF * u, Y: .055 * rise, lift: rise * .5, down: u < .76 };
  }
  const v = (p - STANCE) / (1 - STANCE), e = v * v * (3 - 2 * v), air = Math.sin(Math.PI * Math.pow(v, .8));
  return { p, Z: Z0 - HALF + 2 * HALF * e, Y: .055 * (1 - sm(0, .5, v)) + .11 * air, lift: Math.max(.5 * (1 - v * 2), air), down: false };
}

/* the whole skeleton at walk time tw. her.ax = picture columns of each leg's joints */
function pose(her, tw) {
  const s = SIZE / her.h, top = FOOT - SIZE + her.pad;
  const worldX = col => (col - her.mid) * s * Z0;
  const phase = frac(tw / TC), weight = Math.cos(2 * Math.PI * (phase - .3));      // +1 when she stands on the left
  const sway = -.026 * weight;
  const legs = [0, 1].map(i => {
    const foot = footAt(tw, i * .5), ax = her.ax[i], side = i ? 1 : -1;
    return { ax, side, foot, footX: worldX(ax.boot), hipX: worldX(ax.hip) + sway, tilt: -side * .017 * weight, ankleY: foot.Y + ANKLE };
  });
  const rest = H - (top + ROW.hip * s - HZ) * Z0;                                  // hip height in the picture
  let hipY = rest + .004;
  const reach = legs.map(l => { const dz = l.foot.Z - Z0, dx = l.footX - l.hipX; return l.ankleY + Math.sqrt(Math.max(.2, (THIGH + SHIN - .006) ** 2 - dz * dz - dx * dx)) - l.tilt; });
  for (const r of reach) { const k = .025, h = clamp(.5 + .5 * (r - hipY) / k, 0, 1); hipY = lerp(r, hipY, h) - k * h * (1 - h); }
  for (const l of legs) {
    l.hip = [l.hipX, hipY + l.tilt, Z0];
    l.ankle = [l.footX, l.ankleY, l.foot.Z];
    const dx = l.ankle[0] - l.hip[0], dy = l.ankle[1] - l.hip[1], dz = l.ankle[2] - l.hip[2];
    const D = clamp(Math.hypot(dx, dy, dz), .25, THIGH + SHIN - .001);
    const a = Math.acos(clamp((THIGH * THIGH + D * D - SHIN * SHIN) / (2 * THIGH * D), -1, 1));
    const b = Math.atan2(dz, -dy) + a;                                             // the knee goes forward, away from us
    l.knee = [l.hip[0] + dx * THIGH / D, l.hip[1] - Math.cos(b) * THIGH, l.hip[2] + Math.sin(b) * THIGH];
    l.bend = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - D * D) / (2 * THIGH * SHIN), -1, 1));
  }
  return { legs, sway, hipY, rest, weight, phase, s, top };
}

/* fill the mesh for one piece. map(col, row) -> [x, y, shade] on screen */
function mesh(her, map) {
  const M = G.hv;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const u = i / NX, v = j / NY, k = (j * (NX + 1) + i) * 5, o = map(u * her.w, v * her.h);
    M[k] = o[0]; M[k + 1] = o[1]; M[k + 2] = u; M[k + 3] = v; M[k + 4] = o[2];
  }
}
/* a piece carried by a bone: joint a at picture (ca, ra) goes to screen A, joint b at (cb, rb) to B.
   Along the bone it follows the projected bone; across it keeps its width, larger when nearer. */
function boneMap(P, a, b, shade) {
  return (col, row) => {
    const t = (row - a.row) / (b.row - a.row), k = lerp(a.near, b.near, clamp(t, 0, 1));
    return [lerp(a.at[0], b.at[0], t) + (col - lerp(a.col, b.col, t)) * P.s * k, lerp(a.at[1], b.at[1], t), shade(col, row)];
  };
}
const joint = (col, row, X) => ({ col, row, at: proj(X[0], X[1], X[2]), near: Z0 / X[2] });

/* the three pieces of one leg as maps from her picture to the screen */
function legMaps(her, P, l) {
  const hip = joint(l.ax.hip, ROW.hip, l.hip), knee = joint(l.ax.knee, ROW.knee, l.knee), ankle = joint(l.ax.boot, ROW.ankle, l.ankle);
  const ct = (ROW.cuff - ROW.knee) / (ROW.ankle - ROW.knee);
  const cuff = { col: lerp(knee.col, ankle.col, ct), row: ROW.cuff, near: lerp(knee.near, ankle.near, ct), at: [lerp(knee.at[0], ankle.at[0], ct), lerp(knee.at[1], ankle.at[1], ct)] };
  const soleRow = (FOOT - P.top) / P.s;
  const sole = joint(l.ax.boot, soleRow, [l.footX, l.foot.Y, l.foot.Z]);
  const bend = clamp(l.bend - .25, 0, 1);
  const crease = at => (col, row) => 1 - .30 * bend * Math.exp(-(((row - at - 5 * Math.sin(col * .13)) / 8) ** 2)) - .16 * bend * Math.exp(-(((row - at - 27 + 4 * Math.sin(col * .09)) / 7) ** 2));
  const tipped = 1 - .14 * clamp((l.knee[2] - l.ankle[2]) / SHIN, 0, 1);            // a shin tipped toward us catches less light
  return {
    thigh: boneMap(P, hip, knee, crease(ROW.knee - 22)),
    shin: (() => { const m = boneMap(P, knee, ankle, crease(ROW.knee + 6)); return (c, r) => { const o = m(c, r); o[2] *= lerp(1, tipped, sm(ROW.knee, ROW.knee + 45, r)); return o; }; })(),
    boot: boneMap(P, cuff, sole, () => tipped), sole, soleRow,
  };
}
/* a rigid piece: turned by `ang` about picture point (cc, cr) and moved by (dx, dy) */
function rigidMap(her, P, cc, cr, dx, dy, ang, extra) {
  const ox = CX + (cc - her.mid) * P.s, oy = P.top + cr * P.s, c = Math.cos(ang), n = Math.sin(ang);
  return (col, row) => {
    const x = (col - cc) * P.s, y = (row - cr) * P.s;
    return [ox + dx + x * c - y * n, oy + dy + x * n + y * c + (extra ? extra(col, row) : 0), 1];
  };
}

function drawPiece(tex) {
  const gl = G.gl, P = G.herP;
  gl.bindBuffer(gl.ARRAY_BUFFER, G.hbuf); gl.bufferData(gl.ARRAY_BUFFER, G.hv, gl.STREAM_DRAW);
  for (const [k, n, o] of [['q', 2, 0], ['uv', 2, 8], ['sh', 1, 16]]) { gl.enableVertexAttribArray(P.a(k)); gl.vertexAttribPointer(P.a(k), n, gl.FLOAT, false, 20, o); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibuf); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.drawElements(gl.TRIANGLES, G.ni, gl.UNSIGNED_SHORT, 0);
  for (const k of ['q', 'uv', 'sh']) gl.disableVertexAttribArray(P.a(k));
}

function drawHer(her, tw, travel) {
  const gl = G.gl, P = pose(her, tw);
  /* dust where a foot has just landed, contact shadows under the soles */
  for (const s of footfalls(her, tw)) {
    if (s.age < 0 || s.age > 1.1) continue;
    const a = .16 * Math.sin(Math.PI * Math.min(1, s.age / 1.1)) * (1 - s.age / 1.3), Z = s.s - travel - .09;
    paint([.90, .76, .55], 0, a);
    for (let k = 0; k < 7; k++) { const q = k * 2.4 + s.s * 3, d = .05 + .11 * Math.sqrt(s.age) * (.6 + frac(k * .618)); dot(s.X + d * Math.cos(q), .025 + .05 * s.age * frac(k * .37), Z + d * .6 * Math.sin(q), .04 + .06 * s.age); }
  }
  for (const l of P.legs) { paint([.20, .12, .06], 0, .60 * (1 - clamp(l.foot.Y * 6, 0, .7))); spot(l.footX, .003, l.foot.Z + .03, .11, .17); }
  paint([.20, .12, .06], 0, .22); spot(0, .001, Z0, .42, .30);
  flush();

  const order = P.legs.slice().sort((a, b) => b.foot.Z - a.foot.Z);     // the leg farther from us first
  for (const l of order) {
    const m = legMaps(her, P, l), t = her.tex[l.side < 0 ? 0 : 1];
    gl.useProgram(G.herP.p); gl.uniform1f(G.herP.u.travel, travel);
    mesh(her, m.boot); drawPiece(t.boot);
    if (l.foot.lift > .02) {                                            // the sole shows a little as the heel comes up
      paint([.07, .045, .03], 0, clamp(l.foot.lift * 1.3, 0, .95));
      dot(l.footX, l.foot.Y + .012, l.foot.Z - .03, .0001);
      spot(l.footX, l.foot.Y + .016, l.foot.Z - .03, .075, .09 * l.foot.lift);
      flush();
    }
    gl.useProgram(G.herP.p);
    mesh(her, m.shin); drawPiece(t.shin);
    mesh(her, m.thigh); drawPiece(t.thigh);
  }
  gl.useProgram(G.herP.p);
  const dy = (P.rest - P.hipY) / Z0, dx = P.sway / Z0;
  const roll = .030 * P.weight;                                          // the standing hip rides higher
  mesh(her, rigidMap(her, P, her.mid, 455, dx, dy, roll)); drawPiece(her.hips);
  const swing = Math.sin(2 * Math.PI * (P.phase + .05));
  mesh(her, rigidMap(her, P, her.mid, 400, dx * .55, dy * .85, -roll * .45, (col, row) => {
    const out = col - her.mid;                                           // arms answer the legs
    return sm(95, 135, Math.abs(out)) * sm(220, 450, row) * .012 * swing * (out < 0 ? 1 : -1);
  }));
  drawPiece(her.upper);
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
