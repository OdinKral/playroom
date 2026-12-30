/* She walks: one engine. Units are picture heights: x runs 0..ASP, y runs 0..1 downward.
   Ground plane seen by a camera of height H (metres), focal length 1: a point Z metres away sits at y = hz + H/Z. */
'use strict';
const ASP = 832 / 1024, H = .605, V = 1.38, K = V / H;   // V: her walking speed in m/s
const CADENCE = 1.84, TC = 2 / CADENCE, STANCE = .6, TF = .95;  // steps/s, gait period, share on the ground, flow period
const CX = ASP / 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = v => v - Math.floor(v);
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const reseed = s => { seed = s * 7919 + 17; for (let i = 0; i < 5; i++) rnd(); };

const G = {};  // gl state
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

const WORLD_VS = `attribute vec2 q; varying vec2 p;
void main(){ p = vec2((q.x*.5+.5)*${ASP.toFixed(6)}, .5-q.y*.5); gl_Position = vec4(q,0.,1.); }`;

/* The walk forward: each pixel looks back along its ray, p_src = c + (p - c) / (1 + d/Z), d = V*tau.
   Two copies half a cycle apart cross-fade, so the jump back to tau = 0 happens while that copy is invisible. */
const WORLD_FS = `precision highp float; varying vec2 p;
uniform sampler2D world; uniform float t, hz, wallW, far, cloud, fx, wild, travel, time; uniform vec3 feet[6]; uniform float gal, roll;
const float H=${H.toFixed(3)}, K=${K.toFixed(5)}, TF=${TF.toFixed(3)}, CX=${CX.toFixed(6)}, ASP=${ASP.toFixed(6)};
float hash(vec2 v){ v = mod(v, 289.); return fract(sin(dot(v, vec2(12.9898,78.233)))*43758.5453); }
float noise(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
// our galaxy from the inside: a flat disc, so it looks like a strip. d is a direction, turned with the sky
float n3(vec3 v){ float z=floor(v.z), f=v.z-z; f=f*f*(3.-2.*f); return mix(noise(v.xy+z*vec2(37.,17.)), noise(v.xy+(z+1.)*vec2(37.,17.)), f); }
vec3 milky(vec2 q){
  vec3 d = normalize(vec3(q.x-CX, max(hz-q.y,0.), .62)); float c=cos(roll), s=sin(roll);
  d = vec3(d.x, d.y*c - d.z*s, d.z*c + d.y*s);
  float la = dot(d, vec3(.968,.100,.230)); if(abs(la)>.5) return vec3(0.);
  float lon = atan(dot(d, vec3(.0,.917,-.399)), dot(d, vec3(-.251,.386,.888)));
  float a = n3(d*5.), b = n3(d*12.+5.), g = n3(d*27.+9.), cloud = a*.45+b*.33+g*.22;
  float w = la + (a-.5)*.10, core = .55+.45*cos(lon-.6);
  float body = exp(-w*w/(.007+.010*core)), heart = exp(-w*w/.0016)*core;
  float lane = smoothstep(.46,.60, b*.5+a*.25+g*.25)*exp(-(w-.012)*(w-.012)/.0016);
  vec3 col = mix(vec3(.13,.17,.32), vec3(.34,.27,.27), core)*body*(.1+1.5*cloud*cloud*1.6) + vec3(.36,.25,.17)*heart*(.25+cloud);
  col *= 1.-.85*lane;
  for(int k=0;k<2;k++){                                   // the dust is stars: thousands of points too faint to tell apart
    float F = k==0 ? 210. : 120.; vec2 v = vec2(lon*F, la*F), id = floor(v), f = fract(v)-.5; float h = hash(id+float(k)*51.);
    vec2 o = (vec2(hash(id+7.), hash(id+13.))-.5)*.6; float on = step(1.-(.05+.42*body*(.4+cloud)), h)*(1.-.8*lane);
    col += on*smoothstep(.34,.0,length(f-o))*mix(vec3(.55,.62,.85), vec3(.85,.72,.58), hash(id+3.))*(.25+.75*hash(id+21.))*(k==0?.55:.8);
  }
  return col*smoothstep(.0,.22,hz-.05-q.y);
}
void main(){
  vec2 c = vec2(CX, hz), r = p - c;
  if(fx > 1.5 && fx < 2.5){                              // the salt mirror: nothing stretched. A still sky, and a floor worked out per pixel
    if(r.y <= .0){ vec3 w0 = texture2D(world, vec2(p.x/ASP, p.y)).rgb; if(gal>.004) w0 += milky(p)*gal*(1.-w0); gl_FragColor = vec4(w0, 1.); return; }
    float ry = max(r.y, .0008), Z = H/ry; vec2 g = vec2(r.x*Z, Z + travel);
    float px = Z*Z/H/1024.;                              // how many metres one pixel covers here
    vec2 sl = vec2(0.);                                  // slope of the water: a slow breath of wind, then her footfalls
    for(int i=0;i<4;i++){ float fi=float(i), a=.7+fi*1.9, k=7.+5.*fi; vec2 d=vec2(cos(a),sin(a));
      sl += d*cos(dot(d,g)*k + time*(1.1+.5*fi) + fi*2.)*(.0035+.006*wild)*exp(-k*px*1.5); }
    float lip = 0.;
    for(int i=0;i<6;i++){ vec2 q=g-feet[i].xy; float R=length(q), age=feet[i].z, u=R-.50*age;
      float e = exp(-u*u/.012)*exp(-age*1.0)*smoothstep(0.,.08,age)/(1.+R*1.2)*exp(-px*14.);
      float w = cos(u*39.27)*e; sl += q/max(R,.02)*w*.10; lip += w; }
    vec2 v = g*1.55, ip=floor(v), f=fract(v); float m1=8., m2=8.; vec2 id=vec2(0.);   // salt dries into plates; their raised rims stay above the water
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 n=vec2(float(x),float(y));
      vec2 o=vec2(hash(ip+n), hash(ip+n+17.3))*.86+.07; float dd=length(n+o-f);
      if(dd<m1){ m2=m1; m1=dd; id=ip+n; } else if(dd<m2) m2=dd; }
    float grain = noise(g*26.)*.6 + noise(g*61.)*.4, wide = .035+.05*noise(g*3.1);
    float rim = (1.-smoothstep(wide*.35, wide+px*1.6, m2-m1)) * wide/(wide+px*1.6);
    rim *= .35+.9*noise(g*5.+3.);
    vec2 m = vec2(p.x + sl.x*.55, 2.*hz - p.y - sl.y*(.25+ry)*1.3);
    vec3 sky = texture2D(world, vec2(clamp(m.x/ASP,.002,.998), clamp(m.y,.01,hz-.004))).rgb;
    if(gal>.004) sky += milky(vec2(m.x, clamp(m.y,.0,hz)))*gal*(1.-sky)*.85;
    float fres = mix(.62, .96, smoothstep(.30, .0, ry));
    float film = .5+.5*noise(g*1.3+40.);
    vec3 bed = vec3(.105,.135,.20)*(.55+.55*grain*exp(-px*20.)+.35*hash(id+5.)*exp(-px*4.))*film*smoothstep(-.02,.22,ry);
    vec3 col = sky*fres + bed;
    col += vec3(.52,.44,.56)*max(lip,0.)*.42 - vec3(.10,.09,.08)*max(-lip,0.)*.6;
    vec3 salt = vec3(.40,.40,.52)*(.55+.6*grain)*mix(1.,.72,smoothstep(.05,.35,ry));
    col = mix(col, salt, clamp(rim,0.,1.)*.62*smoothstep(.004,.05,ry));
    float shore = smoothstep(.010,.0,ry); col = mix(col, texture2D(world, vec2(p.x/ASP, p.y)).rgb, shore);
    gl_FragColor = vec4(col,1.); return;
  }
  float floorZ = max(r.y, 0.) / H;                      // 1/Z on the ground
  float wallZ = max(abs(r.x) - .05, 0.) / (wallW*1.7) * smoothstep(-.55,-.15,r.y);
  float invZ = max(max(floorZ, wallZ), far);
  float d = K*H;                                        // metres per second
  float off = noise(p*2.)*.07*smoothstep(0.,.25,abs(r.x)-.12);
  vec3 col = vec3(0.); float W = 0.;
  for(int i=0;i<2;i++){
    float ph = fract(t/TF + off + float(i)*.5);
    float w = smoothstep(.28,.72, 1.-abs(2.*ph-1.));
    vec2 s = c + r / (1. + d*ph*TF*invZ);
    if(cloud > 0. && p.y < hz-.1){ s.x += (ph-.5)*cloud*(hz-p.y); }
    col += w*texture2D(world, vec2(s.x/ASP, s.y)).rgb; W += w;
  }
  col /= W;
  if(r.y > .012){                                        // world coordinates on the ground, in metres
    float Z = H/r.y; vec2 g = vec2(r.x*Z, Z + travel);
    float fade = smoothstep(.012,.09,r.y);
    if(fx > .5 && fx < 1.5) fade = smoothstep(.13,.3,r.y) * smoothstep(2.,1.,abs(g.x));                 // finer than a pixel further off
    if(fx > .5 && fx < 1.5){                             // caustics: I = 1/|det(1 + D*Hess h)|
      float hxx=0., hyy=0., hxy=0.;
      for(int i=0;i<6;i++){
        float fi=float(i), a=fi*1.0472+.4*sin(fi*7.), k=5.+1.9*fi, om=sqrt(9.81*k)*.22;
        vec2 kv=k*vec2(cos(a),sin(a));
        float s=-sin(dot(kv,g) - om*time + fi*2.1) * (.115/(k*k));
        hxx+=s*kv.x*kv.x; hyy+=s*kv.y*kv.y; hxy+=s*kv.x*kv.y;
      }
      float D = 2.2 + wild;
      float det = (1.+D*hxx)*(1.+D*hyy) - D*D*hxy*hxy;
      float I = clamp(.34/(abs(det)+.11) - .28, 0., 2.2);
      col += vec3(.45,.85,.75)*I*fade*(.3+.3*wild);
    }
    if(fx > 7.5 && fx < 8.5){                            // coloured light through glass: I = I0 exp(-a d)
      vec2 q = vec2(g.x*1.5, g.y*1.5), i=floor(q), f=fract(q); float m1=8., m2=8.; vec2 id=vec2(0.);
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 n=vec2(float(x),float(y));
        vec2 o=vec2(hash(i+n), hash(i+n+17.3)); float dd=length(n+o-f);
        if(dd<m1){m2=m1; m1=dd; id=i+n;} else if(dd<m2) m2=dd; }
      float h=hash(id+3.1);
      vec3 alpha = h<.34 ? vec3(.2,2.4,2.6) : h<.67 ? vec3(2.6,1.6,.15) : vec3(.15,.6,2.8);
      float thick = .5+hash(id+9.);
      float pane = smoothstep(.02,.09,m2-m1);
      float beam = smoothstep(1.9,.2,abs(g.x-.35*sin(g.y*.6))) * smoothstep(.25,.7, noise(vec2(g.x*.7,g.y*.45)));
      col += exp(-alpha*thick)*pane*beam*fade*(.28+.3*wild);
    }
    if(fx > 8.5){                                        // sand on a ringing plate gathers where u = 0
      float m=3., n=5., Lx=1.9;
      float x=3.14159*g.x/Lx, y=3.14159*g.y/Lx;
      float mm = mix(2., m, step(.5, fract(time/16.)));
      float u = cos(n*x)*cos(mm*y) - cos(mm*x)*cos(n*y);
      float grain = .6+.4*hash(floor(g*140.));
      float line = exp(-u*u/(.006+.012*wild));
      col += vec3(1.,.86,.55)*line*grain*fade*.5*smoothstep(2.1,1.2,abs(g.x));
      col *= 1. - .14*fade*smoothstep(.6,1.6,abs(u))*(.5+.5*sin(time*9.));
    }
  }
  gl_FragColor = vec4(col,1.);
}`;

