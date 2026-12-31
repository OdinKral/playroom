// Three sketches. Each gets (ctx, bus, controls, seed, scene) and is ticked about 20 times a second.
import { makeKey, diatonicChord, voiceChord, pitchClass, midiToName, SCALES } from './theory.js';
import { rng, clamp, voice, hz } from './engine.js?v=2';

const ladder = (key, from, count) => {
  const out = [];
  for (let m = from; out.length < count; m++) {
    if (SCALES[key.scale].includes(pitchClass(m - key.tonicPc))) out.push(m);
  }
  return out;
};

// 1. The garden is the song.
export function garden(ctx, bus, c, seed, scene) {
  const r = rng(seed), tonic = [0, 2, 5, 7, 9][Math.floor(r() * 5)];
  const key = makeKey(tonic, 'major_pentatonic'), notes = ladder(key, 48, 16);
  const seen = new WeakSet(), stepped = new WeakSet(), live = new Map(), log = [];
  let first = true;
  const bloom = (q, t) => {
    const k = q.k, fl = q.fl;
    const midi = notes[clamp(Math.round(((q.S - 62) / 62) * 7) + (fl ? 4 : 0) + Math.floor(r() * 3), 0, 15)];
    const v = voice(ctx, bus, {
      midi, t: t + 0.02 + r() * 0.09,
      attack: fl ? 0.015 + k * 0.012 : 0.3 + k * 0.08,
      type: fl ? 'sine' : 'triangle',
      ratio: fl ? [2, 3, 4, 2, 3, 4][k] : [2, 2, 3, 2, 4][k],
      upper: fl ? [0.5, 0.25, 0.18, 0.15, 0.45, 0.1][k] : [0.1, 0.25, 0.15, 0.3, 0.08][k],
      detune: fl ? 0 : 4 + k,
      level: (fl ? 0.05 : 0.032) * (0.8 + r() * 0.4),
      pan: clamp(q.X / 0.7, -0.9, 0.9),
    });
    live.set(q, v);
    log.push({ t, midi, kind: (fl ? 'flower' : 'fern') + k });
    while (live.size > 14) {
      const [old, ov] = live.entries().next().value;
      ov.release(t, 0.3);
      live.delete(old);
    }
  };
  return {
    key, log,
    tick(t) {
      const s = scene(), share = 0.1 + 0.9 * c.busy ** 1.6;
      for (const q of s.plants) {
        if (seen.has(q) || s.T < q.b) continue;
        seen.add(q);
        // Plants already standing when the sound starts stay quiet; only new ones sing.
        if (!first && (q.w ?? 0) < 1 && r() < share) bloom(q, t);
      }
      const here = new Set(s.plants);
      for (const [q, v] of live) {
        const w = q.w ?? 0;
        if (!here.has(q) || w >= 1) { v.release(t, 0.5); live.delete(q); continue; }
        v.life.gain.setTargetAtTime(1 - 0.85 * w, t, 0.25);
        v.up.gain.setTargetAtTime(v.upper * (1 - w) ** 2, t, 0.25);
      }
      for (const p of s.prints) {
        if (stepped.has(p)) continue;
        stepped.add(p);
        if (first) continue;
        const midi = 36 + tonic;
        voice(ctx, bus, { midi, t: t + 0.02, attack: 0.04, upper: 0.45, level: 0.035, pan: p.s * 0.15 }).release(t + 0.1, 0.14);
        log.push({ t, midi, kind: 'step' });
      }
      first = false;
    },
    stop(t) { for (const v of live.values()) v.release(t, 0.3); live.clear(); },
  };
}

