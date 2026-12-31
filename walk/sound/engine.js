// Firefox has no cancelAndHoldAtTime: stop the ramp where it is now instead.
if (typeof AudioParam !== 'undefined' && !AudioParam.prototype.cancelAndHoldAtTime) {
  AudioParam.prototype.cancelAndHoldAtTime = function (t) {
    const v = this.value;
    this.cancelScheduledValues(t);
    this.setValueAtTime(v, t);
    return this;
  };
}
// Shared sound plumbing. Works on a live AudioContext and an OfflineAudioContext alike.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Nothing can leave the master above this (0.47 is about -6.6 dBFS).
const CEIL = 0.47;

function impulse(ctx, seed) {
  const r = rng(seed), n = Math.floor(ctx.sampleRate * 4), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < n; i++) {
      low += 0.35 * (r() * 2 - 1 - low);
      d[i] = low * Math.exp((-4.5 * i) / n) * Math.min(1, i / (ctx.sampleRate * 0.02));
    }
  }
  return buf;
}

export function makeMaster(ctx) {
  const input = ctx.createGain(), tone = ctx.createBiquadFilter(), dry = ctx.createGain(), wet = ctx.createGain();
  const verb = ctx.createConvolver(), comp = ctx.createDynamicsCompressor(), vol = ctx.createGain();
  const fade = ctx.createGain(), ceil = ctx.createWaveShaper(), low = ctx.createBiquadFilter();
  tone.type = 'lowpass'; tone.Q.value = 0.3;
  low.type = 'highpass'; low.frequency.value = 30;
  verb.buffer = impulse(ctx, 41);
  comp.threshold.value = -16; comp.ratio.value = 12; comp.knee.value = 6;
  comp.attack.value = 0.004; comp.release.value = 0.3;
  const curve = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) curve[i] = CEIL * Math.tanh((i - 1024) / 1024 / CEIL);
  ceil.curve = curve;
  fade.gain.value = 0;
  input.connect(low).connect(tone);
  tone.connect(dry).connect(comp);
  tone.connect(verb).connect(wet).connect(comp);
  comp.connect(vol).connect(fade).connect(ceil).connect(ctx.destination);
  return {
    input,
    set(c, t, sky = { br: 0.5, sp: 0 }) {
      const bright = 1 - c.dark;
      tone.frequency.setTargetAtTime(450 * 16 ** clamp(bright + (sky.br - 0.5) * 0.3, 0, 1), t, 0.4);
      wet.gain.setTargetAtTime(clamp(c.space * 1.1 + sky.sp * 0.25, 0, 1.3), t, 0.4);
      dry.gain.setTargetAtTime(1 - c.space * 0.45, t, 0.4);
      vol.gain.setTargetAtTime(c.volume * 1.4, t, 0.1);
    },
    fadeIn(t, secs = 3) {
      fade.gain.cancelAndHoldAtTime(t);
      fade.gain.linearRampToValueAtTime(1, t + secs);
    },
    silence(t) {
      fade.gain.cancelAndHoldAtTime(t);
      fade.gain.linearRampToValueAtTime(0, t + 0.15);
    },
  };
}

// One note: env (attack/release) -> life (follows the scene) -> pan. Starts from zero, so no click.
export function voice(ctx, dest, o) {
  const { midi, t, attack = 0.02, level = 0.1, type = 'sine', ratio = 2, upper = 0.3, pan = 0, detune = 0, wow = null } = o;
  const env = ctx.createGain(), life = ctx.createGain(), up = ctx.createGain(), p = ctx.createStereoPanner();
  env.gain.value = 0;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + attack);
  up.gain.value = upper;
  p.pan.value = pan;
  env.connect(life).connect(p).connect(dest);
  up.connect(env);
  const osc = (f, ty, to, cents) => {
    const x = ctx.createOscillator();
    x.type = ty; x.frequency.value = f; x.detune.value = cents;
    if (wow) wow.connect(x.detune);
    x.connect(to); x.start(t);
    return x;
  };
  const oscs = [osc(hz(midi), type, env, -detune), osc(hz(midi) * ratio, 'sine', up, 0)];
  if (detune) {
    const side = ctx.createGain();
    side.gain.value = 0.3;
    side.connect(env);
    oscs.push(osc(hz(midi), type, side, detune));
  }
  let done = false;
  oscs[0].onended = () => { p.disconnect(); if (wow) for (const x of oscs) wow.disconnect(x.detune); };
  return {
    life, up, upper, oscs,
    release(at, tau) {
      if (done) return;
      done = true;
      env.gain.cancelAndHoldAtTime(at);
      env.gain.setTargetAtTime(0, at, tau);
      for (const x of oscs) x.stop(at + tau * 9);
    },
  };
}