const SPR_VS = `attribute vec2 q; attribute vec4 c; attribute vec2 e; varying vec4 vc; varying vec2 ve;
void main(){ vc=c; ve=e; gl_Position=vec4(q.x/${ASP.toFixed(6)}*2.-1., 1.-q.y*2., 0., 1.); }`;
const SPR_FS = `precision mediump float; varying vec4 vc; varying vec2 ve;
void main(){ float a = vc.a * (1.-smoothstep(.35,1.,length(ve))); gl_FragColor = vec4(vc.rgb*a, a); }`;

const HER_VS = `attribute vec2 q; attribute vec2 uv; varying vec2 v; varying vec2 p;
void main(){ v=uv; p=q; gl_Position=vec4(q.x/${ASP.toFixed(6)}*2.-1., 1.-q.y*2., 0., 1.); }`;
const HER_FS = `precision highp float; varying vec2 v; varying vec2 p;
uniform sampler2D her; uniform vec3 tint, rim; uniform float time, caust, foot, hz, mir;
void main(){
  if(mir > .5){ float d = max(p.y-foot,0.); vec2 q = v + vec2(sin(p.y*150.-time*2.6+sin(p.x*22.+time))*.010 + sin(p.y*61.+time*1.7)*.008, 0.)*smoothstep(0.,.08,d);
    vec4 m = texture2D(her, q); float a = m.a*mix(.66,.34,smoothstep(0.,.17,d)); gl_FragColor = vec4(m.rgb*tint*vec3(.50,.52,.68)*a, a); return; }
  vec4 c = texture2D(her, v);
  vec3 col = c.rgb*tint;
  float edge = c.a - texture2D(her, v+vec2(.012,-.006)).a;
  col += rim*max(edge,0.)*c.a;
  col *= 1. - .22*smoothstep(foot-.09, foot, p.y);
  if(caust>0.){ float s = sin(p.x*63.+time*1.7+sin(p.y*31.-time))*sin(p.y*47.-time*2.1+sin(p.x*29.+time*1.3));
    col += vec3(.3,.6,.55)*pow(max(s,0.),3.)*caust*(1.-p.y*.6); }
  gl_FragColor = vec4(col*c.a, c.a);
}`;

