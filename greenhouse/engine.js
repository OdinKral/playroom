/* The greenhouse walk, round 3: a full, endless field under glass that grows and opens for her.
   Picture units are picture heights (x 0..ASP, y 0..1 down). Camera height H metres, focal length 1:
   a point (X, Y, Z) lands at x = ASP/2 + X/Z, y = HZ + (H - Y)/Z. Depth Z is measured from the camera;
   `travel` is how far she has walked, so a thing fixed to the ground at W has Z = W - travel. */
'use strict';
const ASP = 832 / 1024, CX = ASP / 2;
const HZ = .515, FOOT = .88, SIZE = .55;
const H = (FOOT - HZ) / SIZE * 1.7, Z0 = H / (FOOT - HZ);
const V = .75, CADENCE = 1.7, TC = 2 / CADENCE, STANCE = .6;
const HALF = V * STANCE * TC / 2;                      // half the ground a planted foot covers
const ZFAR = 24, NEAR = .8, BAY = 1.8;
const SPAN = 2.8, EAVE = 3.2, APEX = 4.6;              // one roof span is 5.6 m; spans stand side by side

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = v => v - Math.floor(v);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (a, b, c) => frac(Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + 9.3) * 43758.5453);
const proj = (X, Y, Z) => [CX + X / Z, HZ + (H - Y) / Z];
const GOLD = Math.PI * (3 - Math.sqrt(5));

/* ---------- the field: plants are made from where they stand, so none ever comes round again ---------- */
/* a group is one row on each side: the heroes beside the path, low green that hides the soil, then the deep field */
const GROUPS = [{ kind: 'hero', X: .96, gap: 2.7 }, { kind: 'low', X: .93, gap: .36 }, { kind: 'low', X: 1.28, gap: .4 },
  ...[1.55, 1.95, 2.45, 3.0, 3.65, 4.4, 5.3, 6.35, 7.55].map((X, i) => ({ kind: 'field', X, gap: .5 + i * .035, i }))];
const TINTS = [[1.02, 1.08, 1.3], [1.03, 1.05, 1.1], [1, 1, 1], [1, 1, 1], [1, .9, .75], [1, .76, .55], [.86, .48, .34]];   // lemon to rust
const STAGE_H = [.07, .14, .25, .39, .55, .71, .86, 1];
const UNIT = 414, GROUND = 452;                       // in a body cell of 256 x 512
/* one named hero to follow, on the right */
const SOL_K = 7;
/* a plant never changes, so it is worked out once; old ones are forgotten */
const KNOWN = new Map();
function plantAt(row, k) {
  const key = k * 64 + row, had = KNOWN.get(key);
  if (had) return had;
  if (KNOWN.size > 4000) KNOWN.clear();
  const p = makePlant(row, k);
  KNOWN.set(key, p);
  return p;
}
function makePlant(row, k) {
  const side = row & 1 ? 1 : -1, grp = GROUPS[row >> 1], h = i => hash(k, row, i);
  const p = {
    row, k, side, kind: grp.kind, lane: grp.i || 0, W: k * grp.gap + (h(2) - .5) * grp.gap * .6 + (side > 0 ? grp.gap / 2 : 0),
    v: Math.floor(h(9) * 4), flip: h(10) > .5, twist: h(14) * 6.283, paint: Math.floor(h(8) * 4), two: h(7) > .5 ? 1 : 0, tint: TINTS[Math.floor(h(6) * TINTS.length)],
    lean: (h(5) - .5) * .12,
  };
  if (grp.kind === 'hero') Object.assign(p, {
    X: side * (grp.X + (h(1) - .5) * .12), tall: 1.36 + .2 * h(3), R: .25 + .04 * h(4), view: 'front', start: 4.3 + .6 * h(11), full: 1.15 + .3 * h(12), lean: (h(5) - .5) * .06,
  });
  else if (grp.kind === 'low') Object.assign(p, { X: side * (grp.X + (h(1) - .5) * .2), tall: .55 + .34 * h(3), stage: 3 + Math.floor(h(4) * 1.8), start: 0, full: -1 });
  else {
    const u = h(13), start = 8 + grp.i * 2 + 3 * h(11);
    Object.assign(p, {
      X: side * (grp.X + (h(1) - .5) * .34), tall: .9 + .55 * h(3) + .02 * grp.i, R: .13 + .08 * h(4), start, full: start - 3.5 - 1.5 * h(12),
      wait: u < .34 ? .1 : -.62, view: u < .5 ? 'front' : u < .62 ? 'q34' : u < .74 ? 'side' : u < .82 ? 'back' : 'bowed',
    });
  }
  if (row === 1 && k === SOL_K) Object.assign(p, { X: .96, tall: 1.47, R: .28, tint: TINTS[2], start: 4.5, full: 1.25, v: 1, lean: .02 });
  return p;
}
/* how far along a plant is: only her distance from it decides, never the clock */
const growth = (p, Z) => clamp((p.start - (Z - Z0)) / (p.start - p.full), 0, 1);
/* which way an open head faces, in radians: 0 is straight at us, plus is to our right. A head that turns waits toward the
   light, finds her as she comes up, and follows her by: the angle is simply the direction from the flower to her. */
