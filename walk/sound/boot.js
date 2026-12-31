// The small sound bar above the walk, live playing, and offline recording (window.record).
// Reads the scene's own globals (plants, prints, T, world); writes none of them.
import { makeMaster } from './engine.js?v=2';
import { SKETCHES } from './sketches.js?v=3';
import { strideClock, makeSteps } from './steps.js?v=3';

const scene = () => ({ plants, prints, T, world, clock: strideClock(), rain: !document.getElementById('on_rain') || document.getElementById('on_rain').checked });
const ctl = { busy: 0.3, dark: 0.45, space: 0.45, forget: 0.35, feet: 0.5, volume: 0.6 };
const newSeed = () => Math.floor(Math.random() * 2 ** 31);
let ctx, master, feet, sk, bus, name = null, timer, seed = newSeed();

const css = `#snd{max-width:1360px;margin:8px auto;padding:0 20px;display:flex;gap:10px 18px;flex-wrap:wrap;align-items:center}
#snd button{font:16px Georgia;border:1px solid #6b5a36;border-radius:6px;padding:7px 14px;background:#1b1f29;color:#ece7da;cursor:pointer}
#snd button.on{background:#e0a33c;color:#14110a}
#snd label{gap:6px}#snd input{width:110px;flex:none}#snd .dim{opacity:.35}
#snd .say{flex-basis:100%;color:#b9b3a4;font-size:15px}
#snd{position:relative}#ring{width:150px;height:150px;display:none;position:absolute;right:20px;top:100%;margin-top:14px;z-index:2;pointer-events:none;background:rgba(11,13,18,.72);border-radius:50%}
#tint{position:fixed;transition:background 1s;pointer-events:none;display:none}`;
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

const slider = (id, text) => `<label id="l_${id}">${text} <input type="range" id="s_${id}" min="0" max="100" value="${ctl[id] * 100}"></label>`;
const bar = Object.assign(document.createElement('div'), { id: 'snd' });
bar.innerHTML = `<b>Sound</b>
<button data-k="garden">1 · The garden sings</button><button data-k="sky">2 · Slow sky</button><button data-k="loop">3 · The loop that forgets</button>
<button id="quiet">Silence</button><button id="surprise">Surprise me (sound)</button>
${slider('volume', 'Volume')}${slider('busy', 'Calm to busy')}${slider('dark', 'Bright to dark')}${slider('space', 'Space')}${slider('forget', 'Forgetting')}${slider('feet', 'His footsteps')}
<canvas id="ring" width="300" height="300"></canvas><span class="say" id="sndsay">Silent. Pick 1, 2 or 3.</span>`;
document.getElementById('v').after(bar);
const tint = Object.assign(document.createElement('div'), { id: 'tint' });
document.body.append(tint);

const $s = (id) => document.getElementById(id);
const paintSliders = () => {
  for (const k in ctl) $s('s_' + k).value = ctl[k] * 100;
  $s('l_forget').classList.toggle('dim', name !== 'loop');
};
for (const k in ctl) $s('s_' + k).oninput = (e) => { ctl[k] = e.target.value / 100; };
paintSliders();

const SAY = {
  garden: 'Each new plant is a note: left to right is where you hear it, taller is higher, and it thins as it wilts. The low pulse is his step.',
  sky: 'Three long voices. A slow weather of its own turns the brightness, the space and the chord. Change World for another colour.',
  loop: 'A short phrase goes round, in time with his feet: change his walk and the music follows. On each pass something changes, drops or drifts. The ring shows it; faded dots are being forgotten.',
};

function drawRing() {
  const g = $s('ring').getContext('2d'), s = sk.state;
  g.clearRect(0, 0, 300, 300);
  g.strokeStyle = '#3a3f4c'; g.lineWidth = 2;
  g.beginPath(); g.arc(150, 150, 100, 0, 7); g.stroke();
  const at = (slot, deg) => {
    const a = (slot / 16) * 6.283 - 1.571, rad = 70 + deg * 6;
    return [150 + Math.cos(a) * rad, 150 + Math.sin(a) * rad];
  };
  for (const q of s.ghosts) {
    g.strokeStyle = `rgba(150,170,210,${Math.max(0, q.life) * 0.7})`;
    g.beginPath(); g.arc(...at(q.slot + (s.late?.(q.drift) ?? q.drift), q.deg), 8, 0, 7); g.stroke();
  }
  for (const [slot, n] of s.tape) {
    g.fillStyle = `rgba(224,163,60,${0.15 + 0.85 * n.mem})`;
    g.beginPath(); g.arc(...at(slot + (s.late?.(n.drift) ?? n.drift), n.deg), 4 + 6 * n.mem, 0, 7); g.fill();
  }
  const hand = s.pos + Math.min(0, ctx.currentTime - s.at) / s.dur;
  g.strokeStyle = '#ece7da'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(150, 150); g.lineTo(...at(hand, 6)); g.stroke();
}