// 2. The sky is the slow hand.
const SKY = [
  { scale: 'dorian', tonic: 2, pool: [1, 3, 4, 5, 7] },
  { scale: 'mixolydian', tonic: 9, pool: [1, 2, 4, 5, 6, 7] },
  { scale: 'major', tonic: 5, pool: [1, 2, 4, 5, 6] },
];
export function sky(ctx, bus, c, seed, scene) {
  const r = rng(seed), phase = [r() * 6.283, r() * 6.283], shift = [0, -2, 2, 3][Math.floor(r() * 4)];
  const log = [], voices = [null, null, null];
  let world = -1, cfg, key, chord, degree, next = 0, start = null;
  const state = { br: 0.5, sp: 0.5, name: '' };

  // A breath of air underneath: our own noise, heard more when rain or snow is on.
  const n = ctx.sampleRate * 7, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * Math.min(1, i / 2000, (n - i) / 2000);
  const air = ctx.createBufferSource(), band = ctx.createBiquadFilter(), airGain = ctx.createGain();
  air.buffer = buf; air.loop = true; band.type = 'bandpass'; band.Q.value = 0.8; airGain.gain.value = 0;
  air.connect(band).connect(airGain).connect(bus);
  air.start();

  const sing = (i, midi, t, attack) => {
    if (voices[i]) voices[i].v.release(t, 3);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.Q.value = 0.5; filt.frequency.value = 900;
    filt.connect(bus);
    const v = voice(ctx, filt, {
      midi, t: t + 0.02, attack, type: 'sawtooth', ratio: 2, upper: 0.2, detune: 6,
      level: [0.046, 0.046, 0.039][i], pan: [0, -0.45, 0.45][i],
    });
    voices[i] = { v, filt };
    log.push({ t, midi, kind: 'long' + i });
  };
  return {
    log, state,
    get key() { return key; },
    tick(t) {
      const s = scene();
      start ??= t;
      const age = t - start;
      state.br = 0.5 + 0.5 * Math.sin((age * 6.283) / 190 + phase[0]);
      state.sp = 0.5 + 0.5 * Math.sin((age * 6.283) / 260 + phase[1]);
      const changedWorld = s.world !== world;
      if (changedWorld || t >= next) {
        if (changedWorld) {
          world = s.world; cfg = SKY[world];
          key = makeKey((cfg.tonic + shift + 12) % 12, cfg.scale);
          degree = 1;
        } else {
          const others = cfg.pool.filter((x) => x !== degree);
          degree = others[Math.floor(r() * others.length)];
        }
        const target = diatonicChord(key, degree, { octave: 3 });
        let voiced = chord && !changedWorld
          ? voiceChord(chord, target.map(pitchClass))
          : [target[0] - 12, target[1], target[2]];
        voiced = voiced.map((m) => (m < 38 ? m + 12 : m > 72 ? m - 12 : m));
        for (let i = 0; i < 3; i++) {
          if (changedWorld || voiced[i] !== chord[i]) sing(i, voiced[i], t, chord ? 6 : 2.5);
        }
        chord = voiced;
        state.name = [...chord].map((m) => midiToName(m).replace(/-?\d+$/, '')).join(' ');
        next = t + (34 - 24 * c.busy) * (0.85 + r() * 0.3);
      }
      for (const x of voices) {
        if (x) x.filt.frequency.setTargetAtTime(350 + 2600 * state.br * (1 - 0.6 * c.dark), t, 1.5);
      }
      band.frequency.setTargetAtTime(300 + 900 * state.br, t, 2);
      airGain.gain.setTargetAtTime(0.012 * (0.4 + state.sp) * (s.rain ? 1.6 : 1), t, 2);
    },
    stop(t) {
      for (const x of voices) x?.v.release(t, 0.4);
      air.stop(t + 2);
    },
  };
}