function yawOf(p, Z) {
  const d = Z - Z0, her = Math.atan2(Math.abs(p.X), Math.max(d, 0) + .35), see = sm(6, 2.2, d);
  return -p.side * lerp(p.wait || 0, .92 * Math.tanh(her / .92), see);
}

/* ---------- GL ---------- */
const G = {};
function program(vs, fs) {
  const gl = G.gl, p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
  return { p, u, a: k => gl.getAttribLocation(p, k) };
}
const f = v => v.toFixed(6);
const HAZE = 'vec3(.89,.87,.76)';

const BACK_VS = `attribute vec2 q; varying vec2 p;
void main(){ p = vec2((q.x*.5+.5)*${f(ASP)}, .5-q.y*.5); gl_Position = vec4(q,0.,1.); }`;
const BACK_FS = `precision highp float; varying vec2 p;
uniform float travel, clock, grey; uniform vec3 feet[6];
const float HZ=${f(HZ)}, H=${f(H)}, CX=${f(CX)}, BAY=${f(BAY)};
float hash(vec2 v){ v = mod(v, 289.); return fract(sin(dot(v, vec2(12.9898,78.233)))*43758.5453); }
float noise(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec3 sky(){                                        // still, far beyond the glass: it never comes nearer
  vec3 c = mix(vec3(.42,.62,.84), ${HAZE}, smoothstep(.02,.50,p.y));
  float cl = noise(p*vec2(4.,11.))*.6 + noise(p*vec2(11.,27.))*.4;
  c = mix(c, vec3(.96,.95,.93), smoothstep(.55,.85,cl)*.45*(1.-smoothstep(.3,.5,p.y)));
  vec2 q = p - vec2(.255,.215); float a = -.32; vec2 r = vec2(cos(a)*q.x - sin(a)*q.y, sin(a)*q.x + cos(a)*q.y);
  float e = length(r/vec2(.150,.040)), ring = smoothstep(.62,.70,e)*(1.-smoothstep(.95,1.0,e)) * (.55+.45*sin(e*48.));
  float d = length(q), disc = 1.-smoothstep(.0755,.0775,d);
  float band = noise(vec2(r.y*95. + noise(r*30.), 3.));
  float lit = .80 + .26*clamp((-q.x - q.y)/.09, -1., 1.);
  vec3 globe = mix(vec3(.93,.62,.42), vec3(.99,.84,.64), band)*lit;
  c = mix(c, globe, disc*.93);
  c = mix(c, vec3(.97,.88,.74), ring*.75*max(1.-disc, step(0.,r.y)));
  float md = length(p - vec2(.66,.115));
  c = mix(c, vec3(.95,.95,.93)*(.86+.2*noise(p*190.)), (1.-smoothstep(.022,.0235,md))*.85*smoothstep(.010,.026,length(p-vec2(.650,.108))));
  float ridge = .462 - .060*noise(vec2(p.x*7.,1.)) - .020*noise(vec2(p.x*23.,7.)) - .035*smoothstep(.45,.75,p.x);
  if(p.y > ridge) c = mix(vec3(.55,.62,.68), ${HAZE}, smoothstep(ridge, .53, p.y)*.85 + .12);
  return c;
}
void main(){
  if(grey > .5){ vec3 c = vec3(.52); c *= 1. - .10*step(.5, fract((p.y>HZ ? H/(p.y-HZ) + travel : 0.)*2.))*step(HZ,p.y); gl_FragColor = vec4(c,1.); return; }
  float r = p.y - HZ;
  float top = HZ - (1.45 - H)/30.;                 // the field still going on, too far to tell plant from plant
  float speck = noise(vec2(p.x*300., p.y*380.)), tuft = noise(vec2(p.x*130., p.y*190.));
  vec3 field = mix(vec3(.47,.56,.33), vec3(.90,.76,.30), smoothstep(.55,.8,speck)*(1.-smoothstep(top, HZ+.05, p.y)));
  field = mix(field*(.85+.3*tuft), ${HAZE}, .40);
  if(r <= 0.){
    float edge = smoothstep(top-.004, top+.008, p.y + .006*(noise(vec2(p.x*90.,2.))-.5));
    gl_FragColor = vec4(mix(sky(), field, edge),1.); return;
  }
  float Z = H/max(r,.0006); vec2 g = vec2((p.x-CX)*Z, Z + travel);
  float px = Z/1024., pz = Z*Z/H/1024.;
  float aX = abs(g.x);
  float big = noise(g*1.7), mid = noise(g*9.), fine = noise(g*38.), tiny = noise(g*95.);
  float kf = exp(-pz*30.), kt = exp(-pz*75.);
  vec3 col = vec3(.76,.61,.43) * (.90 + .14*big + .10*(mid-.5) + .16*(fine-.5)*kf + .14*(tiny-.5)*kt);
  vec2 c = g*16., ic = floor(c); float h = hash(ic);
  vec2 o = fract(c) - .5 - (vec2(hash(ic+3.1), hash(ic+7.7))-.5)*.5;
  float peb = step(.86,h)*(1.-smoothstep(.12,.22,length(o)))*kf;
  col = mix(col, vec3(.55,.43,.31)+.25*hash(ic+1.), peb*.8);

  float clod = noise(g*14.)*.65 + noise(g*33.)*.35;
  vec3 bed = vec3(.37,.25,.16)*(.55 + .9*mix(.5,clod,exp(-pz*12.)));
  float weed = smoothstep(.52,.72, noise(g*5.3)*.6 + noise(g*13.)*.4);      // low green between the stalks
  bed = mix(bed, vec3(.30,.40,.17)*(.8+.5*mix(.5,fine,kf)), weed*.75);
  col = mix(col, bed, smoothstep(.74-px, .74+px, aX));
  float board = smoothstep(.68-px,.68+px,aX) * (1.-smoothstep(.76-px,.76+px,aX));
  vec3 wood = vec3(.80,.66,.46)*(.88+.2*noise(vec2(g.x*60., g.y*3.)));
  col = mix(col, wood*(1. - .35*smoothstep(.74,.76,aX)), board);

  float bar = abs(fract((g.y + g.x*.55)/BAY) - .5)*BAY;
  col *= 1. - .14*(1.-smoothstep(.07,.07+.10+pz, bar));

  for(int i=0;i<6;i++){
    if(feet[i].z < 0.) continue;
    vec2 q = g - feet[i].xy;
    float k = clamp((q.y + .095)/.18, 0., 1.);
    float wd = mix(.047, .064, k) * (1. - .2*exp(-pow((k-.38)/.16, 2.)));
    float d = length(q - vec2(0., mix(-.095, .085, k))) / wd;
    float inside = 1.-smoothstep(.82, 1.05+px*8., d);
    float lug = .72 + .28*smoothstep(.3,.5, abs(fract(q.y*32. + abs(q.x)*9.)-.5)*2.);
    float scuff = .75 + .5*noise(g*40.);
    col *= 1. - .26*inside*lug*scuff;
    col += vec3(.05,.035,.02)*(1.-inside)*(1.-smoothstep(1.0,1.5,d))*scuff;
  }
  col = mix(col, field, smoothstep(9., 24., Z));
  col = mix(col, ${HAZE}, smoothstep(14., 90., Z));
  gl_FragColor = vec4(col,1.);
}`;

