/* The reef walk: camera, water, sand, coral, and one batch of triangles for everything that is not her.
   Picture units are picture heights (x 0..ASP, y 0..1 down). Camera height H metres, focal length 1:
   a point (X, Y, Z) lands at x = ASP/2 + X/Z, y = HZ + (H - Y)/Z. Z is depth from the camera.
   The reef is fixed in the water at W; `travel` is how far she has walked, so Z = W - travel. */
'use strict';
const ASP = 832 / 1024, CX = ASP / 2;
const HZ = .50, FOOT = .885, SIZE = .55;
const H = (FOOT - HZ) / SIZE * 1.7, Z0 = H / (FOOT - HZ);      // Z0: how far ahead of the camera she walks
const V = .75, CADENCE = 1.5, TC = 2 / CADENCE, STANCE = .62;  // under water: a slower step than on land
const HALF = V * STANCE * TC / 2;
const ZFAR = 17, NEAR = .7;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = v => v - Math.floor(v);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (a, b, c) => frac(Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + 9.3) * 43758.5453);
const proj = (X, Y, Z) => [CX + X / Z, HZ + (H - Y) / Z];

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

/* the colour of the open water at picture height y, shared by the backdrop and the fog on things */
const WATER = `vec3 water(float y){
  vec3 c = mix(vec3(.45,.78,.76), vec3(.10,.42,.50), smoothstep(0.,.36,y));
  c = mix(c, vec3(.07,.27,.36), smoothstep(.34,.52,y));
  return c;
}
float caustic(vec2 g, float t){                    // the net of light the moving surface throws down
  vec2 p = g*4.2; float c = 0.;
  p += vec2(sin(p.y*.9 + t*.8), cos(p.x*.8 - t*.6))*.7;
  c += 1. - abs(sin(p.x*1.1 + sin(p.y*1.3 + t*.5)));
  c *= 1. - abs(sin(p.y*1.2 + sin(p.x*.9 - t*.45)));
  return pow(clamp(c,0.,1.), 2.2);
}`;