/* soft shapes, batched */
const S = { d: new Float32Array(8 * 6 * 9000), n: 0 };
function vert(x, y, r, g, b, a, ex, ey) {
  if (S.n * 8 >= S.d.length) return;
  const d = S.d, i = S.n * 8;
  d[i] = x; d[i + 1] = y; d[i + 2] = r; d[i + 3] = g; d[i + 4] = b; d[i + 5] = a; d[i + 6] = ex; d[i + 7] = ey; S.n++;
}
function quad(p, c, a, e) {  // four corners, with edge coordinates for soft falloff
  for (const i of [0, 1, 2, 2, 1, 3]) vert(p[i][0], p[i][1], c[0], c[1], c[2], a, e[i][0], e[i][1]);
}
const E4 = [[-1, -1], [1, -1], [-1, 1], [1, 1]], EL = [[0, -1], [0, -1], [0, 1], [0, 1]];
const D = {
  dot(x, y, r, c, a, ry) { ry = ry || r; quad([[x - r, y - ry], [x + r, y - ry], [x - r, y + ry], [x + r, y + ry]], c, a, E4); },
  line(x0, y0, x1, y1, w, c, a) {
    let dx = x1 - x0, dy = y1 - y0; const l = Math.hypot(dx, dy) || 1e-6, nx = -dy / l * w, ny = dx / l * w;
    quad([[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x0 + nx, y0 + ny], [x1 + nx, y1 + ny]], c, a, EL);
  },
  path(pts, w, c, a) { for (let i = 1; i < pts.length; i++) D.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], w, c, a); },
  tri(p0, p1, p2, c, a) { for (const p of [p0, p1, p2]) vert(p[0], p[1], c[0], c[1], c[2], a, 0, 0); },
  flush(add) {
    if (!S.n) return;
    const gl = G.gl, P = G.spr;
    gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, G.sbuf); gl.bufferData(gl.ARRAY_BUFFER, S.d.subarray(0, S.n * 8), gl.STREAM_DRAW);
    for (const [k, n, o] of [['q', 2, 0], ['c', 4, 8], ['e', 2, 24]]) { const l = P.a(k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); }
    gl.blendFunc(gl.ONE, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, S.n); S.n = 0;
  }
};