/* everything that stands up: metres in, perspective by the GPU, one texture atlas so it can all be one batch */
const OBJ_VS = `attribute vec3 q; attribute vec2 uv; attribute vec3 tint; attribute vec2 ha; varying vec2 v; varying vec3 vt; varying vec2 vh;
void main(){ v=uv; vt=tint; vh=ha; float Z=q.z;
  gl_Position = vec4((${f(CX)}*Z + q.x)/${f(ASP)}*2. - Z, Z - (${f(HZ)}*Z + ${f(H)} - q.y)*2., 0., Z); }`;
const OBJ_FS = `precision mediump float; varying vec2 v; varying vec3 vt; varying vec2 vh; uniform sampler2D tex;
void main(){
  vec4 t = texture2D(tex, v);
  vec3 c = mix(min(t.rgb*vt, vec3(t.a)), ${HAZE}*t.a, vh.x);      // vh.x haze, vh.y opacity
  gl_FragColor = vec4(c, t.a)*vh.y;
}`;

/* ---------- the atlas: pre-rendered by tools/sprites.py ---------- */
const CELL = {};
const cellAt = (name, x, y, w, h) => { CELL[name] = [x / 4096, y / 2048, (x + w) / 4096, (y + h) / 2048]; };
for (let v = 0; v < 4; v++) for (let s = 0; s < 8; s++) cellAt('b' + v + '_' + s, s * 256 + 1, v * 512 + 1, 254, 510);
for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) cellAt('h' + col + '_' + row, 2049 + col * 256, row * 256 + 1, 254, 254);
cellAt('soft', 2056, 1032, 240, 240); cellAt('white', 2048 + 768 + 64, 1088, 128, 128);
const VIEW = { q34: [0, 3], side: [2, 3], back: [4, 3], bowed: [6, 3] };