const BACK_VS = `attribute vec2 q; varying vec2 p;
void main(){ p = vec2((q.x*.5+.5)*${f(ASP)}, .5-q.y*.5); gl_Position = vec4(q,0.,1.); }`;
const BACK_FS = `precision highp float; varying vec2 p;
uniform float travel, clock, shipX; uniform vec3 feet[6]; uniform sampler2D ship;
const float HZ=${f(HZ)}, H=${f(H)}, CX=${f(CX)};
float hash(vec2 v){ v = mod(v, 289.); return fract(sin(dot(v, vec2(12.9898,78.233)))*43758.5453); }
float noise(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
${WATER}
/* the crest of a far ridge at picture place x: the hills slide very slowly past, the nearer a little faster */
float ridgeAt(float x, float k){
  float X = x + travel*${f(SHIP.drift)}*(1. + .5*k);
  float r = .385 + .055*k + .10*noise(vec2(X*(5.+k*4.) + k*7., 2.)) - .05 + .03*noise(vec2(X*31., k*9.));
  return r - (.09 - .035*k)*smoothstep(.16,.40,abs(x-CX));
}
vec3 open(){
  vec3 c = water(p.y);
  /* light shafts fanning down from above, slow */
  float a = (p.x - .47)/(p.y + .30);
  float s = noise(vec2(a*9. + clock*.07, 1.))*.6 + noise(vec2(a*23. - clock*.11, 5.))*.4;
  vec3 shaft = vec3(.20,.30,.24)*smoothstep(.52,.86,s);
  c += shaft*(1.-smoothstep(.05,.55,p.y));
  /* the underside of the surface */
  float top = 1.-smoothstep(.0,.16,p.y);
  if(top > 0.){ float d = .09/(p.y+.04); c += vec3(.25,.36,.34)*caustic(vec2((p.x-CX)*d*2.2, d*1.4), clock*.7)*top; }
  /* reef ridges far off, and on the farther one a wreck: only its outline in the haze */
  for(int i=0;i<2;i++){
    float k = float(i);
    float r = ridgeAt(p.x, k);
    float u = (p.x - shipX)/${f(SHIP.w)}, bed = 9.;              // the sand the wreck lies in: it fills any dip under her
    if(i == 0){
      bed = ridgeAt(shipX, 0.) + .0266*clamp(u, -.7, .7) + .0014*sin(u*17.) + .0008*sin(u*41. + 2.);      // down her keel's slope
      r = mix(r, min(r, bed), 1. - smoothstep(.65, 1.2, abs(u)));
    }
    vec3 hill = mix(vec3(.09,.32,.40), vec3(.07,.24,.30), k);
    c = mix(c, hill, smoothstep(r-.002, r+.004, p.y)*.85);
    if(i == 0){
      vec2 uv = vec2((p.x - shipX)/${f(SHIP.w)} + .5, (p.y - ridgeAt(shipX, 0.) - .009)/${f(SHIP.w * .5)} + .83);
      if(uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) c = mix(c, hill*.72, texture2D(ship, uv).a*.90*(1. - smoothstep(bed - .0015, bed + .0025, p.y)));      // sand over her keel
    }
  }
  c += shaft*.16*smoothstep(.22,.40,p.y)*(1.-smoothstep(.40,.56,p.y));       // light falls in front of the far hills
  return c;
}
void main(){
  float r = p.y - HZ;
  if(r <= .002){ gl_FragColor = vec4(open(),1.); return; }
  float Z = H/r; vec2 g = vec2((p.x-CX)*Z, Z + travel);
  float pz = Z*Z/H/1024.;
  float big = noise(g*1.3), mid = noise(g*7.), fine = noise(g*34.), tiny = noise(g*88.);
  float kf = exp(-pz*26.), kt = exp(-pz*70.);
  vec3 col = vec3(.66,.60,.45) * (.86 + .20*big + .10*(mid-.5) + .17*(fine-.5)*kf + .15*(tiny-.5)*kt);
  /* wave ripples in the sand */
  float rip = sin((g.y + .35*noise(g*1.6) + .10*sin(g.x*3.))*31.);
  col *= 1. + .065*rip*exp(-pz*16.);
  /* shell crumbs and pebbles */
  vec2 c = g*14., ic = floor(c); float h = hash(ic);
  vec2 o = fract(c) - .5 - (vec2(hash(ic+3.1), hash(ic+7.7))-.5)*.5;
  float peb = step(.90,h)*(1.-smoothstep(.10,.20,length(o)))*kf;
  col = mix(col, vec3(.42,.38,.33)+.38*hash(ic+1.), peb*.8);
  /* beside the path: rubble and turf under the coral */
  float edge = smoothstep(.72, 1.15, abs(g.x) + .28*(noise(g*2.7)-.5));
  float clod = noise(g*13.)*.65 + noise(g*31.)*.35;
  vec3 bed = mix(vec3(.24,.25,.20), vec3(.45,.36,.30), smoothstep(.4,.7,noise(g*4.)))*(.55 + .9*mix(.5,clod,exp(-pz*12.)));
  col = mix(col, bed, edge*.9);
  for(int i=0;i<6;i++){
    if(feet[i].z < 0.) continue;
    vec2 q = g - feet[i].xy;
    float k = clamp((q.y + .10)/.19, 0., 1.);
    float wd = mix(.040, .056, k) * (1. - .28*exp(-pow((k-.38)/.15, 2.)));      // heel, waist, sole
    float d = length(q - vec2(0., mix(-.10, .09, k))) / wd;
    float inside = 1.-smoothstep(.75,1.15,d), keep = 1. - .55*smoothstep(2.,5.,feet[i].z);
    col *= 1. - .15*inside*keep*(.75+.5*noise(g*40.));
    col += vec3(.05,.045,.03)*(1.-inside)*(1.-smoothstep(1.0,1.55,d))*keep;
  }
  col *= vec3(.72,.95,.97);                                                  // water takes the red first
  col += vec3(.34,.44,.32)*caustic(g, clock)*exp(-pz*9.)*(1.-.45*edge);
  col = mix(col, vec3(.07,.27,.36), smoothstep(3.2, 15., Z));
  col = mix(col, open(), smoothstep(12., 40., Z));
  gl_FragColor = vec4(col,1.);
}`;