/* ground helpers: metres <-> picture */
const gp = (X, Z, hz) => [CX + X / Z, hz + H / Z];

/* One leg. While planted, the foot obeys the ground's own equation 1/(y-hz) = 1/(y0-hz) - K*t, so it cannot skate. */
function footAt(phase, y0, hz) {
  const half = K * STANCE * TC / 2, i0 = 1 / (y0 - hz);
  const ys = u => hz + 1 / (i0 + half - 2 * half * u);   // u = 0..1 through stance, passing y0 in the middle
  if (phase < STANCE) return { dy: ys(phase / STANCE) - y0, lift: 0, down: 1 };
  const u = (phase - STANCE) / (1 - STANCE), e = u * u * (3 - 2 * u);
  return { dy: ys(1) + (ys(0) - ys(1)) * e - y0, lift: Math.sin(Math.PI * u), down: 0 };
}

const NX = 44, NY = 90;
function herMesh(w, t, wild) {
  const her = w.her, sc = w.size / her.h, W = her.w * sc, Hh = w.size, x0 = CX - her.mid * W + (w.dx || 0), top = w.foot - Hh + (w.pad || 0);
  const g = frac(t / TC), L = footAt(g, w.foot, w.hz), R = footAt(frac(g + .5), w.foot, w.hz);
  const bob = .0055 * Math.cos(4 * Math.PI * (g - .05)), sway = .007 * Math.sin(2 * Math.PI * (g + .05));
  const V_ = G.hv, hem = w.hem;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const u = i / NX, v = j / NY, k = (j * (NX + 1) + i) * 4, side = u - her.mid;
    const bw = .26 - .215 * sm(hem - .03, hem + .06, v);   // cloth shares both legs broadly, so the hem cannot tear
    const lw = 1 - sm(-bw, bw, side), rw = 1 - lw;
    const legs = sm(hem - .17, .93, v);                 // nothing above the knee-line shears with the feet
    const dyL = L.dy - .02 * L.lift, dyR = R.dy - .02 * R.lift;   // full ground speed at the sole
    let x = x0 + u * W, y = top + v * Hh;
    y += legs * (lw * dyL + rw * dyR) - bob * (1 - sm(.86, .97, v));
    x += sway * (1 - sm(.75, .98, v));
    const cloth = sm(.45, hem, v) * (1 - sm(hem, hem + .07, v));
    x += cloth * (.0065 + .004 * wild) * Math.sin(2 * Math.PI * (t / TC) - v * 7 + side * 3) * (.6 + Math.abs(side) * 2);
    y += cloth * sm(0, .25, Math.abs(side)) * .35 * (side < 0 ? dyL : dyR) * .5;
    const arm = sm(.19, .33, Math.abs(side)) * sm(.24, .5, v) * (1 - sm(.6, .68, v));
    y += arm * .009 * Math.sin(2 * Math.PI * g) * (side < 0 ? -1 : 1);
    x += (1 - sm(.1, .36, v)) * sm(.03, .2, v) * .003 * Math.sin(2 * Math.PI * t / TC - v * 9);
    if (w.held && u > w.held[0] && v > w.held[1]) {      // what she carries swings as one rigid piece with the hand
      x = x0 + u * W + sway + .004 * Math.sin(2 * Math.PI * g); y = top + v * Hh - bob + .009 * Math.sin(2 * Math.PI * g);
    }
    V_[k] = x; V_[k + 1] = y; V_[k + 2] = u; V_[k + 3] = v;
    if (w.split) {                                       // two layers: boots walk, cloth hangs over them and only sways
      const s0 = side < 0 ? -1 : 1, F = s0 < 0 ? L : R, yr = top + v * Hh, z = 1 + .55 * ((w.foot + F.dy - w.hz) / (w.foot - w.hz) - 1);   // a nearer boot is a little bigger
      const cx = x0 + (her.mid + s0 * .125) * W, bx = cx + (x0 + u * W - cx) * z + sway * .25, gy = w.foot + F.dy, by = gy + (yr - w.foot) * z - .02 * F.lift;
      G.bv[k] = bx; G.bv[k + 1] = by; G.bv[k + 2] = u; G.bv[k + 3] = v;
      G.nv[k] = bx; G.nv[k + 1] = 2 * gy - by; G.nv[k + 2] = u; G.nv[k + 3] = v;
      // cloth hangs: a row never stretches, it only slides sideways, and the lower it is the later it follows (the first walker's coat)
      const q = clamp(v / (hem + .04), 0, 1.05), steps = 2 * t / TC, low = Math.max(0, q - .45) / .55, cape = sm(.2, .3, Math.abs(side));
      x = x0 + u * W + sway * (.4 + .6 * Math.min(1, q * 1.3))
        + (Math.sin(steps * Math.PI - (q - .45) * (2.4 + cape * .9)) * (.0125 + .002 * cape) + Math.sin(t * 1.9 + q * 5) * .0016) * Math.pow(low, 1.4);
      y = yr - bob;
      const am = sm(.19, .33, Math.abs(side)) * sm(.24, .5, v) * (1 - sm(.6, .72, v)); y += am * .006 * Math.sin(2 * Math.PI * g) * (side < 0 ? -1 : 1);
      V_[k] = x; V_[k + 1] = y;
      G.mv[k] = x; G.mv[k + 1] = 2 * w.foot - y; G.mv[k + 2] = u; G.mv[k + 3] = v;
    }
  }
  const foot = (leg, s) => ({ x: CX + (w.dx || 0) + s * w.stanceW + sway * .1, y: w.foot + leg.dy - .02 * leg.lift - .006, lift: leg.lift, down: leg.down });
  return { L: foot(L, -1), R: foot(R, 1), W, x0, top, sway, bob, g };
}