function texture(img, mip) {
  const gl = G.gl, t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [['MIN_FILTER', mip ? 'LINEAR_MIPMAP_LINEAR' : 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']])
    gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  return t;
}

/* ---------- quads in metres ---------- */
const Q = { d: new Float32Array(10 * 6 * 16000), n: 0 };
let TINT = [1, 1, 1], FOG = 0, ALPHA = 1;
function vert(p, u, v) {
  const d = Q.d, i = Q.n++ * 10;
  d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = u; d[i + 4] = v; d[i + 5] = TINT[0]; d[i + 6] = TINT[1]; d[i + 7] = TINT[2]; d[i + 8] = FOG; d[i + 9] = ALPHA;
}
/* corners: top left, top right, bottom left, bottom right */
function quad(a, b, c, e, name, flip) {
  if (Q.n * 10 + 60 > Q.d.length) return;
  const t = CELL[name], l = flip ? t[2] : t[0], r = flip ? t[0] : t[2];
  vert(a, l, t[1]); vert(b, r, t[1]); vert(c, l, t[3]); vert(c, l, t[3]); vert(b, r, t[1]); vert(e, r, t[3]);
}
const spot = (X, Y, Z, rx, rz) => quad([X - rx, Y, Z + rz], [X + rx, Y, Z + rz], [X - rx, Y, Z - rz], [X + rx, Y, Z - rz], 'soft');
const dot = (X, Y, Z, r) => quad([X - r, Y + r, Z], [X + r, Y + r, Z], [X - r, Y - r, Z], [X + r, Y - r, Z], 'soft');
/* a picture facing us: centre, half width, half height */
const card = (X, Y, Z, w, h, name, flip) => quad([X - w, Y + h, Z], [X + w, Y + h, Z], [X - w, Y - h, Z], [X + w, Y - h, Z], name, flip);
/* one flower head as a real shape: a domed middle, petals swept a little back, turned by yaw. n cells a side. */
function bloom(X, Y, Z, r, name, yaw, n) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  if (n < 2) return card(X, Y, Z, r * c, r, name, false);
  if (Q.n * 10 + n * n * 60 > Q.d.length) return;
  const t = CELL[name], at = [], base = TINT;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / n, x = u * 2 - 1, y = 1 - v * 2, q = Math.hypot(x, y);
    const out = q < .36 ? .13 * (1 - (q / .36) ** 2) : -.26 * (q - .36), dx = x * c + out * s;
    at.push([[X + dx * r, Y + y * r, Z], lerp(t[0], t[2], u), lerp(t[1], t[3], v), 1 - .16 * s * x - .05 * Math.abs(s)]);
  }
  const put = k => { const a = at[k]; TINT = [base[0] * a[3], base[1] * a[3], base[2] * a[3]]; vert(...a.slice(0, 3)); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; put(a); put(a + 1); put(b); put(b); put(a + 1); put(b + 1); }
  TINT = base;
}
function flush() {
  if (!Q.n) return;
  const gl = G.gl, P = G.obj;
  gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, G.qbuf); gl.bufferData(gl.ARRAY_BUFFER, Q.d.subarray(0, Q.n * 10), gl.STREAM_DRAW);
  const at = [['q', 3, 0], ['uv', 2, 12], ['tint', 3, 20], ['ha', 2, 32]];
  for (const [k, n, o] of at) { const l = P.a(k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); }
  gl.bindTexture(gl.TEXTURE_2D, G.atlas);
  gl.drawArrays(gl.TRIANGLES, 0, Q.n); Q.n = 0;
  for (const [k] of at) gl.disableVertexAttribArray(P.a(k));
}
const paint = (tint, fog, alpha) => { TINT = tint; FOG = fog; ALPHA = alpha; };
/* one picture turning into another without thinning in the middle */
const cross = (t, a, b, A = 1) => { if (t < 1) a(A * Math.min(1, 2 - 2 * t)); if (t > 0) b(A * Math.min(1, 2 * t)); };

