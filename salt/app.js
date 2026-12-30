/* doors, controls, clock, sound */
'use strict';
const $ = id => document.getElementById(id);
const ART = {};
const APP = { i: -1, w: null, st: null, speed: 1, wild: .25, gal: 0, math: false, frozen: false, frames: 0, err: '' };
window.ART = ART;

function script(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('missing ' + src)); document.body.append(s); }); }
function image(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('bad picture')); i.src = src; }); }

async function load(w) {
  if (w.tex) return;
  if (!ART[w.id]) await script(`art/${w.id}.js`);
  await script(`art/${w.id}-split.js`);
  const a = ART[w.id], b = ART[w.id + '-split'], [wi, hi, ci, bi] = await Promise.all([image(a.world), image(a.her), image(b.cloth), image(b.boots)]);
  w.tex = texture(wi, false);
  w.her = { cloth: texture(ci, true), boots: texture(bi, true), w: hi.width, h: hi.height, mid: a.mid };
}

function fresh(w) {
  const st = { t: 0, time: 0, dt: 1 / 60, wild: APP.wild, math: APP.math, s: {}, w };
  if (w.init) w.init(st);
  return st;
}
function advance(st, dt) {
  st.dt = dt; st.wild = APP.wild; st.math = APP.math; st.t += dt * APP.speed; st.time += dt;
  if (st.w.step) st.w.step(st);
}

async function enter(i) {
  i = (i + WORLDS.length) % WORLDS.length;
  const w = WORLDS[i]; APP.i = i; APP.w = null;
  $('room').hidden = false;
  $('title').textContent = w.name; $('subtitle').textContent = w.sub;
  try { await load(w); } catch (e) { APP.err = e.message; $('title').textContent = 'Could not open: ' + e.message; return; }
  if (APP.i !== i) return;
  APP.st = fresh(w); APP.w = w; APP.frames = 0;
  setSky(APP.gal);
  Sound.world(w);
}

let last = 0, lastStep = 0, shown = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000 || 1 / 60); last = now;
  const w = APP.w; if (!w || APP.frozen) return;
  const st = APP.st;
  advance(st, dt);
  render(w, st); APP.frames++;
  const step = Math.floor(st.t / (TC / 2));
  if (step !== lastStep) { lastStep = step; Sound.step(w); }
  if (APP.math && now - shown > 200) {
    shown = now;
    $('live').textContent = w.live(st);
    $('walk').textContent = `ground: 1/(y−hz) = 1/(y₀−hz) − (v/H)t · v = ${(V * APP.speed).toFixed(2)} m/s · ${(CADENCE * 60 * APP.speed).toFixed(0)} steps a minute · her planted foot follows the same line`;
  }
}

/* sound: made here, no files */
const Sound = {
  on: false, ac: null, bus: null,
  toggle() {
    this.on = !this.on;
    if (this.on && !this.ac) {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.ac.createGain(); this.out.gain.value = .5; this.out.connect(this.ac.destination);
      const n = this.ac.sampleRate * 2, b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    }
    if (this.ac) this.on ? this.ac.resume() : this.ac.suspend();
    this.world(APP.w);
    return this.on;
  },
  world(w) {
    if (this.bus) { this.bus.disconnect(); this.bus = null; }
    if (!this.on || !w) return;
    const ac = this.ac, bus = this.bus = ac.createGain(); bus.connect(this.out);
    const hiss = (f, q, g, rate) => {
      const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), a = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
      s.buffer = this.noise; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; a.gain.value = g;
      l.frequency.value = rate; lg.gain.value = f * .35; l.connect(lg).connect(fl.frequency);
      s.connect(fl).connect(a).connect(bus); s.start(); l.start();
    };
    const tone = (f, g, rate) => {
      const o = ac.createOscillator(), a = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
      o.frequency.value = f; a.gain.value = g; l.frequency.value = rate; lg.gain.value = g * .8; l.connect(lg).connect(a.gain);
      o.connect(a).connect(bus); o.start(); l.start();
    };
    const K_ = { water: [[260, .8, .25, .13]], night: [[900, 2, .03, .05]], clock: [[400, 1, .02, .1]], wind: [[500, .7, .22, .17], [1400, 3, .03, .09]],
      wood: [[2600, 6, .03, .4]], paper: [[700, 1, .04, .08]], glass: [[1800, 3, .02, .2]], hall: [[300, 1, .06, .07]], strings: [] }[w.tone];
    K_.forEach(a => hiss(...a));
    const chord = { night: [220, 330, 495], glass: [261.6, 392, 659], hall: [147, 220, 294], wood: [196, 294], paper: [293.7], water: [110, 165], strings: [110, 220, 330, 440, 550] }[w.tone] || [];
    chord.forEach((f, i) => tone(f, .07 / (1 + i * .7), .09 + i * .13));
  },
  step(w) {
    if (!this.on || !this.bus) return;
    const ac = this.ac, t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = { water: 250, paper: 900, hall: 1600, clock: 1500, night: 1200 }[w.tone] || 650;
    g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .13);
    s.connect(f).connect(g).connect(this.bus); s.start(t, Math.random()); s.stop(t + .15);
    if (w.tone === 'clock') { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = 2100; a.gain.setValueAtTime(.05, t); a.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(a).connect(this.bus); o.start(t); o.stop(t + .06); }
  }
};