// 3. The loop that forgets.
export function loop(ctx, bus, c, seed, scene) {
  const r = rng(seed), tonic = [9, 2, 4, 7][Math.floor(r() * 4)];
  const key = makeKey(tonic, 'minor_pentatonic'), notes = ladder(key, 57, 11);
  const SLOTS = 16, log = [], tape = new Map(), ghosts = [];
  const free = () => [...Array(SLOTS).keys()].filter((i) => !tape.has(i));
  const pick = (a) => a[Math.floor(r() * a.length)];
  let deg = 3 + Math.floor(r() * 4);
  const add = () => {
    deg = clamp(deg + pick([-2, -1, -1, 1, 1, 2]), 0, 10);
    tape.set(pick(free()), { deg, drift: 0, mem: 1 });
  };
  for (let i = 0; i < 7; i++) add();

  const echo = ctx.createDelay(4), back = ctx.createGain(), dull = ctx.createBiquadFilter(), send = ctx.createGain();
  dull.type = 'lowpass'; dull.frequency.value = 1500; back.gain.value = 0.38;
  send.connect(bus); send.connect(echo); echo.connect(dull).connect(back).connect(echo); back.connect(bus);
  const lfo = ctx.createOscillator(), wow = ctx.createGain();
  lfo.frequency.value = 0.55; wow.gain.value = 6; lfo.connect(wow); lfo.start();

  const forgetOne = () => {
    const [slot, n] = pick([...tape]), roll = r();
    ghosts.push({ slot, drift: n.drift, deg: n.deg, life: 1 });
    if (tape.size < 5) { add(); ghosts.pop(); return 'return'; }
    if (tape.size > 8 || (roll > 0.45 && roll < 0.68)) { tape.delete(slot); return 'drop'; }
    if (roll <= 0.45) n.deg = clamp(n.deg + pick([-2, -1, 1, 2]), 0, 10);
    else n.drift = clamp(n.drift + pick([-0.3, 0.3]), -0.6, 0.6);
    n.mem = 1;
    return roll <= 0.45 ? 'change' : 'drift';
  };

  const state = { tape, ghosts, pos: 0, pass: 0, last: [] };
  // In step: his feet keep the time. A late note waits a quarter or a half beat, so it still belongs to the walk.
  let slot = 0, when = null, dur = 0.6, beat = null, div = 1;
  state.late = (d) => (beat === null ? d : Math.abs(d) < 0.1 ? 0 : Math.abs(d) < 0.45 ? 0.25 : 0.5);
  return {
    key, log, state,
    tick(t, ahead = 0.25) {
      when ??= t + 0.1;
      const k = scene().clock, want = c.busy > 0.55 ? 2 : 1;
      if (k.walking) {
        if (beat === null || want !== div || beat < k.phase - 0.2 || beat > k.phase + 3) {
          div = want;
          beat = (Math.floor(k.phase * div) + 1) / div;
          while ((slot - Math.round(beat * div)) % (2 * div)) slot = (slot + 1) % SLOTS;  // the same foot always starts the phrase
        }
        when = t + k.until(beat);
        dur = 1 / (k.rate * div);
      } else {
        beat = null;                                        // he stands still, or the page is hidden: the loop keeps its own time
        if (when < t - 1) when = t + 0.05;
      }
      while (when < t + ahead) {
        if (slot === 0) {
          if (beat === null) dur = 0.78 - 0.46 * c.busy;
          echo.delayTime.setTargetAtTime(dur * 3, when, 0.1);
          if (state.pass > 0) {
            for (const g of ghosts) g.life -= 0.25 + 0.3 * c.forget;
            for (const n of tape.values()) n.mem = Math.max(0.15, n.mem - 0.02 - 0.16 * c.forget);
            const count = 1 + Math.floor(r() * (0.2 + 2.6 * c.forget));
            state.last = Array.from({ length: count }, forgetOne);
            while (ghosts.length && ghosts[0].life <= 0) ghosts.shift();
          }
          state.pass++;
        }
        const n = tape.get(slot);
        if (n) {
          const at = Math.max(t + 0.01, when + state.late(n.drift) * dur), midi = notes[n.deg];
          voice(ctx, send, {
            midi, t: at, attack: 0.018, type: 'triangle', ratio: 2, upper: 0.22 * n.mem,
            level: 0.14 * (0.35 + 0.65 * n.mem), pan: Math.sin((slot / SLOTS) * 6.283) * 0.5, wow,
          }).release(at + 0.05, 0.25 + 0.3 * n.mem);
          log.push({ t: at, midi, kind: 'tape', pass: state.pass, slot });
        }
        state.pos = slot;
        state.at = when;
        state.dur = dur;
        slot = (slot + 1) % SLOTS;
        if (beat === null) when += dur;
        else { beat += 1 / div; when = t + k.until(beat); }
      }
    },
    stop(t) { lfo.stop(t + 2); back.gain.setTargetAtTime(0, t, 0.2); },
  };
}

export const SKETCHES = { garden, sky, loop };