/* ---------- one plant at growth g ---------- */
function drawPlant(p, Z, clock) {
  const g = growth(p, Z), fog = sm(9, 24, Z) * .8, seen = sm(ZFAR, ZFAR - 6, Z);
  if (seen <= .003) return;
  const sway = (.026 * Math.sin(1.25 * clock - .5 * p.W - .45 * p.X) + .01 * Math.sin(2.9 * clock - 1.3 * p.W) + p.lean) * p.tall / 1.4;
  const hero = p.kind === 'hero', low = p.kind === 'low';
  paint([.2, .15, .08], fog, (low ? .3 : .45) * seen); spot(p.X, .003, Z, low ? .2 : .26, low ? .16 : .22);

  /* body: the stage either side of where it is, both stretched to the height it has now, so the stalk truly lengthens */
  const s = low ? p.stage : clamp(g / .68, 0, 1) * 7, lo = Math.min(6, Math.floor(s)), t = low ? 0 : s - lo;
  const H1 = low ? STAGE_H[lo] : lerp(STAGE_H[lo], STAGE_H[lo + 1], t);
  const shade = hero ? .94 : low ? .64 - .06 * (p.row & 1) : .96 - .025 * p.lane + .14 * (p.twist / 6.283 - .5);
  const body = stage => alpha => {
    const k = H1 / STAGE_H[stage], Hc = p.tall * 512 / UNIT, w = Hc / 4, y0 = -(512 - GROUND) / UNIT * p.tall * k, y1 = y0 + Hc * k;
    paint([shade, shade, shade * .94], fog, alpha * seen);
    quad([p.X - w + sway, y1, Z], [p.X + w + sway, y1, Z], [p.X - w, y0, Z], [p.X + w, y0, Z], 'b' + p.v + '_' + stage, p.flip);
  };
  cross(t, body(lo), body(lo + 1));
  if (low || g <= .26) return;

  /* where the stalk ends, and so where the head sits */
  const tp = G.tips[p.v], tx = (lerp(tp[lo][0], tp[lo + 1][0], t) - 128) / UNIT * p.tall * (p.flip ? -1 : 1), ty = H1 * p.tall;
  const X = p.X + tx + sway * clamp(ty / (p.tall * 512 / UNIT), 0, 1), R = p.R, z = Z - .012, appear = sm(.26, .34, g);
  const tint = [p.tint[0] * (hero ? 1.04 : shade + .06), p.tint[1] * (hero ? 1.04 : shade + .06), p.tint[2] * (hero ? 1 : shade)];
  const yaw = yawOf(p, Z), turned = p.view === 'q34' || p.view === 'side' || p.view === 'back' || p.view === 'bowed';   // these never show their petals opening head-on

  /* closed bud, then parting */
  const bud = (col, size) => alpha => { paint([shade + .08, shade + .1, shade], fog, alpha * seen); card(X, ty + size * .55, z, size, size, 'h' + (col + p.two) + '_2', p.flip); };
  const budSize = R * (.3 + .38 * sm(.3, .55, g));
  const closed = alpha => cross(sm(.5, .58, g), bud(4, budSize), bud(6, R * .74), alpha);
  /* petals lifting, frame by frame */
  const frames = alpha => {
    const f = clamp((g - .62) / .22, 0, 1) * 7, a = Math.min(6, Math.floor(f)), size = R * (.86 + .2 * sm(.62, .84, g)), y = ty + R * .18;
    const one = k => al => { paint(tint, fog, al * seen); bloom(X, y, z, size, 'h' + k + '_' + p.two, yaw, hero ? 10 : 6); };
    cross(f - a, one(a), one(a + 1), alpha);
  };
  /* the painted flower, turning */
  const painted = alpha => {
    paint(tint, fog, alpha * seen);
    if (!turned) return bloom(X, ty + R * .18, z - .001, R * 1.1, 'h' + p.paint + '_2', yaw, hero ? 10 : Z < Z0 + 4.5 && p.lane < 5 ? 6 : 1);
    const size = R * 1.1 * (.8 + .2 * sm(.66, .9, g)), y = ty + R * (p.view === 'bowed' ? -.35 : .18);
    card(X, y, z - .001, size, size, 'h' + (VIEW[p.view][0] + p.two) + '_' + VIEW[p.view][1], p.view === 'bowed' ? p.flip : p.side < 0);
  };
  if (turned) cross(sm(.66, .82, g), closed, painted, appear);
  else if (g < .68) cross(sm(.6, .68, g), closed, frames, appear);
  else cross(sm(.8, 1, g), frames, painted);

  /* a little pollen lifting in the light from a hero that has just opened */
  if (hero && g > .9) for (let j = 0; j < 7; j++) {
    const h = i => hash(p.k, p.row, i), u = frac(clock * .13 + h(60 + j)), a = Math.sin(Math.PI * u) * .8 * sm(.9, 1, g);
    paint([1, .86, .42], 0, a * seen);
    dot(X + (h(70 + j) - .5) * R * 2.2 + .06 * Math.sin(clock * .7 + j), ty + R * .4 + u * .5, z - .05, .011);
  }
}