let n = 0;
function tick() {
  const t0 = performance.now();
  work();
  window.tickMs = (window.tickMs ?? 0) + performance.now() - t0;
}
function work() {
  if (!sk) return;
  const t = ctx.currentTime;
  master.set(ctl, t, name === 'sky' ? sk.state : undefined);
  sk.tick(t, document.hidden ? 1.6 : 0.25);
  feet.tick(t, strideClock(), ctl.feet, world);
  $s('ring').style.display = name === 'loop' ? 'block' : 'none';
  tint.style.display = name === 'sky' ? 'block' : 'none';
  if (name === 'loop') drawRing();
  if (name === 'sky' && n++ % 10 === 0) {  // twice a second: page writes cost frames
    const box = document.getElementById('v').getBoundingClientRect(), s = sk.state;
    Object.assign(tint.style, {
      left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px',
      background: `linear-gradient(rgba(${Math.round(60 + 190 * s.br)},${Math.round(90 + 80 * s.br)},${Math.round(220 - 130 * s.br)},${0.06 + 0.12 * s.sp}),transparent 60%)`,
    });
    $s('sndsay').textContent = `${SAY.sky}  Now: ${s.name}.`;
  }
}

function stopSketch(t) {
  if (!sk) return;
  const old = bus;
  old.gain.cancelAndHoldAtTime(t);
  old.gain.linearRampToValueAtTime(0, t + 1.2);
  sk.stop(t + 1.2);
  setTimeout(() => old.disconnect(), 6000);
  sk = null;
}

async function play(k) {
  ctx ??= new AudioContext();
  await ctx.resume();
  master ??= makeMaster(ctx);
  const t = ctx.currentTime;
  stopSketch(t);
  name = k;
  bus = ctx.createGain();
  bus.gain.value = 0;
  bus.gain.setValueAtTime(0, t);
  bus.gain.linearRampToValueAtTime(1, t + 3);
  bus.connect(master.input);
  sk = SKETCHES[k](ctx, bus, ctl, seed, scene);
  master.set(ctl, t);
  master.fadeIn(t, 3);
  clearInterval(timer);
  timer = setInterval(tick, 50);
  feet = makeSteps(ctx, bus);
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  bus.connect(an);
  window.live = { ctx, sk, feet, an };
  for (const b of bar.querySelectorAll('[data-k]')) b.classList.toggle('on', b.dataset.k === k);
  $s('sndsay').textContent = SAY[k];
  paintSliders();
}

function silence() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.silence(t);
  stopSketch(t);
  clearInterval(timer);
  name = null;
  $s('ring').style.display = tint.style.display = 'none';
  for (const b of bar.querySelectorAll('[data-k]')) b.classList.remove('on');
  $s('sndsay').textContent = 'Silent. Pick 1, 2 or 3.';
}

for (const b of bar.querySelectorAll('[data-k]')) b.onclick = () => play(b.dataset.k);
$s('quiet').onclick = silence;
$s('surprise').onclick = () => {
  seed = newSeed();
  const R = Math.random;
  Object.assign(ctl, { busy: 0.1 + R() * 0.55, dark: 0.15 + R() * 0.65, space: 0.2 + R() * 0.65, forget: 0.1 + R() * 0.7 });
  paintSliders();
  play(name ?? Object.keys(SKETCHES)[Math.floor(R() * 3)]);
};

// Offline: render one sketch from the real scene, stepping it 1/20 s at a time. Open with ?pose.
window.record = async ({ sketch, secs = 60, seed: s = 1 }) => {
  const rate = 44100, off = new OfflineAudioContext(2, rate * secs, rate), m = makeMaster(off), b = off.createGain();
  b.connect(m.input);
  window.OFFLINE = true;
  const one = SKETCHES[sketch](off, b, ctl, s, scene), drum = makeSteps(off, b);
  const step = (t) => {
    m.set(ctl, t, sketch === 'sky' ? one.state : undefined);
    one.tick(t, 0.25);
    drum.tick(t, strideClock(), ctl.feet, world);
  };
  step(0);
  m.fadeIn(0, 3);
  for (let i = 1; i < secs * 20; i++) {
    const t = i / 20;
    off.suspend(t).then(() => { frame(0.05); step(off.currentTime); off.resume(); });
  }
  const out = await off.startRendering();
  window.OFFLINE = false;
  const L = out.getChannelData(0), R = out.getChannelData(1), v = new DataView(new ArrayBuffer(44 + L.length * 4));
  const tag = (at, str) => [...str].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  tag(0, 'RIFF'); v.setUint32(4, 36 + L.length * 4, true); tag(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
  tag(36, 'data'); v.setUint32(40, L.length * 4, true);
  for (let i = 0; i < L.length; i++) {
    v.setInt16(44 + i * 4, Math.round(L[i] * 32767), true);
    v.setInt16(46 + i * 4, Math.round(R[i] * 32767), true);
  }
  const url = await new Promise((ok) => {
    const f = new FileReader();
    f.onload = () => ok(f.result);
    f.readAsDataURL(new Blob([v.buffer]));
  });
  return { wav: url.split(',')[1], notes: one.log, key: one.key };
};
window.soundReady = true;