function texture(img, premult) {
  const gl = G.gl, t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premult);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']])
    gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  return t;
}

function initGL(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('This browser has WebGL switched off.');
  G.gl = gl; G.canvas = canvas;
  G.world = program(WORLD_VS, WORLD_FS); G.spr = program(SPR_VS, SPR_FS); G.her = program(HER_VS, HER_FS);
  G.qbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.qbuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  G.sbuf = gl.createBuffer(); G.hbuf = gl.createBuffer(); G.ibuf = gl.createBuffer();
  G.hv = new Float32Array((NX + 1) * (NY + 1) * 4); for (const k of ['mv', 'bv', 'nv']) G[k] = new Float32Array((NX + 1) * (NY + 1) * 4);
  const ix = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  G.ni = ix.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
}

function off(P, names) { for (const k of names) G.gl.disableVertexAttribArray(P.a(k)); }

function drawHer(w, st, verts, tex, mir) {
  const gl = G.gl, P = G.her; gl.useProgram(P.p); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.hbuf); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STREAM_DRAW);
  gl.enableVertexAttribArray(P.a('q')); gl.vertexAttribPointer(P.a('q'), 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(P.a('uv')); gl.vertexAttribPointer(P.a('uv'), 2, gl.FLOAT, false, 16, 8);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ibuf); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1f(P.u.mir, mir); gl.uniform3fv(P.u.tint, w.tint); gl.uniform3fv(P.u.rim, w.rim.map(v => v * .4)); gl.uniform1f(P.u.time, st.time);
  gl.uniform1f(P.u.caust, 0); gl.uniform1f(P.u.foot, w.foot); gl.uniform1f(P.u.hz, w.hz);
  gl.drawElements(gl.TRIANGLES, G.ni, gl.UNSIGNED_SHORT, 0); off(P, ['q', 'uv']);
}