/* ---------- the house: posts, ribs, gutters and faint panes, all passing at walking speed ---------- */
function strut(a, b, w) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w;
  quad([a[0] + nx, a[1] + ny, a[2]], [b[0] + nx, b[1] + ny, b[2]], [a[0] - nx, a[1] - ny, a[2]], [b[0] - nx, b[1] - ny, b[2]], 'white');
}
const RIDGES = [-4 * SPAN, -2 * SPAN, 0, 2 * SPAN, 4 * SPAN], POSTS = [-5 * SPAN, -3 * SPAN, -SPAN, SPAN, 3 * SPAN, 5 * SPAN];
/* one bay of the house, between depth z and z + BAY */
function drawBay(z, W, clock) {
  const fog = sm(7, 22, z) * .94, a = sm(24, 12, z), z0 = Math.max(z, .5), z1 = z + BAY;
  const glint = Math.exp(-Math.pow((frac(W / 14 - clock * .045) - .5) * 5, 2));
  for (const c of RIDGES) for (const s of [-1, 1]) {
    paint([.92, .97, 1], fog, a * (.045 + .16 * glint * (s < 0 ? 1 : .6)));       // the pane
    quad([c, APEX, z1], [c + s * SPAN, EAVE, z1], [c, APEX, z0], [c + s * SPAN, EAVE, z0], 'white');
  }
  paint([.83, .80, .70], fog, a);
  for (const c of RIDGES) {
    quad([c - .06, APEX, z1], [c + .06, APEX, z1], [c - .06, APEX, z0], [c + .06, APEX, z0], 'white');
    for (const s of [-1, 1]) quad([c + s * SPAN / 2 - .025, (EAVE + APEX) / 2, z1], [c + s * SPAN / 2 + .025, (EAVE + APEX) / 2, z1], [c + s * SPAN / 2 - .025, (EAVE + APEX) / 2, z0], [c + s * SPAN / 2 + .025, (EAVE + APEX) / 2, z0], 'white');
  }
  for (const x of POSTS) quad([x, EAVE + .05, z1], [x, EAVE - .07, z1], [x, EAVE + .05, z0], [x, EAVE - .07, z0], 'white');
  if (z <= .5) return;
  paint([.90, .87, .76], fog, a);
  for (const c of RIDGES) for (const s of [-1, 1]) strut([c + s * SPAN, EAVE, z], [c, APEX, z], .034);
  for (const x of POSTS) strut([x, 0, z], [x, EAVE, z], .04);
}