/* for checking: render the exact frame at a given second */
APP.seek = async (i, sec) => {
  await enter(i); APP.frozen = true;
  const st = APP.st = fresh(APP.w);
  while (st.time < sec - 1e-6) advance(st, 1 / 60);
  render(APP.w, st);
  return true;
};
/* for checking: a planted sole must keep its place on the ground (Z + V t = constant). Read off the drawn mesh. */
APP.skate = async i => {
  await APP.seek(i, 2);
  const w = WORLDS[i]; let worst = 0, n = 0;
  const sole = (t, side) => { herMesh(w, t, .5); const at = v => G.bv[(v * (NX + 1) + Math.round((w.her.mid + side * .12) * NX)) * 4 + 1], v = (1 - w.pad / w.size) * NY, j = Math.floor(v); return at(j) + (at(j + 1) - at(j)) * (v - j); };
  const Z = (t, side) => H / (sole(t, side) - w.hz) + V * t;
  for (let k = 0; k < 60; k++) for (const [side, off] of [[-1, 0], [1, .5]]) {
    const t0 = 2 + k * .0181, t1 = t0 + .05, g0 = frac(t0 / TC + off), g1 = frac(t1 / TC + off);
    if (g0 < STANCE && g1 < STANCE && g1 > g0) { worst = Math.max(worst, Math.abs(Z(t1, side) - Z(t0, side)) / (V * .05)); n++; }
  }
  return [worst, n];
};
APP.enter = enter; APP.Sound = Sound; window.APP = APP;

function setSky(k) {
  APP.gal = k; const s = WORLDS[0].skies[k];
  $('sky').textContent = k ? 'Turning sky' : 'Milky Way'; $('subtitle').textContent = s.sub;
  $('eq').innerHTML = s.eq.map(e => `<div>${e}</div>`).join(''); $('say').textContent = s.say; mark();
}
function mark() { const h = (APP.gal ? 'milkyway' : '') + (APP.math ? '-math' : ''); history.replaceState(null, '', h ? '#' + h : location.pathname); }

function setMath(on) {
  APP.math = on; $('math').hidden = !on; $('mathb').classList.toggle('on', on); $('mathb').textContent = on ? 'Hide the math' : 'Show the math';
  if (APP.w) mark();
  shown = 0;
}

addEventListener('error', e => { APP.err = e.message; });
try {
  initGL($('view'));
  const pause = on => { APP.frozen = on; $('pause').textContent = on ? 'Walk' : 'Stand still'; };
  $('sky').onclick = () => { setSky(APP.gal ? 0 : 1); if (APP.frozen) { APP.st.gal = APP.gal; render(APP.w, APP.st); } };
  $('pause').onclick = () => pause(!APP.frozen);
  $('mathb').onclick = () => setMath(!APP.math);
  $('sound').onclick = () => { $('sound').textContent = Sound.toggle() ? 'Sound on' : 'Sound off'; };
  $('speed').oninput = e => { APP.speed = +e.target.value; };
  $('wild').oninput = e => { APP.wild = +e.target.value; };
  addEventListener('keydown', e => { if (e.key === 'm') setMath(!APP.math); });
  requestAnimationFrame(loop);
  if (location.hash.includes('milky')) APP.gal = 1;
  if (location.hash.includes('math')) setMath(true);
  enter(0).then(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { advance(APP.st, 1 / 60); render(APP.w, APP.st); pause(true); } });
} catch (e) { APP.err = e.message; document.body.textContent = e.message; }