/* everything else: metres in, perspective by the GPU, one atlas, one batch, drawn far to near.
   c is a premultiply-ready colour (rgb, alpha); h is how much water lies between it and us. */
const OBJ_VS = `attribute vec3 q; attribute vec2 uv; attribute vec4 c; attribute float h; varying vec2 v; varying vec4 vc; varying float vh; varying float sy;
void main(){ v=uv; vc=c; vh=h; float Z=q.z; float x = (${f(CX)}*Z + q.x)/${f(ASP)}*2. - Z, y = Z - (${f(HZ)}*Z + ${f(H)} - q.y)*2.;
  sy = (${f(HZ)} + (${f(H)} - q.y)/Z); gl_Position = vec4(x, y, 0., Z); }`;
const OBJ_FS = `precision highp float; varying vec2 v; varying vec4 vc; varying float vh; varying float sy; uniform sampler2D tex;
${WATER}
void main(){
  vec4 t = texture2D(tex, v);
  vec3 col = mix(min(t.rgb*vc.rgb, vec3(t.a)), water(sy)*t.a, vh);
  gl_FragColor = vec4(col, t.a)*vc.a;
}`;

/* ---------- the atlas: eight coral pictures, a soft dot, plain white, turtle, ray and her tanks ---------- */
const CELL = {};
const cellAt = (name, x, y, w, h) => { CELL[name] = [x / 2048, y / 2048, (x + w) / 2048, (y + h) / 2048]; };
function makeAtlas(corals, turtle, ray, tanks) {
  const c = document.createElement('canvas'); c.width = c.height = 2048;
  const x = c.getContext('2d');
  corals.forEach((im, i) => { const cx = i % 4 * 512, cy = Math.floor(i / 4) * 512; x.drawImage(im, cx + 2, cy + 2, 508, 508); cellAt('c' + i, cx + 2, cy + 2, 508, 508); });
  const g = x.createRadialGradient(128, 1152, 0, 128, 1152, 120);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(8, 1032, 240, 240);
  cellAt('soft', 8, 1032, 240, 240);
  x.fillStyle = '#fff'; x.fillRect(256, 1024, 256, 256);
  cellAt('white', 350, 1120, 60, 60);
  x.drawImage(turtle, 4, 1284, 760, 760); cellAt('turtle', 4, 1284, 760, 760);
  x.drawImage(ray, 1028, 1028, 1016, 1016); cellAt('ray', 1028, 1028, 1016, 1016);
  const th = Math.min(760, Math.round(248 * tanks.height / tanks.width));
  x.drawImage(tanks, 772, 1284, 248, th); cellAt('tanks', 772, 1284, 248, th);
  return c;
}
function texture(img, mip) {
  const gl = G.gl, t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [['MIN_FILTER', mip ? 'LINEAR_MIPMAP_LINEAR' : 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']])
    gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  return t;
}

/* ---------- triangles in metres ---------- */
const STRIDE = 10, MAXV = 200000;
const Q = { d: new Float32Array(STRIDE * MAXV), n: 0 };
let WU = 0, WV = 0;                                     // the white texel, for plain coloured triangles
function vert(X, Y, Z, u, v, r, g, b, a, h) {
  if (Q.n >= MAXV) return;
  const d = Q.d; let i = Q.n++ * STRIDE;
  d[i++] = X; d[i++] = Y; d[i++] = Z; d[i++] = u; d[i++] = v; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a; d[i] = h;
}
/* a plain triangle; points are [X,Y,Z], colours [r,g,b] */
function tri(p, q, s, cp, cq, cs, a, h) {
  if (Q.n + 3 > MAXV) return;
  vert(p[0], p[1], p[2], WU, WV, cp[0], cp[1], cp[2], a, h);
  vert(q[0], q[1], q[2], WU, WV, cq[0], cq[1], cq[2], a, h);
  vert(s[0], s[1], s[2], WU, WV, cs[0], cs[1], cs[2], a, h);
}
/* a textured quad: corners top left, top right, bottom left, bottom right */
function quad(a, b, c, e, name, col, alpha, h, flip) {
  if (Q.n + 6 > MAXV) return;
  const t = CELL[name], l = flip ? t[2] : t[0], r = flip ? t[0] : t[2];
  const put = (p, u, v) => vert(p[0], p[1], p[2], u, v, col[0], col[1], col[2], alpha, h);
  put(a, l, t[1]); put(b, r, t[1]); put(c, l, t[3]); put(c, l, t[3]); put(b, r, t[1]); put(e, r, t[3]);
}
const card = (X, Y, Z, w, h, name, col, alpha, fog, flip) => quad([X - w, Y + h, Z], [X + w, Y + h, Z], [X - w, Y - h, Z], [X + w, Y - h, Z], name, col, alpha, fog, flip);
const dot = (X, Y, Z, r, col, alpha, fog) => card(X, Y, Z, r, r, 'soft', col, alpha, fog || 0);
const spot = (X, Y, Z, rx, rz, col, alpha, fog) => quad([X - rx, Y, Z + rz], [X + rx, Y, Z + rz], [X - rx, Y, Z - rz], [X + rx, Y, Z - rz], 'soft', col, alpha, fog || 0);

function flush() {
  if (!Q.n) return;
  const gl = G.gl, P = G.obj;
  gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, G.qbuf); gl.bufferData(gl.ARRAY_BUFFER, Q.d.subarray(0, Q.n * STRIDE), gl.STREAM_DRAW);
  const at = [['q', 3, 0], ['uv', 2, 12], ['c', 4, 20], ['h', 1, 36]];
  for (const [k, n, o] of at) { const l = P.a(k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, STRIDE * 4, o); }
  gl.bindTexture(gl.TEXTURE_2D, G.atlas);
  gl.drawArrays(gl.TRIANGLES, 0, Q.n); Q.n = 0;
  for (const [k] of at) gl.disableVertexAttribArray(P.a(k));
}
const haze = Z => sm(2.6, ZFAR - 1, Z) * .93;

/* ---------- the reef: every piece is made from where it stands, so none comes round again ---------- */
/* picture: 0 staghorn, 1 brain, 2 sea fan, 3 tube sponges, 4 table, 5 soft coral, 6 anemone, 7 mixed rock */
const ROWS = [
  { X: 1.02, gap: .55, h: [.18, .34], pick: [1, 6, 7, 1] },
  { X: 1.45, gap: .72, h: [.35, .70], pick: [0, 5, 3, 6, 7] },
  { X: 2.15, gap: .95, h: [.60, 1.30], pick: [2, 0, 4, 3, 5] },
  { X: 3.1, gap: 1.25, h: [.9, 1.9], pick: [4, 2, 7, 3] },
  { X: 4.6, gap: 1.6, h: [1.2, 2.7], pick: [7, 2, 4, 0] },
];
const KNOWN = new Map();
function coralAt(row, k) {
  const key = k * 16 + row, had = KNOWN.get(key);
  if (had) return had;
  if (KNOWN.size > 4000) KNOWN.clear();
  const R = ROWS[row >> 1], side = row & 1 ? 1 : -1, h = i => hash(k, row, i);
  const tall = lerp(R.h[0], R.h[1], h(3)), pic = R.pick[Math.floor(h(4) * R.pick.length)];
  const p = {
    k, row, side, pic, tall, W: k * R.gap + (h(2) - .5) * R.gap * .9 + (side > 0 ? R.gap / 2 : 0),
    X: side * (R.X + (h(1) - .5) * .42), flip: h(5) > .5, shade: .80 + .18 * h(6), soft: pic === 2 || pic === 5 || pic === 6,
  };
  KNOWN.set(key, p);
  return p;
}
function eachCoral(travel, rows, near, far, fn) {
  for (let row = 0; row < rows * 2; row++) {
    const { gap } = ROWS[row >> 1], shift = row & 1 ? gap / 2 : 0;
    for (let k = Math.ceil((travel + near - shift) / gap - .5); k <= Math.floor((travel + far - shift) / gap); k++) fn(coralAt(row, k));
  }
}
function drawCoral(p, Z, clock) {
  const fog = haze(Z), a = sm(ZFAR, ZFAR - 4, Z) * sm(NEAR, NEAR + .35, Z);
  if (a <= .003) return;
  const w = p.tall / 2, y0 = -.06 * p.tall, y1 = y0 + p.tall;
  const sway = p.soft ? (.035 * Math.sin(1.1 * clock - .9 * p.W + p.X) + .012 * Math.sin(2.3 * clock + p.k)) * p.tall : 0;
  const light = p.shade * (1 + .10 * Math.sin(clock * .9 + p.W * 3.1 + p.X * 2.3));
  spot(p.X, .004, Z, w * 1.1, w * .7, [.02, .08, .1], .5 * a, fog);
  quad([p.X - w + sway, y1, Z], [p.X + w + sway, y1, Z], [p.X - w, y0, Z], [p.X + w, y0, Z], 'c' + p.pic, [light * .80, light * .94, light], a, fog, p.flip);
}

/* motes drifting in the water, fixed in the water so they pass her as she walks */
function eachMote(travel, clock, fn) {
  for (let i = 0; i < 260; i++) {
    const h = j => hash(i, 3, j), span = 7;
    const Z = .9 + ((h(1) * span - travel) % span + span) % span;
    const X = (h(2) - .5) * 6 + .08 * Math.sin(clock * .3 + i), Y = ((h(3) * 2.8 - clock * .02 * (h(4) - .3)) % 2.8 + 2.8) % 2.8;
    fn(X, Y, Z, .004 + .006 * h(5), .30 * sm(.9, 1.6, Z) * sm(7.9, 6, Z) * sm(0, .2, Y) * sm(2.8, 2.6, Y));
  }
}

function initGL(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('This browser has WebGL switched off.');
  G.gl = gl; G.canvas = canvas;
  G.back = program(BACK_VS, BACK_FS); G.obj = program(OBJ_VS, OBJ_FS); G.herP = program(HER_VS, HER_FS);
  G.full = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.full);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  G.qbuf = gl.createBuffer(); G.hbuf = gl.createBuffer(); G.ibuf = gl.createBuffer();
  initHer(); initGear(); G.ship = texture(shipPicture(), true);
  gl.enable(gl.BLEND);
}