/* the whole field and house, far to near, so nothing farther can be drawn over her */
function scene(travel, clock, only) {
  const items = [];
  if (only) items.push({ Z: only.W - travel, p: only });
  else {
    for (let row = 0; row < GROUPS.length * 2; row++) {
      const { X, gap, kind } = GROUPS[row >> 1], shift = row & 1 ? gap / 2 : 0, far = kind === 'low' ? 15 : ZFAR;
      const near = Math.max(NEAR, (X - .9) * 2 / ASP - .2);                    // nearer than this it is out of the frame
      for (let k = Math.ceil((travel + near - shift) / gap - .5); k <= Math.floor((travel + far - shift) / gap); k++) {
        const p = plantAt(row, k), z = p.W - travel;
        if (z > near && z < far) items.push({ Z: z, p });
      }
    }
    for (let j = Math.floor(travel / BAY); j * BAY - travel < 26; j++) items.push({ Z: j * BAY - travel + .001, bay: j });
    items.push({ Z: 18, haze: .22 }, { Z: 23, haze: .6 });                     // the far end is air, not a fence
  }
  items.sort((a, b) => b.Z - a.Z);
  return items;
}
function draw(items, travel, clock) {
  for (const it of items) {
    if (it.p) drawPlant(it.p, it.Z, clock);
    else if (it.haze) { paint([1, 1, 1], 1, it.haze); card(0, H + .1, it.Z, 20, 1.5, 'soft'); }
    else drawBay(it.bay * BAY - travel, it.bay * BAY, clock);
  }
  flush();
}

function initGL(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('This browser has WebGL switched off.');
  G.gl = gl; G.canvas = canvas;
  G.back = program(BACK_VS, BACK_FS); G.obj = program(OBJ_VS, OBJ_FS); G.herP = program(HER_VS, HER_FS);
  G.full = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.full);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  G.qbuf = gl.createBuffer(); G.hbuf = gl.createBuffer(); G.ibuf = gl.createBuffer();
  initHer();
  gl.enable(gl.BLEND);
}

/* one frame. opt: only = a single plant (for the growth strip), grey = her alone */
function render(art, travel, clock, opt = {}) {
  const gl = G.gl, her = art.her;
  gl.viewport(0, 0, G.canvas.width, G.canvas.height);
  const falls = footfalls(her, travel / V);
  const P = G.back; gl.useProgram(P.p); gl.blendFunc(gl.ONE, gl.ZERO);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.full); gl.enableVertexAttribArray(P.a('q')); gl.vertexAttribPointer(P.a('q'), 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(P.u.travel, travel); gl.uniform1f(P.u.clock, clock); gl.uniform1f(P.u.grey, opt.grey ? 1 : 0);
  gl.uniform3fv(P.u['feet[0]'], new Float32Array(falls.flatMap(s => [s.X, s.s, opt.grey || opt.only ? -1 : s.age])));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(P.a('q'));
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const items = opt.grey ? [] : scene(travel, clock, opt.only);
  if (opt.only) { draw(items, travel, clock); return; }
  draw(items.filter(i => i.Z >= Z0), travel, clock);
  drawHer(her, travel / V, travel, clock);
  draw(items.filter(i => i.Z < Z0), travel, clock);
}
