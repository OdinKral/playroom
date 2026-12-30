// theory.mjs — Propagate's music-theory engine (the craft carrier).
//
// This is the deterministic "canon" that makes the AI collaborator carry
// craft instead of generating arbitrary notes (ISA principle "Craft-from-
// canon"; ISC-6). It is PURE: no I/O, no network, no audio synthesis. It
// knows scales, keys, diatonic harmony, and voice-leading rules, and it can
// both GENERATE theory-correct continuations and JUDGE whether an arbitrary
// continuation is theory-correct. The judge is deterministic code — never a
// small LLM in the judge seat (per house doctrine).
//
// NOTE (ISC-3 boundary): nothing here generates an audio sample. There is no
// oscillator, filter, or envelope. Pitches are integers (MIDI note numbers);
// turning them into sound is svaracast's job, reached via src/svaracast.mjs.

/** Semitone interval sets from the tonic, per scale. */
export const SCALES = {
  major:            [0, 2, 4, 5, 7, 9, 11],
  natural_minor:    [0, 2, 3, 5, 7, 8, 10],
  harmonic_minor:   [0, 2, 3, 5, 7, 8, 11],
  dorian:           [0, 2, 3, 5, 7, 9, 10],
  phrygian:         [0, 1, 3, 5, 7, 8, 10],
  mixolydian:       [0, 2, 4, 5, 7, 9, 10],
  major_pentatonic: [0, 2, 4, 7, 9],
  minor_pentatonic: [0, 3, 5, 7, 10],
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** @param {string} name e.g. "C", "F#4", "A3" -> MIDI number. */
export function nameToMidi(name) {
  const m = /^([A-G])(#|b)?(-?\d+)?$/.exec(name.trim());
  if (!m) throw new Error(`bad note name: ${name}`);
  let pc = NOTE_NAMES.indexOf(m[1] + (m[2] === '#' ? '#' : ''));
  if (m[2] === 'b') pc = (NOTE_NAMES.indexOf(m[1]) + 11) % 12;
  const octave = m[3] === undefined ? 4 : parseInt(m[3], 10);
  return pc + (octave + 1) * 12;
}

/** @param {number} midi -> "C4" style name. */
export function midiToName(midi) {
  return NOTE_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

/** Pitch class 0..11 of a MIDI note. */
export const pitchClass = (midi) => ((midi % 12) + 12) % 12;

/**
 * A key: a tonic pitch class + a scale name.
 * @param {string|number} tonic  note name or pitch class
 * @param {keyof typeof SCALES} scale
 */
export function makeKey(tonic, scale = 'major') {
  if (!(scale in SCALES)) throw new Error(`unknown scale: ${scale}`);
  const tonicPc = typeof tonic === 'number' ? pitchClass(tonic) : pitchClass(nameToMidi(tonic));
  return { tonicPc, scale };
}

/** Is a MIDI note a member of the key's scale? */
export function inKey(midi, key) {
  const rel = pitchClass(midi - key.tonicPc);
  return SCALES[key.scale].includes(rel);
}

/** The scale-degree index (0-based) of a note in the key, or -1 if out of key. */
export function scaleDegree(midi, key) {
  const rel = pitchClass(midi - key.tonicPc);
  return SCALES[key.scale].indexOf(rel);
}

/** Snap an out-of-key note to the nearest in-key note (ties round down). */
export function snapToKey(midi, key) {
  if (inKey(midi, key)) return midi;
  for (let d = 1; d <= 6; d++) {
    if (inKey(midi - d, key)) return midi - d;
    if (inKey(midi + d, key)) return midi + d;
  }
  return midi; // pentatonic edge case; shouldn't happen for 5+ note scales
}

/**
 * Build a diatonic chord (triad or seventh) on a scale degree of the key.
 * @param {object} key
 * @param {number} degree 1..7 (roman-numeral degree)
 * @param {object} [opts]
 * @param {number} [opts.octave] root octave (default 4)
 * @param {boolean} [opts.seventh] add the seventh
 * @returns {number[]} sorted MIDI notes
 */
export function diatonicChord(key, degree, opts = {}) {
  const octave = opts.octave ?? 4;
  const scale = SCALES[key.scale];
  const n = scale.length;
  const rootIdx = (degree - 1) % n;
  const steps = opts.seventh ? [0, 2, 4, 6] : [0, 2, 4];
  const base = key.tonicPc + (octave + 1) * 12;
  const notes = steps.map((s) => {
    const idx = rootIdx + s;
    const oct = Math.floor(idx / n);
    return base + scale[idx % n] + oct * 12;
  });
  return notes.sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------
// Voice-leading judgment (ISC-6: "no unresolved parallel fifths/octaves").
// ---------------------------------------------------------------------------

const isPerfect = (semitones) => {
  const iv = Math.abs(semitones) % 12;
  return iv === 0 || iv === 7; // unison/octave or perfect fifth
};

/**
 * Detect parallel perfect fifths/octaves between two successive chords.
 * Two voices form a violation when they hold a P5 or P8/unison in BOTH
 * chords AND move in the same direction (classic counterpoint rule).
 * @param {number[]} chordA sorted MIDI notes
 * @param {number[]} chordB sorted MIDI notes
 * @returns {{voices:[number,number], interval:string}[]} violations
 */
export function parallelPerfects(chordA, chordB) {
  const out = [];
  const len = Math.min(chordA.length, chordB.length);
  for (let i = 0; i < len; i++) {
    for (let j = i + 1; j < len; j++) {
      const a1 = chordA[i], a2 = chordA[j];
      const b1 = chordB[i], b2 = chordB[j];
      const ivA = a2 - a1, ivB = b2 - b1;
      if (!isPerfect(ivA) || !isPerfect(ivB)) continue;
      if ((ivA % 12) !== (ivB % 12)) continue; // must be the SAME perfect interval
      const dir1 = Math.sign(b1 - a1), dir2 = Math.sign(b2 - a2);
      if (dir1 !== 0 && dir1 === dir2) {
        out.push({ voices: [i, j], interval: (Math.abs(ivA) % 12) === 7 ? 'P5' : 'P8' });
      }
    }
  }
  return out;
}

/** The MIDI note of pitch class `pc` nearest to reference note `ref`. */
export function nearestNoteWithPc(pc, ref) {
  const base = ref - pitchClass(ref); // ref's octave floor at pc 0
  const cands = [base + pc - 12, base + pc, base + pc + 12];
  return cands.reduce((best, c) => (Math.abs(c - ref) < Math.abs(best - ref) ? c : best));
}

const permute = (arr) => {
  if (arr.length <= 1) return [arr];
  const out = [];
  arr.forEach((x, i) => {
    for (const rest of permute(arr.slice(0, i).concat(arr.slice(i + 1)))) out.push([x, ...rest]);
  });
  return out;
};

/**
 * Voice one chord relative to a previous voicing using real voice-leading:
 * keep common tones, move other voices to the nearest chord tone, and
 * prefer the assignment with zero parallel perfect fifths/octaves and the
 * least total motion. This is the craft that makes a progression sound
 * connected instead of like parallel blocks (the root-position-triads trap).
 * @param {number[]} prev previous voicing (MIDI notes, one per voice)
 * @param {number[]} targetPcs target chord pitch classes
 * @returns {number[]} voiced target chord (same voice count as prev)
 */
export function voiceChord(prev, targetPcs) {
  // Assign each of prev's voices a target pitch class (bijection when equal
  // counts) placed at the nearest octave; search permutations for the best.
  let best = null, bestScore = Infinity;
  const assignments = prev.length === targetPcs.length ? permute(targetPcs) : [targetPcs];
  for (const pcs of assignments) {
    const voiced = prev.map((v, i) => nearestNoteWithPc(pcs[i % pcs.length], v));
    const parallels = parallelPerfects(prev, voiced).length;
    const motion = voiced.reduce((s, n, i) => s + Math.abs(n - prev[i]), 0);
    const score = parallels * 1000 + motion; // parallels dominate
    if (score < bestScore) { bestScore = score; best = voiced; }
  }
  return best;
}

/**
 * Voice a whole diatonic progression (list of degrees) with proper
 * voice-leading. The first chord is placed in root position; each subsequent
 * chord is voiced against the one before it.
 * @param {number[]} degrees roman-numeral degrees (1..7)
 * @param {object} key
 * @returns {number[][]} voiced chords
 */
export function voiceLead(degrees, key) {
  if (degrees.length === 0) return [];
  const out = [diatonicChord(key, degrees[0])];
  for (let i = 1; i < degrees.length; i++) {
    const targetPcs = diatonicChord(key, degrees[i]).map(pitchClass);
    out.push(voiceChord(out[i - 1], targetPcs));
  }
  return out;
}

/**
 * Judge a chord progression: in-key % and parallel-perfect violations.
 * @param {number[][]} progression list of chords (each = MIDI notes)
 * @param {object} key
 */
export function judgeProgression(progression, key) {
  let inKeyNotes = 0, total = 0, violations = 0;
  for (const chord of progression) {
    for (const n of chord) { total++; if (inKey(n, key)) inKeyNotes++; }
  }
  for (let i = 1; i < progression.length; i++) {
    violations += parallelPerfects(progression[i - 1], progression[i]).length;
  }
  return {
    inKeyRatio: total === 0 ? 1 : inKeyNotes / total,
    parallelViolations: violations,
    pass: (total === 0 ? true : inKeyNotes / total >= 0.9) && violations === 0,
  };
}

/**
 * Judge a monophonic melody: in-key % and voice-leading smoothness.
 * "Craft" for a melody = stays in scale, no wild unresolved leaps.
 * @param {number[]} melody MIDI notes
 * @param {object} key
 */
export function judgeMelody(melody, key) {
  let inKeyNotes = 0;
  let bigLeaps = 0;
  for (let i = 0; i < melody.length; i++) {
    if (inKey(melody[i], key)) inKeyNotes++;
    if (i > 0 && Math.abs(melody[i] - melody[i - 1]) > 12) bigLeaps++;
  }
  const ratio = melody.length === 0 ? 1 : inKeyNotes / melody.length;
  return {
    inKeyRatio: ratio,
    bigLeaps,
    pass: ratio >= 0.9 && bigLeaps === 0,
  };
}