/* one frame: world, things behind her, shadows, her, things in front */
function render(w, st) {
  const gl = G.gl, t = st.t;
  gl.viewport(0, 0, G.canvas.width, G.canvas.height);
  let P = G.world; gl.useProgram(P.p); gl.blendFunc(gl.ONE, gl.ZERO);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.qbuf); gl.enableVertexAttribArray(P.a('q')); gl.vertexAttribPointer(P.a('q'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, w.tex);
  const U = P.u;
  gl.uniform1f(U.t, t); gl.uniform1f(U.hz, w.hz); gl.uniform1f(U.wallW, w.wallW); gl.uniform1f(U.far, w.far || 0);
  gl.uniform1f(U.cloud, w.cloud || 0); gl.uniform1f(U.fx, w.fx || 0); gl.uniform1f(U.wild, st.wild); gl.uniform1f(U.travel, V * t); gl.uniform1f(U.time, st.time); gl.uniform1f(U.gal, st.gal || 0); gl.uniform1f(U.roll, st.roll || 0);
  if (w.mirror) {                                        // where and when each foot last came down: metres, and seconds ago
    const a = new Float32Array(18), h0 = K * STANCE * TC / 2, Zf = H * (1 / (w.foot - w.hz) + h0), n0 = Math.floor(t / (TC / 2));
    for (let i = 0; i < 6; i++) { const n = n0 - i, t0 = n * TC / 2, s = (n & 1) ? 1 : -1; a[i * 3] = s * w.stanceW * Zf; a[i * 3 + 1] = Zf + V * t0; a[i * 3 + 2] = t0 < 0 ? 99 : t - t0; }
    gl.uniform3fv(U['feet[0]'], a);
  }
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); off(P, ['q']);

  const m = herMesh(w, t, st.wild); st.mesh = m;
  if (w.back) w.back(D, st);
  D.flush(false);
  if (w.glow) { w.glow(D, st); D.flush(true); }
  if (w.mirror) { drawHer(w, st, G.nv, w.her.boots, 1); drawHer(w, st, G.mv, w.her.cloth, 1); }
  for (const f of [m.L, m.R]) D.dot(f.x, f.y - .004 + f.lift * .012, .045, [0, 0, 0], (w.shadow || .5) * (1 - f.lift * .6), .012);
  D.dot(CX + (w.dx || 0), w.foot - .004, .11, [0, 0, 0], (w.shadow || .5) * .45, .022);
  D.flush(false);

  drawHer(w, st, G.bv, w.her.boots, 0); drawHer(w, st, G.hv, w.her.cloth, 0);

  if (w.front) { w.front(D, st); D.flush(false); }
  if (w.shine) { w.shine(D, st); D.flush(true); }
  if (st.math) overlay(w, st);
}

/* what the math switch draws on the picture: the ground's motion field, the horizon, and the planted foot's path */
function overlay(w, st) {
  const c = w.dark === false ? [.05, .25, .5] : [1, .82, .45];
  D.line(0, w.hz, ASP, w.hz, .0012, c, .5);
  D.dot(CX, w.hz, .007, c, 1);
  for (const X of [-1.8, -1.2, -.6, .6, 1.2, 1.8]) for (let k = 0; k < 6; k++) {
    const Z = 7.2 - frac(st.t * V / 6 + k / 6) * 6;
    const a = gp(X, Z, w.hz), b = gp(X, Z - V * .22, w.hz);
    if (a[1] < 1) { D.line(a[0], a[1], b[0], b[1], .0022, c, .8); D.dot(b[0], b[1], .0045, c, .95); }
  }
  const m = st.mesh;
  for (const f of [m.L, m.R]) { D.dot(f.x, f.y, .012, f.down ? [.3, 1, .6] : [1, .5, .3], .95); }
  D.flush(false);
}