/* one frame of the world `w`, which the clock in app.js has set: travel, clock, fish, gaze, pace */
function render(art, w) {
  const gl = G.gl, her = art.her, { travel, clock } = w;
  gl.viewport(0, 0, G.canvas.width, G.canvas.height);
  const falls = footfalls(her, travel / V);
  const P = G.back; gl.useProgram(P.p); gl.blendFunc(gl.ONE, gl.ZERO);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.full); gl.enableVertexAttribArray(P.a('q')); gl.vertexAttribPointer(P.a('q'), 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(P.u.travel, travel); gl.uniform1f(P.u.clock, clock); gl.uniform1f(P.u.shipX, shipAt(travel));
  gl.bindTexture(gl.TEXTURE_2D, G.ship);
  gl.uniform3fv(P.u['feet[0]'], new Float32Array(falls.flatMap(s => [s.X, s.s, s.age])));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(P.a('q'));
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const items = [];
  eachCoral(travel, ROWS.length, NEAR, ZFAR, p => { const Z = p.W - travel; if (Z > NEAR && Z < ZFAR && Math.abs(p.X) - p.tall / 2 < Z * ASP / 2 + .1) items.push([Z, () => drawCoral(p, Z, clock)]); });
  fishItems(w, items);
  animalItems(w, items);
  eachMote(travel, clock, (X, Y, Z, r, a) => items.push([Z, () => dot(X, Y, Z, r, [.8, .95, .92], a, 0)]));
  items.sort((a, b) => b[0] - a[0]);
  for (const it of items) if (it[0] >= Z0) it[1]();
  flush();
  drawHer(her, w);
  for (const it of items) if (it[0] < Z0) it[1]();
  flush();
}
