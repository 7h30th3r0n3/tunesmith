#!/usr/bin/env node
// tunesmith: a music and sound engine for AI agents. One file, no dependencies.
// Text in, finished audio out, plus a report on what an agent cannot hear.
export const VERSION = '0.7.0';
export const SR = 48000;
export const LANGUAGE = 1; // a song may start with "tunesmith 1". The number goes up only when old songs would stop working
const TAU = Math.PI * 2;
const db = d => 10 ** (d / 20);
const toDb = x => (x > 1e-9 ? 20 * Math.log10(x) : -180);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const hz = m => 440 * 2 ** ((m - 69) / 12);

export class TuneError extends Error {
  constructor(line, msg, fix) {
    super(`line ${line}: ${msg}${fix ? `\n  fix: ${fix}` : ''}`);
    this.line = line; this.fix = fix;
  }
}
function rng(seed) { // mulberry32: the same file always gives the same audio
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Players drift: their timing errors are long-range correlated (1/f), about 10 to 20 ms. Hennig et al. 2011, doi:10.1371/journal.pone.0026457
const pink = seed => n => { let x = 0; for (let k = 0; k < 8; k++) { let h = Math.imul((n >> k) + 1, 2654435761) ^ Math.imul(seed + k * 7919, 1597334677); h = Math.imul(h ^ h >>> 15, 2246822507); h ^= h >>> 13; x += (h >>> 0) / 2147483648 - 1; } return x / 1.633; }; // standard deviation 1
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/* ---------- theory ---------- */
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
const CHORDS = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10], aug: [0, 4, 8], 13: [0, 4, 10, 14, 21], '7#9': [0, 4, 7, 10, 15], '7b9': [0, 4, 7, 10, 13], m11: [0, 3, 7, 10, 14, 17], m11: [0, 3, 7, 10, 14, 17],
};
const acc = s => (s === '#' ? 1 : s === 'b' ? -1 : 0);
export function noteToMidi(s) {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(s);
  return m ? PC[m[1].toUpperCase()] + acc(m[2]) + 12 * (+m[3] + 1) : null;
}
const midiName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
export function parseChord(s) {
  const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(s);
  if (!m) return null;
  m[3] = { M: '', maj: '', min: 'm', M7: 'maj7', min7: 'm7', '-7': 'm7', min9: 'm9', M9: 'maj9', sus: 'sus4', dom7: '7' }[m[3]] ?? m[3];
  if (!Object.hasOwn(CHORDS, m[3])) return null;
  const root = (PC[m[1]] + acc(m[2]) + 12) % 12;
  return { name: s, root, bass: m[4] ? (PC[m[4]] + acc(m[5]) + 12) % 12 : root, iv: CHORDS[m[3]] };
}

/* ---------- voices ---------- */
// kind, gain dB, pan, reverb send, delay send, duck (dips when the kick hits)
const V = (kind, gain, pan, reverb, delay, duck, more = {}) => ({ kind, gain, pan, reverb, delay, duck, ...more });
export const VOICES = {
  kick: V('kick', -4, 0, 0, 0, 0), snare: V('snare', -6.5, 0, .16, 0, 0), clap: V('clap', -7, .05, .22, 0, 0),
  hat: V('hat', -8, .22, .03, 0, 0), ohat: V('ohat', -12.5, .22, .06, 0, 0), shaker: V('shaker', -11, -.3, .06, 0, 0),
  rim: V('rim', -10, -.18, .14, 0, 0), tom: V('tom', -10, -.1, .16, 0, 0), crash: V('crash', -17, .1, .25, 0, 0),
  bass: V('bass', -10, 0, 0, 0, .5, { cutoff: 1100, center: 36 }), sub: V('sub', -11, 0, 0, 0, .6, { center: 33 }),
  pad: V('pad', -20, 0, .4, 0, .4, { cutoff: 2600, attack: .5, release: 1.2, center: 60 }),
  strings: V('strings', -18, 0, .4, 0, .15, { cutoff: 4500, attack: .22, release: .7, center: 64 }),
  keys: V('epiano', -13, -.08, .2, .06, .15, { release: .3, center: 60 }),
  piano: V('piano', -11, -.05, .24, 0, .05, { release: .35, center: 62 }),
  organ: V('organ', -15, .1, .2, 0, .2, { release: .08, center: 60 }),
  pluck: V('pluck', -6, .16, .25, .22, .1, { cutoff: 5000, release: .5, center: 66 }),
  guitar: V('guitar', -6, -.16, .2, .04, .05, { cutoff: 3600, release: .5, center: 57 }),
  lead: V('lead', -12.5, .04, .22, .22, .12, { cutoff: 5200, attack: .012, release: .16, center: 72 }),
  square: V('square', -16, -.06, .12, .16, .1, { cutoff: 6500, release: .06, center: 69 }),
  bell: V('bell', -13, .2, .4, .2, 0, { release: 1.6, center: 78 }),
  bass808: V('808', -8, 0, 0, 0, .35, { drive: .35, release: .12, center: 33 }),
  reese: V('reese', -9, 0, 0, 0, .6, { cutoff: 650, drive: .5, release: .08, center: 36 }),
};
// Recorded instruments, from public domain libraries. Each one is a file, fetched the first time a song uses it
const REC = { // gain, pan, reverb, release, center, what it is
  grand: [-8, -.05, .16, .35, 60, 'concert grand piano'], upright: [-8, -.05, .14, .3, 60, 'upright piano, close and warm'], fmpiano: [-10, .08, .16, .3, 60, 'eighties FM electric piano'],
  violins: [-11, -.2, .28, .45, 69, 'violin section'], cellos: [-11, .2, .24, .45, 48, 'cello section'], pizz: [-9, .1, .3, .4, 60, 'plucked strings'], violin: [-11, -.12, .3, .3, 74, 'solo violin'],
  upbass: [-7, 0, .05, .15, 36, 'upright bass, plucked'], horns: [-11, .15, .32, .4, 55, 'French horn'], trumpet: [-14, .12, .24, .2, 67, 'trumpet'], trombone: [-11, -.12, .24, .22, 50, 'trombone'],
  flute: [-11, .15, .3, .25, 76, 'flute'], clarinet: [-11, -.15, .26, .25, 64, 'clarinet'], oboe: [-12, .1, .28, .25, 70, 'oboe'], sax: [-12, .08, .22, .25, 60, 'tenor saxophone'],
  harp: [-9, -.2, .3, 1.2, 64, 'concert harp'], vibes: [-12, .18, .24, .7, 67, 'vibraphone'], marimba: [-9, .2, .2, .5, 62, 'marimba'],
  ebass: [-8, 0, .03, .12, 36, 'electric bass, fingered'], eguitar: [-10, -.15, .12, .25, 57, 'electric guitar, clean'],
};
const LIVE = { livekick: [-5, 0, .1, 'big orchestral bass drum'], livesnare: [-7, 0, .12, 'acoustic snare'], livehat: [-13, .2, .04, 'closed hi-hat'], liveopen: [-15, .2, .06, 'open hi-hat'], livecrash: [-13, -.15, .16, 'cymbal'], livetom: [-8, -.15, .14, 'tom'], liveclap: [-9, .05, .14, 'people clapping'], tambourine: [-14, .25, .08, 'tambourine'], conga: [-10, .22, .1, 'conga'], bongo: [-11, -.25, .1, 'bongo'], cajon: [-7, 0, .08, 'cajon, a wooden box drum'],
  // a full drum kit, close and overhead microphones mixed, up to five loudness layers and four takes of each
  kitkick: [-10.5, 0, .04, 'kick drum', 'drumkit2'], kitsnare: [-12.5, 0, .1, 'snare drum', 'drumkit2'], kitrimshot: [-14.5, 0, .1, 'snare rimshot, the loud crack', 'drumkit2'], kitstick: [-18, -.1, .1, 'side stick, the click of ballads and reggae', 'drumkit2'],
  kithat: [-21, .2, .03, 'closed hi-hat', 'drumkit2'], kitopen: [-18.5, .2, .05, 'open hi-hat', 'drumkit2'], kitpedal: [-22, .2, .03, 'hi-hat closed with the foot', 'drumkit2'], kittom: [-9, -.2, .1, 'high tom', 'drumkit2'], kitfloor: [-7.5, .25, .1, 'floor tom', 'drumkit2'],
  kitride: [-24, .3, .08, 'ride cymbal', 'drumkit2'], kitcrash: [-20, -.25, .14, 'crash cymbal', 'drumkit2'] };
const BOWED = new Set(['violins', 'cellos', 'violin', 'horns', 'trumpet', 'trombone', 'flute', 'clarinet', 'oboe', 'sax']); // held by breath or bow, so players never start quite together
for (const [k, [gain, pan, reverb, release, center, about]] of Object.entries(REC)) VOICES[k] = V('rec', gain, pan, reverb, 0, 0, { file: k, attack: BOWED.has(k) ? .012 : .002, release, center, about, bowed: BOWED.has(k) });
const STRUM = { rec: .011, piano: .009, epiano: .008, guitar: .017, pluck: .012 }; // seconds between the notes of a chord, low to high
for (const [k, [gain, pan, reverb, about, file = 'livedrums']] of Object.entries(LIVE)) VOICES[k] = V(k, gain, pan, reverb, 0, 0, { file, attack: .001, release: .3, about });
export const DRUMS = new Set(['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'rim', 'tom', 'crash', ...Object.keys(LIVE)]);
const GLIDES = new Set(['808', 'lead', 'bass', 'rec', 'reese']);
const NUM = { gain: [-60, 12], pan: [-1, 1], reverb: [0, 1], delay: [0, 1], duck: [0, 1], cutoff: [80, 18000], attack: [.001, 4], release: [.01, 6], center: [24, 96], drive: [0, 1], tune: [-24, 24], wobble: [0, 16], depth: [0, 1], detune: [0, 100] };

/* ---------- parser ---------- */
const near = (w, list) => {
  const d = (a, b) => { const p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let q = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] !== b[j - 1])); q = t; } } return p[b.length]; };
  const best = [...list].map(x => [d(w, x), x]).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.min(2, Math.floor(w.length / 3)) ? `did you mean "${best[1]}"?` : `use one of: ${[...list].join(' ')}`;
};
export function parse(text) {
  const song = { title: 'untitled', bpm: 100, beats: 4, swing: 0, root: 0, scale: 'major', loudness: -14, voices: Object.create(null), sections: Object.create(null), play: null, cues: [], length: null, seed: 1, loop: false, swing8: false, skip: 0, space: null, glue: 0, vinyl: 0, human: .5, punch: 0 };
  for (const [k, v] of Object.entries(VOICES)) song.voices[k] = { ...v };
  let sec = null;
  const lines = text.replace(/\r/g, '').split('\n');
  lines.forEach((raw, i) => {
    const n = i + 1, line = raw.replace(/(^|\s)\/\/.*$/, '').replace(/^\s*(#|```).*$/, '').trim();
    if (!line) return;
    const [w, ...restA] = line.split(/\s+/), rest = restA.join(' ');
    const number = (s, lo, hi, what) => {
      const x = Number(s);
      if (s === undefined || s === '' || !Number.isFinite(x) || x < lo || x > hi) throw new TuneError(n, `${what} must be a number from ${lo} to ${hi}, got "${s ?? ''}"`);
      return x;
    };
    switch (w) {
      case 'tunesmith': if (number(rest, 1, 99, 'the language version') > LANGUAGE) throw new TuneError(n, `this song was written for version ${rest} of the language, and this tunesmith reads version ${LANGUAGE}`, 'update tunesmith'); return;
      case 'title': song.title = rest.replace(/^"|"$/g, ''); return;
      case 'tempo': case 'bpm': song.bpm = number(rest, 30, 240, 'bpm'); return;
      case 'beats': song.beats = number(rest, 2, 7, 'beats per bar'); if (song.beats % 1) throw new TuneError(n, 'beats per bar must be a whole number'); return;
      case 'swing':
        if (Object.hasOwn(FEELS, restA[0]) && restA.length === 1) { song.feel = restA[0]; return; }
        song.swing = number(restA[0], 0, .6, 'swing'); song.swing8 = restA[1] === '8';
        if (restA[1] && !['8', '16'].includes(restA[1])) throw new TuneError(n, `swing moves eighths or sixteenths, not "${restA[1]}"`, 'swing .3 8, or by name: swing jazz, swing shuffle, swing hiphop'); return;
      case 'space': if (!Object.hasOwn(SPACES, rest)) throw new TuneError(n, `unknown space "${rest}"`, `use ${Object.keys(SPACES).join(', ')}`); song.space = rest; return;
      case 'human': song.human = number(rest, 0, 1, 'human'); return;
      case 'punch': song.punch = number(rest, 0, 1, 'punch'); return;
      case 'glue': song.glue = number(rest, 0, 1, 'glue'); return;
      case 'vinyl': song.vinyl = number(rest, 0, 1, 'vinyl'); return;
      case 'skip': song.skip = number(rest.replace(/s$/, ''), 0, 60, 'skip in seconds'); return;
      case 'loop': if (!['on', 'off'].includes(rest)) throw new TuneError(n, 'loop is on or off'); song.loop = rest === 'on'; return;
      case 'seed': song.seed = number(rest, 0, 1e9, 'seed'); return;
      case 'loudness': song.loudness = number(rest, -30, -8, 'loudness (LUFS)'); return;
      case 'length': song.length = number(rest.replace(/s$/, ''), .1, 900, 'length in seconds'); return;
      case 'key': {
        const m = /^([A-G])([#b]?)\s*(\w+)?$/.exec(rest), sc = m && (m[3] || 'major');
        if (!m || !Object.hasOwn(SCALES, sc)) throw new TuneError(n, `unknown key "${rest}"`, `write for example "key A minor". Scales: ${Object.keys(SCALES).join(' ')}`);
        song.root = (PC[m[1]] + acc(m[2]) + 12) % 12; song.scale = sc; return;
      }
      case 'voice': {
        const [name, ...opts] = restA;
        if (!/^[a-z]\w*$/.test(name || '')) throw new TuneError(n, 'a voice needs a lowercase name', 'voice melody = lead cutoff=2000');
        let o = opts;
        if (o[0] === '=') {
          if (!Object.hasOwn(VOICES, o[1] || '')) throw new TuneError(n, `unknown sound "${o[1]}"`, near(o[1] || '', Object.keys(VOICES)));
          if (Object.hasOwn(VOICES, name) && name !== o[1]) throw new TuneError(n, `"${name}" is already a built-in sound`, 'pick a new name');
          song.voices[name] = { ...VOICES[o[1]] }; o = o.slice(2);
        }
        if (!song.voices[name]) throw new TuneError(n, `unknown voice "${name}"`, `define it first: voice ${name} = lead`);
        for (const kv of o) {
          const [k, v] = kv.split('=');
          if (!Object.hasOwn(NUM, k)) throw new TuneError(n, `unknown setting "${k}"`, near(k, Object.keys(NUM)));
          song.voices[name][k] = number(v, ...NUM[k], k);
        }
        if (song.voices[name].wobble && !['lead', 'bass', 'pad', 'strings', 'reese'].includes(song.voices[name].kind)) throw new TuneError(n, `wobble does nothing on ${name}`, 'it moves a filter: use it on lead, bass, pad, strings or reese');
        return;
      }
      case 'section': {
        const [name, bars, ...o] = restA;
        if (!/^[a-z]\w*$/i.test(name || '')) throw new TuneError(n, 'a section needs a name and a number of bars', 'section verse 8');
        if (song.sections[name]) throw new TuneError(n, `section "${name}" already exists`);
        sec = { name, bars: number(bars, 1, 128, 'bars'), line: n, chords: null, parts: [], gain: 0, fade: null, lowpass: null, ritard: false };
        if (sec.bars % 1) throw new TuneError(n, 'bars must be a whole number');
        for (const kv of o) {
          const [k, v] = kv.split('=');
          if (k === 'gain') sec.gain = number(v, -40, 12, 'gain');
          else if (k === 'fade' && (v === 'in' || v === 'out')) sec.fade = v;
          else if (kv === 'ritard') sec.ritard = true;
          else if (k === 'lowpass') { const [a, b = a] = (v || '').split('>'); sec.lowpass = [number(a, 60, 20000, 'lowpass'), number(b, 60, 20000, 'lowpass')]; }
          else throw new TuneError(n, `unknown section setting "${kv}"`, 'use gain=-3, fade=in, fade=out, ritard, lowpass=500 or lowpass=300>18000');
        }
        song.sections[name] = sec; return;
      }
      case 'play':
        song.play = [];
        for (const t of restA) {
          const m = /^(\w+?)(?:x(\d+))?$/.exec(t);
          const name = song.sections[t] ? t : m && m[1];
          if (!song.sections[name]) throw new TuneError(n, `no section called "${t}"`, `put "play" last. Sections so far: ${Object.keys(song.sections).join(' ') || 'none'}`);
          for (let k = 0; k < (song.sections[t] ? 1 : +(m[2] || 1)); k++) { if (song.play.length >= 1000) throw new TuneError(n, 'play is limited to 1000 sections'); song.play.push(name); }
        }
        return;
      case 'cue': {
        const [at, name, ...o] = restA, c = { t: number((at || '').replace(/s$/, ''), 0, 900, 'cue time in seconds'), name, line: n, gain: 0, pitch: 0, len: 1, pan: 0 };
        if (!Object.hasOwn(SFX, name || '')) throw new TuneError(n, `unknown sound effect "${name}"`, near(name || '', Object.keys(SFX)));
        for (const kv of o) {
          const [k, v] = kv.split('='), lim = { gain: [-40, 12], pitch: [-36, 36], len: [.2, 6], pan: [-1, 1] }[k];
          if (!lim) throw new TuneError(n, `unknown cue setting "${kv}"`, 'use gain= pitch= len= pan=');
          c[k] = number(v, ...lim, k);
        }
        song.cues.push(c); return;
      }
    }
    if (!sec) throw new TuneError(n, `"${w}" is not a command`, near(w, ['tunesmith', 'title', 'bpm', 'key', 'swing', 'beats', 'loudness', 'length', 'loop', 'skip', 'space', 'glue', 'punch', 'vinyl', 'human', 'seed', 'voice', 'section', 'play', 'cue']));
    if (w === 'chords') {
      const bars = restA.filter(x => x !== '|').map(b => b.split(',').map(c => {
        const ch = parseChord(c);
        if (!ch) throw new TuneError(n, `unknown chord "${c}"`, `endings: ${Object.keys(CHORDS).filter(Boolean).join(' ')}. One chord per bar, "Am,F" for two in a bar`);
        return ch;
      }));
      if (!bars.length) throw new TuneError(n, 'chords needs at least one chord');
      sec.chords = bars; const from = raw.indexOf('chords') + 6; let c = from; bars.forEach((b, k) => { const word = restA.filter(x => x !== '|')[k]; c = raw.indexOf(word, c); let o = c; word.split(',').forEach((x, j) => { b[j].at = [n, o, x.length]; o += x.length + 1; }); c += word.length; });
      return;
    }
    if (!song.voices[w]) throw new TuneError(n, `"${w}" is not a voice or a command`, near(w, [...Object.keys(song.voices), 'chords', 'section', 'play']));
    if (!rest) throw new TuneError(n, `"${w}" has nothing to play`);
    const col = raw.indexOf(restA[0], raw.indexOf(w) + w.length), src = raw.slice(col).replace(/(^|\s)\/\/.*$/, '').trimEnd();
    sec.parts.push({ voice: w, src, line: n, col });
  });
  const names = Object.keys(song.sections);
  if (!song.play) song.play = names;
  if (!song.play.length && !song.cues.length) throw new TuneError(lines.length, 'nothing to play', 'add a section, or a cue such as "cue 0 whoosh"');
  return song;
}

const gridOf = (s, line, drum) => {
  const g = s.replace(/[\s|]/g, '');
  if (!g || (drum ? /[^xXo.2346]/ : /[^xXo.]/).test(g)) throw new TuneError(line, `bad rhythm "${s}"`, 'use x (hit) X (loud) o (soft) . (rest), 4 characters per beat, for example x...x...x...x...');
  return g;
};
const colsOf = (s, col) => [...s].flatMap((c, i) => (/[\s|]/.test(c) ? [] : [col + i])); // column of each step of a rhythm
// Named swings, as long:short ratios. jazz follows the tempo, as listeners preferred it in Friberg and Sundstrom 2002 (2.4 at 120 bpm, 1.5 at 300).
// shuffle: funk and half-time shuffles measure 1.65 to 1.8. hiphop: sampled breaks have a median of 1.2 on sixteenths (Frane 2017)
const FEELS = { jazz: bpm => [[120, 2.4], [150, 2.3], [200, 2], [250, 1.7], [300, 1.5]].reduce((y, [x, v], i, a) => (i && bpm > a[i - 1][0] ? (bpm >= x ? v : a[i - 1][1] + (v - a[i - 1][1]) * (bpm - a[i - 1][0]) / (x - a[i - 1][0])) : y), 2.4), shuffle: () => 1.7, hiphop: () => 1.2 };
const VEL = { x: .8, X: 1, o: .45 };
const DYN = { pp: .3, p: .45, mp: .6, mf: .75, f: .9, ff: 1 }; // written in a melody, they hold until the next one

const MAX_NOTES = 50000, MAX_SECONDS = 900;
export function schedule(song) {
  if (song.feel) { const q = FEELS[song.feel](song.bpm); song.swing = (q - 1) / (q + 1); song.swing8 = song.feel !== 'hiphop'; }
  const beat = 60 / song.bpm, tracks = {}, warnings = [], marks = [];
  const scale = SCALES[song.scale].map(x => (x + song.root) % 12);
  let t0 = -song.skip, count = 0;
  const lasts = song.play.reduce((x, k) => x + song.sections[k].bars * song.beats * beat, 0);
  if (lasts > MAX_SECONDS) throw new TuneError(1, `the song lasts ${Math.round(lasts)} seconds`, `stay under ${MAX_SECONDS}`);
  const at = b => { // swing pushes every second sixteenth, or eighth
    const div = song.swing8 ? 2 : 4, s = b * div, k = Math.floor(s + 1e-6);
    return (b + (k % 2 && Math.abs(s - k) < 1e-6 ? song.swing / div : 0)) * beat;
  };
  const add = (v, b, d, midi, vel, out, src, by, from) => {
    if (++count > MAX_NOTES) throw new TuneError(1, `more than ${MAX_NOTES} notes`, 'make the song shorter');
    let t = t0 + warp(at(b)), dur = warp(at(b) + d * beat) - warp(at(b));
    if (t < -1e-6) { dur += t; t = 0; if (dur < .1) return; } // cut off by skip
    (tracks[v] ||= []).push({ t: Math.max(0, t), dur, midi, vel, out, src, by, from, late, weak: Math.abs(b * 2 - Math.round(b * 2)) > 1e-6 ? 1 : Math.abs(b - Math.round(b)) > 1e-6 ? .5 : 0, swell });
  };
  let warp = x => x; // seconds inside a section, stretched by a ritard
  let swell = 1; // louder toward the middle of a phrase, softer at its ends
  let voicing = {}, late = 0; // late: seconds after the beat, for the notes of a rolled chord
  for (const name of song.play) {
    const s = song.sections[name], total = s.bars * song.beats;
    // a ritard slows the last two bars the way a runner stops: tempo falls to 43% along (1 + (v^3 - 1) x)^(1/3). Friberg and Sundberg 1999
    const rN = s.ritard ? Math.min(total, 2 * song.beats) : 0, r0 = total - rN, slow = [0]; for (let k = 1; k <= rN * 32; k++) slow.push(slow[k - 1] + beat / 32 / (1 + (.43 ** 3 - 1) * ((k - .5) / (rN * 32))) ** (1 / 3));
    warp = sec => { const b = sec / beat; if (!rN || b <= r0) return sec; const q = clamp((b - r0) * 32, 0, rN * 32), i = Math.min(rN * 32 - 1, Math.floor(q)); return r0 * beat + slow[i] + (slow[i + 1] - slow[i]) * (q - i); };
    marks.push({ name, t: t0, dur: warp(total * beat), gain: s.gain, fade: s.fade, lowpass: s.lowpass });
    const spans = []; // chord timeline in beats
    if (s.chords) for (let b = 0; b < s.bars; b++) {
      const c = s.chords[b % s.chords.length];
      c.forEach((ch, i) => spans.push({ b: b * song.beats + i * song.beats / c.length, d: song.beats / c.length, ch }));
    }
    const chordAt = b => { let r = spans[0]; for (const x of spans) if (x.b <= b + 1e-6) r = x; return r; };
    const voiced = (v, ch) => { // smallest move from the previous chord
      const c = song.voices[v].center, prev = voicing[v] || c;
      let best = null;
      for (let base = c - 14; base <= c + 6; base++) {
        if (((base % 12) + 12) % 12 !== ch.root) continue;
        for (let inv = 0; inv < Math.min(3, ch.iv.length); inv++) {
          const ns = ch.iv.map((x, i) => base + x + (i < inv ? 12 : 0)).sort((a, b) => a - b);
          const mean = ns.reduce((a, b) => a + b) / ns.length, cost = Math.abs(mean - prev) + .6 * Math.abs(mean - c);
          if (!best || cost < best.cost) best = { ns, cost, mean };
        }
      }
      voicing[v] = best.mean; return best.ns;
    };
    for (const p of s.parts) {
      const v = p.voice, kind = song.voices[v].kind, words = p.src.split(/\s+/);
      if (DRUMS.has(kind)) {
        const g = gridOf(p.src, p.line, true), cols = colsOf(p.src, p.col);
        for (let k = 0; k < total * 4; k++) { const c = g[k % g.length]; const at = [p.line, cols[k % g.length], 1]; if (c > '0' && c < '9') for (let j = 0; j < +c; j++) add(v, k / 4 + j / c / 4, .25 / c, 60, .5 + .3 * j / c, false, at); else if (c !== '.') add(v, k / 4, .25, 60, VEL[c], false, at); }
        continue;
      }
      const mode = words[0], arg = words.slice(1).join(' ');
      if (['hold', 'stab', 'arp', 'root', 'walk'].includes(mode)) {
        if (!spans.length) throw new TuneError(p.line, `"${mode}" follows the chords, but section "${name}" has none`, 'add a line such as: chords Am F C G');
        const word = [p.line, p.col, mode.length];
        if (mode === 'hold' && arg) throw new TuneError(p.line, `"hold" takes nothing after it, got "${arg}"`, `sound settings go on their own line: voice ${v} ${/=/.test(arg) ? arg : 'cutoff=900'}`);
        if (mode === 'hold') for (const x of spans) { voiced(v, x.ch).forEach((m, i) => { late = song.voices[v].bowed ? ((i * 37 + Math.round(x.b * 4)) % 5) * .006 : i * (STRUM[kind] || 0); add(v, x.b, x.d, m, .75 - i * .02, false, word, x.ch.at); }); late = 0; }
        else if (mode === 'arp') {
          const [dir = 'up', div = '8', extra] = words.slice(1), step = 4 / +div;
          if (!['up', 'down', 'updown', 'random'].includes(dir) || !['4', '8', '12', '16'].includes(div) || extra) throw new TuneError(p.line, `bad arp "${arg}"`, 'arp up|down|updown|random 4|8|12|16');
          const r = rng(hash(v + name) + song.seed);
          for (const x of spans) {
            let ns = voiced(v, x.ch); ns = [...ns, ns[0] + 12];
            const seq = dir === 'up' ? ns : dir === 'down' ? [...ns].reverse() : [...ns, ...ns.slice(1, -1).reverse()];
            const cnt = Math.round(x.d / step);
            for (let k = 0; k < cnt; k++) add(v, x.b + k * step, step * .95, dir === 'random' ? ns[Math.floor(r() * ns.length)] : seq[k % seq.length], k % 4 ? .62 : .85, false, word, x.ch.at);
          }
        } else {
          const g = gridOf(arg || (mode === 'walk' ? 'x...x...x...x...' : 'x...............'), p.line), cols = arg ? colsOf(p.src.slice(p.src.indexOf(words[1], mode.length)), p.col + p.src.indexOf(words[1], mode.length)) : null;
          for (let k = 0; k < total * 4; k++) {
            const c = g[k % g.length]; if (c === '.') continue;
            let d = 1; while (k + d < total * 4 && g[(k + d) % g.length] === '.' && d < 16) d++;
            const x = chordAt(k / 4), src = cols ? [p.line, cols[k % g.length], 1] : word, low = (pc) => { let m = song.voices[v].center - 5; while (((m % 12) + 12) % 12 !== pc) m++; return m; };
            const len = Math.min(d / 4, x.b + x.d - k / 4);
            if (mode === 'stab') { voiced(v, x.ch).forEach((m, i) => { late = i * (STRUM[kind] || 0) * .6; add(v, k / 4, Math.min(len, .5) * .9, m, VEL[c], false, src, x.ch.at); }); late = 0; }
            else if (mode === 'root') add(v, k / 4, len * .92, low(x.ch.bass), VEL[c], false, src, x.ch.at);
            else {
              const q = Math.round((k / 4 - x.b)) % 4, tones = [x.ch.bass, (x.ch.root + x.ch.iv[1]) % 12, (x.ch.root + 7) % 12];
              const nx = spans[(spans.indexOf(x) + 1) % spans.length];
              add(v, k / 4, len * .92, q === 3 && x.d >= 4 ? low(nx.ch.bass) + (low(nx.ch.bass) > low(x.ch.bass) ? -1 : 1) : low(tones[q % 3]), VEL[c], false, src, x.ch.at);
            }
          }
        }
        continue;
      }
      // written melody: A4:1.5 is a note and its length in beats, - is a rest, | checks the bar
      let b = 0, dyn = null; const evs = [];
      for (const found of p.src.matchAll(/\[[^\]]*\](?::[\d.]+[?!]?)?|\S+/g)) {
        const tk = found[0].replace(/^([^:]+?)(:[\d.]+)([?!])$/, '$1$3$2'), where = [p.line, p.col + found.index, found[0].length];
        if (Object.hasOwn(DYN, tk)) { dyn = DYN[tk]; continue; }
        if (tk === '|') {
          const off = b % song.beats;
          if (off > 1e-6 && song.beats - off > 1e-6) throw new TuneError(p.line, `the bar before this "|" has ${+off.toFixed(3)} beats, not ${song.beats}`, 'lengths are in beats: C5:1 is a quarter note, C5:.5 an eighth');
          continue;
        }
        const m = /^(\[[^\]]*\]|[^:]+)(?::([\d.]+))?$/.exec(tk), len = m && m[2] !== undefined ? +m[2] : 1;
        if (m && len < 1 / 64) throw new TuneError(p.line, `"${tk}" is too short`, 'the shortest note is 1/64 of a beat');
        if (!m || !(len > 0)) throw new TuneError(p.line, `cannot read "${tk}"`, 'write notes like A4:1.5, rests like -:1, chords like [A3 C4 E4]:2');
        if (m[1] !== '-') for (let q of m[1].replace(/[[\]]/g, '').trim().split(/\s+/)) {
          const slide = q[0] === '~', last = evs[evs.length - 1]; if (slide) q = q.slice(1);
          if (slide && !GLIDES.has(kind)) throw new TuneError(p.line, `${v} cannot slide`, 'slides work on bass808, reese, bass, lead and the recorded instruments');
          if (slide && !last) throw new TuneError(p.line, `"~${q}" has no note before it to slide from`);
          const marks = /[?!.]*$/.exec(q)[0], soft = marks.includes('?'), loud = marks.includes('!'), short = marks.includes('.'), midi = noteToMidi(q.slice(0, q.length - marks.length));
          if (midi === null) throw new TuneError(p.line, `"${q}" is not a note`, 'write a letter, optional # or b, and an octave, with ? for soft, ! for loud or . for short: F#4?:1. Or use hold, stab, arp, root, walk');
          const x = spans.length ? chordAt(b % total) : null;
          const out = !scale.includes(midi % 12) && !(x && x.ch.iv.some(i => (x.ch.root + i) % 12 === midi % 12));
          evs.push({ b, len, midi, vel: clamp((dyn ?? .8) * (soft ? .62 : loud ? 1.25 : 1), .15, 1), out, where, short, from: slide ? last.midi : undefined });
        }
        b += len;
      }
      for (const e of evs) e.tied = !e.short && (GLIDES.has(kind) || kind === 'piano') ? evs.some(x => Math.abs(x.b - (e.b + e.len)) < 1e-6) && e.len * beat < 1.5 : false;
      if (b > total + 1e-6) throw new TuneError(p.line, `this part is ${+b.toFixed(3)} beats, but section "${name}" is ${total}`, `cut it, or make the section ${Math.ceil(b / song.beats)} bars`);
      if (Math.abs(total / b - Math.round(total / b)) > 1e-6) warnings.push(`line ${p.line}: ${v} is ${+b.toFixed(3)} beats and does not repeat evenly in ${total}`);
      // KTH performance rules: a phrase starts about .5 dB down and ends 1 dB down (Friberg 1995), high notes are louder by 3 dB an octave (Friberg 1991)
      const H2 = song.human * 2, arch = (x, m) => 10 ** ((((x < .3 ? -.5 * (1 - x / .3) ** 2 : -(((x - .3) / .7) ** 2)) + clamp((m - song.voices[v].center) / 4, -3, 3)) * H2) / 30);
      for (let o = 0; o < total - 1e-6; o += b) for (const e of evs) if (o + e.b < total - 1e-6) { const ph = Math.min(b, 4 * song.beats); swell = arch(((o + e.b) % ph) / ph, e.midi); add(v, o + e.b, Math.min(e.len, total - o - e.b) * (e.short ? .4 : e.tied ? 1 + (.1717 - 10.9e-6 * e.len * beat * 1000) * H2 * .5 : .96), e.midi, e.vel, e.out, e.where, undefined, e.from); swell = 1; }
    }
    t0 += warp(total * beat);
  }
  return { tracks, marks, end: t0, warnings: [...new Set(warnings)] };
}

/* ---------- synthesis ---------- */
class Svf { // state variable filter, stable while the cutoff moves
  constructor() { this.a = 0; this.b = 0; }
  set(f, q) { this.g = Math.tan(Math.PI * clamp(f, 10, SR * .45) / SR); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); }
  run(x) {
    const v3 = x - this.b, v1 = this.d * (this.a + this.g * v3), v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.bp = v1; this.lp = v2; this.hp = x - this.k * v1 - v2; return v2;
  }
}
const blep = (p, dt) => { if (p < dt) { p /= dt; return p + p - p * p - 1; } if (p > 1 - dt) { p = (p - 1) / dt; return p * p + p + p + 1; } return 0; };
const adsr = (t, dur, a, d, s, r) => {
  const on = x => (x < a ? x / a : s + (1 - s) * Math.exp(-(x - a) / d));
  return t < dur ? on(t) : on(dur) * Math.exp(-(t - dur) / (r / 4));
};
const fadeEnd = (i, n) => Math.min(1, (n - i) / 240);

/* ---------- recorded instruments ---------- */
const BANK = new Map(); // name -> { rate, zones, L, R }
export function addInstrument(name, bytes) { // bytes: an unpacked instrument file, see tools/build-instruments.py
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), hn = v.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + hn))), N = h.frames, b = bytes.subarray(4 + hn);
  if (b.length !== N * 4) throw new Error(`the ${name} file is damaged`);
  const L = new Float32Array(N), R = new Float32Array(N); let m = 0, s = 0; // mid and side, as 16-bit differences
  for (let i = 0; i < N; i++) { m = (m + (b[i] | b[2 * N + i] << 8)) << 16 >> 16; s = (s + (b[N + i] | b[3 * N + i] << 8)) << 16 >> 16; L[i] = (m + s) / 32768; R[i] = (m - s) / 32768; }
  for (const z of h.zones) { if (z.le) z.ls = Math.max(4, z.ls); let e = 0; const n = Math.round(h.rate * .3), top = .5 / z.g; z.at = 0; for (let i = 0; i < Math.min(n, z.n); i++) { const x = L[z.o + i]; e += (x * x - e) * .004; if (Math.sqrt(e) > top) { z.at = Math.min(.09, i / h.rate); break; } } }
  BANK.set(name, { rate: h.rate, zones: h.zones, L, R });
}
const SINC = Array.from({ length: 65 }, (_, p) => { const u = p / 64, h = Array.from({ length: 8 }, (_, k) => { const x = k - 3 - u; return (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * (.5 + .5 * Math.cos(Math.PI * x / 4)); }), sum = h.reduce((a, b) => a + b); return Float32Array.from(h, y => y / sum); }); // 8-point windowed sinc, 64 positions between samples
function recorded(v, e, L, R, rand) {
  const b = BANK.get(v.file); if (!b) throw new Error(`the recording of "${v.file}" is not loaded. Call "await prepare(text)" before render(text)`);
  const drum = DRUMS.has(v.kind), midi = e.midi + (drum ? 0 : v.tune || 0);
  let zs = b.zones.filter(z => (drum ? z.d === v.kind : true)); const short = !drum && e.dur < .3 && zs.some(z => z.a === 1); if (!drum) zs = zs.filter(z => z.a === (short ? 1 : 0));
  const far = Math.min(...zs.map(z => Math.abs(z.m - midi))); zs = zs.filter(z => Math.abs(z.m - midi) < far + .7); // the closest recorded note
  const ls = [...new Set(zs.map(z => z.l))].sort((a, c) => a - c), l = ls[Math.min(ls.length - 1, Math.floor(clamp((e.vel - .4) / .5, 0, .999) * ls.length))]; zs = zs.filter(z => z.l === l);
  let z = zs[Math.floor(rand() * zs.length)]; if (z === v.lastTake && zs.length > 1) z = zs[(zs.indexOf(z) + 1) % zs.length]; v.lastTake = z;
  const base = 2 ** ((drum ? (v.tune || 0) + (rand() - .5) * .3 : midi - z.m + (rand() - .5) * .05) / 12) * b.rate / SR;
  const early = drum ? 0 : Math.min(e.t, z.at / base * b.rate / SR), i0 = Math.round((e.t - early) * SR), dur = drum || !z.le && e.dur > 60 ? 60 : e.dur + early, rel = v.release / 4, g = (z.le ? .33 : .66) * z.g * (e.vel * e.vel * .6 + e.vel * .4), cut = v.cutoff && v.cutoff < 16000 ? [new Svf(), new Svf()] : null;
  cut?.forEach(q => q.set(v.cutoff * (.5 + .5 * e.vel), .7));
  let p = 0, st = base; const max = Math.min(L.length, i0 + Math.ceil((dur + v.release * 1.6) * SR)), off = z.o, last = z.n - 3;
  for (let i = i0; i < max; i++) {
    const t = (i - i0) / SR; if (e.from !== undefined && ((i - i0) & 15) === 0) st = base * 2 ** ((e.from - e.midi) / 12 * Math.exp(-t / .06));
    if (z.le && p >= z.le - 6) p -= z.le - z.ls; if (p >= last) break;
    const k = Math.floor(p), u = p - k; p += st; if (i < 0) continue;
    const a = off + k, env = Math.min(1, t / Math.max(v.attack, 1e-4)) * (t < dur ? 1 : Math.exp(-(t - dur) / rel)) * g;
    let l1, r1; if (k >= 3 && k < last - 4) { const q = u * 64, qi = q | 0, w = q - qi, h0 = SINC[qi], h1 = SINC[qi + 1], BL = b.L, BR = b.R; l1 = 0; r1 = 0; for (let j = 0; j < 8; j++) { const c = h0[j] + (h1[j] - h0[j]) * w; l1 += BL[a - 3 + j] * c; r1 += BR[a - 3 + j] * c; } } else { l1 = b.L[a] + (b.L[a + 1] - b.L[a]) * u; r1 = b.R[a] + (b.R[a + 1] - b.R[a]) * u; } if (cut) { l1 = cut[0].run(l1); r1 = cut[1].run(r1); } L[i] += l1 * env; R[i] += r1 * env;
  }
}

function synthNote(v, e, L, R, rand) {
  if (v.file) return recorded(v, e, L, R, rand);
  const f = hz(e.midi + (DRUMS.has(v.kind) ? 0 : v.tune || 0)), slide = t => (e.from === undefined ? 1 : 2 ** ((e.from - e.midi) / 12 * Math.exp(-t / .045))), i0 = Math.round(e.t * SR), g0 = e.vel * e.vel * .5 + e.vel * .5;
  const write = (len, fn) => { const n = Math.min(Math.floor(len * SR), L.length - i0); for (let i = 0; i < n; i++) { const w = fadeEnd(i, n), o = fn(i / SR, i); L[i0 + i] += o[0] * g0 * w; R[i0 + i] += o[1] * g0 * w; } };
  const o = [0, 0], mono = x => { o[0] = o[1] = x; return o; };
  const saws = (n, det, spread) => {
    const os = []; for (let k = 0; k < n; k++) { const u = n > 1 ? k / (n - 1) * 2 - 1 : 0; os.push({ p: rand(), dt: f * 2 ** (u * det / 1200) / SR, d0: f * 2 ** (u * det / 1200) / SR, l: Math.sqrt((1 - u * spread) / 2), r: Math.sqrt((1 + u * spread) / 2) }); }
    const k = 1 / Math.sqrt(n);
    return bend => { let l = 0, r = 0; for (const x of os) { if (bend) x.dt = x.d0 * bend; const y = (2 * x.p - 1 - blep(x.p, x.dt)) * k; l += y * x.l; r += y * x.r; x.p += x.dt; if (x.p >= 1) x.p -= 1; } o[0] = l; o[1] = r; };
  };
  const { kind, cutoff, attack, release: rel } = v;
  // wobble: the filter opens and closes in time with the song, so many times a beat, the same for every note of the track
  const wob = v.wobble ? t => 2 ** ((v.depth ?? .7) * 3 * (.5 * Math.cos(TAU * v.wobble * (e.t + t) / v.beat) - .5)) : () => 1;
  if (kind === 'pad' || kind === 'strings') {
    const src = kind === 'pad' ? saws(7, 16, .9) : saws(5, 9, .7), fl = new Svf(), fr = new Svf(), ph = rand() * TAU, a = Math.min(attack, e.dur * .5);
    write(e.dur + rel, (t, i) => {
      src(); if (i % 32 === 0) { const c = cutoff * (1 + .25 * Math.sin(TAU * .13 * t + ph)) * (.55 + .45 * Math.min(1, t / (a * 2))) * wob(t); fl.set(c, .75); fr.set(c, .75); }
      const env = adsr(t, e.dur, a, 1.5, .85, rel); o[0] = fl.run(o[0]) * env * 1.2; o[1] = fr.run(o[1]) * env * 1.2; return o;
    });
  } else if (kind === 'lead') {
    const src = saws(3, 7, .5), fl = new Svf(), fr = new Svf(); let bend = 1;
    write(e.dur + rel, (t, i) => {
      if (i % 16 === 0) bend = (1 + .007 * Math.sin(TAU * 5.1 * t) * clamp((t - .25) / .3, 0, 1)) * slide(t); // vibrato on held notes
      src(bend); if (i % 16 === 0) { const c = (cutoff * (.45 + .9 * Math.exp(-t / .16)) * (.55 + .56 * e.vel) + f) * wob(t); fl.set(c, 1.1); fr.set(c, 1.1); }
      const env = adsr(t, e.dur, attack, .3, .7, rel); o[0] = fl.run(o[0]) * env; o[1] = fr.run(o[1]) * env; return o;
    });
  } else if (kind === 'square') {
    let p = 0, q = .5; const dt = f / SR, fl = new Svf(); fl.set(cutoff, .7);
    write(e.dur + rel, t => {
      const y = (p < .5 ? 1 : -1) + blep(p, dt) - blep(q, dt); p += dt; if (p >= 1) p -= 1; q += dt; if (q >= 1) q -= 1;
      return mono(fl.run(y) * .6 * adsr(t, e.dur, .003, .2, .6, rel));
    });
  } else if (kind === 'bass') {
    const src = saws(1, 0, 0), fl = new Svf(), f2 = new Svf(); let p = 0, bend = 1;
    write(e.dur + .08, (t, i) => {
      if (i % 16 === 0) bend = slide(t);
      src(bend); if (i % 16 === 0) { const c = cutoff * (.35 + 1.6 * e.vel * Math.exp(-t / .11)) * wob(t); fl.set(c, 1.3); f2.set(c * 1.4, .7); }
      p += f * bend / SR; const x = f2.run(fl.run(o[0] * 1.41)) * .75 + Math.sin(TAU * p) * .6; return mono(Math.tanh(x * 1.4) * .8 * adsr(t, e.dur, .004, .5, .75, .08));
    });
  } else if (kind === '808') { // a long sine with a punch in front. drive adds the overtones a phone can play
    let p = 0; const punch = e.from === undefined ? 1 : 0, dr = 1 + v.drive * 6, nm = 1 / Math.tanh(dr * .9);
    write(e.dur + rel, t => { p += f * slide(t) * (1 + punch * (2.6 * Math.exp(-t / .011) + .35 * Math.exp(-t / .045))) / SR; const x = Math.sin(TAU * p) * Math.exp(-t / 1.5); return mono((Math.tanh(x * dr + .18 * v.drive * x * x) * nm * .55 + x * .4) * adsr(t, e.dur, .0025, 9, 1, rel)); });
  } else if (kind === 'reese') { // two saws 30 cents apart beat against each other, over a clean mono sine. Only the saws are driven
    let p = 0, a = rand(), b = rand(), bend = 1; const fl = new Svf(), f2 = new Svf(), hp = new Svf(), sat = softSat(), dr = 1 + (v.drive ?? .5) * 8, det = 2 ** ((v.detune ?? 30) / 1200); hp.set(100, .7);
    write(e.dur + rel, (t, i) => {
      if (i % 16 === 0) { bend = slide(t); const c = cutoff * wob(t) * (.7 + .5 * e.vel); fl.set(c, 1.1); f2.set(c, .7); }
      const da = f * bend * det / SR, db2 = f * bend / det / SR; a += da; if (a >= 1) a -= 1; b += db2; if (b >= 1) b -= 1; p += f * bend / SR;
      hp.run(f2.run(fl.run((2 * a - 1 - blep(a, da) + 2 * b - 1 - blep(b, db2)) * .5)));
      return mono((sat(hp.hp * dr) / Math.tanh(dr) * .55 + Math.sin(TAU * p) * .62) * adsr(t, e.dur, .006, 9, 1, rel));
    });
  } else if (kind === 'sub') {
    write(e.dur + .1, t => mono(Math.tanh(Math.sin(TAU * f * t) * 1.5) * .8 * adsr(t, e.dur, .006, 1.2, .85, .1)));
  } else if (kind === 'epiano') {
    const dec = clamp(2.6 * (261 / f) ** .5, .5, 4), tr = rand() * TAU;
    write(Math.min(e.dur + rel, dec * 3), t => {
      const env = Math.exp(-t / dec) * adsr(t, e.dur, .002, 9, 1, rel);
      const m = Math.sin(TAU * f * t) * (.35 + 1.5 * e.vel * Math.exp(-t / .35)), tine = Math.sin(TAU * f * 14 * t) * .22 * e.vel * Math.exp(-t / .045) * (f * 14 < SR * .4 ? 1 : 0);
      const y = Math.sin(TAU * f * t + m + tine) * env * .8, a = .14 * Math.sin(TAU * 4.6 * t + tr); o[0] = y * (1 + a); o[1] = y * (1 - a); return o;
    });
  } else if (kind === 'piano') {
    const ps = [], B = .0004 * (f / 261) ** 1.2; // a few stretched partials per string, highs die first
    for (let k = 1; k <= 14; k++) { const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 15000) break; ps.push({ w: TAU * fk / SR, a: Math.abs(Math.sin(Math.PI * k * .121)) / k ** (1.55 - .45 * e.vel) * 2.4, d: clamp(3.6 * (261 / f) ** .55, .5, 7) / (1 + .32 * (k - 1)), p: rand() * TAU, s: (k % 2 ? 1 : -1) * .16 }); }
    const nf = new Svf(); nf.set(1800, .8);
    write(Math.min(e.dur + rel, 9), (t, i) => {
      let l = 0, r = 0; for (const p of ps) { const y = p.a * (.75 * Math.exp(-t / p.d) + .25 * Math.exp(-t / (p.d * .22))) * Math.sin(p.w * i + p.p); l += y * (1 - p.s); r += y * (1 + p.s); }
      const th = nf.run((rand() * 2 - 1) * Math.exp(-t / .012)) * .12 * e.vel, env = Math.min(1, t / .0015) * (t < e.dur ? 1 : Math.exp(-(t - e.dur) / (rel / 4)));
      o[0] = (l * .5 + th) * env; o[1] = (r * .5 + th) * env; return o;
    });
  } else if (kind === 'organ') {
    const h = [[.5, .5], [1, 1], [1.5, .35], [2, .6], [3, .4], [4, .25], [6, .1], [8, .1]].filter(x => x[0] * f < 16000);
    write(e.dur + rel, t => {
      let y = 0; for (const [k, a] of h) y += a * Math.sin(TAU * f * k * t + k); const a = .12 * Math.sin(TAU * 6.1 * t), en = adsr(t, e.dur, .006, 9, 1, rel) * .3; o[0] = y * (1 + a) * en; o[1] = y * (1 - a) * en; return o;
    });
  } else if (kind === 'pluck' || kind === 'guitar') {
    const N = SR / f, len = Math.floor(N - .5), buf = new Float32Array(len), fl = new Svf(); fl.set(Math.min(cutoff * (.5 + .6 * e.vel), 16000), .7);
    for (let i = 0; i < len; i++) buf[i] = fl.run(rand() * 2 - 1);
    const pick = Math.max(1, Math.floor(len * .18)), ex = Float32Array.from(buf, (x, i) => x - buf[(i + pick) % len]); buf.set(ex);
    let mx = 0, mean = 0; for (const x of buf) mean += x / len; for (let i = 0; i < len; i++) { buf[i] -= mean; mx = Math.max(mx, Math.abs(buf[i])); }
    const fr = N - .5 - len, C = (1 - fr) / (1 + fr), dec = .001 ** (1 / (f * (kind === 'guitar' ? 3.2 : 1.8) * clamp((220 / f) ** .4, .4, 1.6)));
    let p = 0, z = 0, ax = 0, ay = 0;
    write(Math.min(e.dur + rel, 5), t => {
      const x = buf[p], lp = .5 * (x + z); z = x; const y = C * lp + ax - C * ay; ax = lp; ay = y; buf[p] = y * dec; p = (p + 1) % len;
      return mono(x / (mx || 1) * .8 * (t < e.dur ? 1 : Math.exp(-(t - e.dur) / (rel / 4))));
    });
  } else if (kind === 'bell') {
    const ps = [[1, 1, 2.2], [2, .55, 1.5], [2.76, .4, 1.1], [5.4, .22, .5], [8.93, .1, .22]].filter(x => x[0] * f < 18000);
    write(Math.min(e.dur + rel, 5), t => { let y = 0; for (const [k, a, d] of ps) y += a * Math.exp(-t / d) * Math.sin(TAU * f * k * t); return mono(y * .45 * Math.min(1, t / .001) * (t < e.dur ? 1 : Math.exp(-(t - e.dur) / (rel / 4)))); });
  } else drumHit(kind, e, write, mono, rand, v);
}
function drumHit(kind, e, write, mono, rand, v) {
  const tune = (1 + (rand() - .5) * .02) * 2 ** ((v.tune || 0) / 12), len = 1 + (rand() - .5) * .16, hard = .7 + .3 * e.vel; // no two hits are the same
  const nz = () => rand() * 2 - 1, f1 = new Svf(), f2 = new Svf();
  if (kind === 'kick') { let p = 0; f1.set(4000, 1.2); write(.5, t => { f1.run(nz()); p += (47 + 150 * Math.exp(-t / .028) + 500 * hard * Math.exp(-t / .004)) * tune / SR; return mono((Math.tanh(Math.sin(TAU * p) * 1.7) * Math.exp(-t / (.16 * len)) + f1.bp * .7 * hard * Math.exp(-t / .004)) * Math.min(1, t / .0008) * 1.05); }); }
  else if (kind === 'snare') { f1.set(1500 * tune, .7); f2.set(9500 * hard, .7); let p = 0; write(.32, t => { p += (180 + 90 * Math.exp(-t / .018)) * tune / SR; f1.run(nz()); return mono(Math.tanh(Math.sin(TAU * p) * .75 * Math.exp(-t / .07) + f2.run(f1.hp) * .95 * Math.exp(-t / (.075 * len))) * 1.05); }); }
  else if (kind === 'clap') { f1.set(1350, 1.4); f2.set(1350, 1.4); const o2 = [0, 0]; write(.35, t => { const b = t < .03 ? Math.exp(-(t % .01) / .0035) : Math.exp(-(t - .03) / .075), c = nz() * .7; f1.run(c + nz() * .5); f2.run(c + nz() * .5); o2[0] = f1.bp * b * 1.5; o2[1] = f2.bp * b * 1.5; return o2; }); } // several hands: not the same on both sides
  else if (kind === 'hat' || kind === 'ohat' || kind === 'crash') {
    const d = { hat: .032, ohat: .19, crash: .75 }[kind] * len * (.6 + .4 * hard), fs = [205.3, 304.4, 369.6, 522.7, 540, 800].map(x => x * (kind === 'crash' ? 1.3 : 1.6)), ph = fs.map(() => rand()); f1.set((kind === 'crash' ? 4200 : 7800) * tune, .8);
    f2.set((kind === 'crash' ? 4200 : 7800) * tune, .8); const o2 = [0, 0];
    write(d * 6, t => { let y = 0; for (let k = 0; k < 6; k++) { ph[k] = (ph[k] + fs[k] / SR) % 1; y += ph[k] < .5 ? 1 : -1; } const c = nz() * .55, g = Math.exp(-t / d) * Math.min(1, t / .0006); f1.run(y / 6 * .55 + c + nz() * .35); f2.run(y / 6 * .55 + c + nz() * .35); o2[0] = f1.hp * g; o2[1] = f2.hp * g; return o2; });
  } else if (kind === 'shaker') { f1.set(6200, 1); f2.set(6200, 1); const o2 = [0, 0]; write(.12, t => { const c = nz() * .7, g = 1.5 * Math.min(1, t / .014) * Math.exp(-t / .03); f1.run(c + nz() * .5); f2.run(c + nz() * .5); o2[0] = f1.bp * g; o2[1] = f2.bp * g; return o2; }); }
  else if (kind === 'rim') write(.09, t => mono((Math.sin(TAU * 1720 * t) * .7 + Math.sin(TAU * 510 * t) * .5 + nz() * .2 * Math.exp(-t / .002)) * Math.exp(-t / .014)));
  else if (kind === 'tom') { let p = 0; write(.5, t => { p += (95 + 70 * Math.exp(-t / .05)) * tune / SR; return mono(Math.sin(TAU * p) * Math.exp(-t / .15)); }); }
}

/* ---------- sound effects ---------- */
// Each returns seconds and a function of (time, 0..1 progress, pitch ratio, noise)
const sweep = () => new Svf();
export const SFX = {
  whoosh: { d: .7, about: 'air passing, for transitions', make: (p) => { const f = sweep(); return (t, u, n) => { f.set((250 + 3800 * Math.sin(Math.PI * u) ** 2) * p, 1.3); f.run(n()); return f.bp * 1.5 * Math.sin(Math.PI * u) ** 1.6; }; } },
  swipe: { d: .22, about: 'short whoosh, for small moves', make: (p) => { const f = sweep(); return (t, u, n) => { f.set((900 + 5200 * u) * p, 1.1); f.run(n()); return f.bp * Math.sin(Math.PI * u) ** 1.3; }; } },
  riser: { d: 2, about: 'tension up, ends on the hit', make: (p) => { const f = sweep(); let a = 0, b = 0; return (t, u, n) => { f.set((300 + 7000 * u * u) * p, 1.5); f.run(n()); a += 110 * p * 2 ** (u * 2) / SR; b += 110.9 * p * 2 ** (u * 2) / SR; return (f.bp * .8 + ((a % 1) + (b % 1) - 1) * .22) * u * u * Math.min(1, (1 - u) * 90); }; } },
  impact: { d: 1.8, about: 'big low hit, for a logo or a title', make: (p) => { const f = sweep(); let a = 0; return (t, u, n) => { a += (36 + 90 * Math.exp(-t / .05)) * p / SR; f.set(200 + 5000 * Math.exp(-t / .06), .8); return Math.tanh(Math.sin(TAU * a) * 1.8 * Math.exp(-t / .5) + f.run(n()) * Math.exp(-t / .22)); }; } },
  click: { d: .04, about: 'button or mouse click', make: (p) => (t, u, n) => (Math.sin(TAU * 2300 * p * t) * .7 + n() * .4) * Math.exp(-t / .004) },
  tick: { d: .05, about: 'softer click, for counters and lists', make: (p) => t => Math.sin(TAU * 1300 * p * t) * Math.exp(-t / .008) * .8 },
  pop: { d: .12, about: 'something appears', make: (p) => { let a = 0; return t => { a += (380 + 900 * Math.min(1, t / .04)) * p / SR; return Math.sin(TAU * a) * Math.exp(-t / .025); }; } },
  key: { d: .07, about: 'one keyboard key', make: (p) => { const f = sweep(); f.set(2600 * p, 1.2); return (t, u, n) => { f.run(n()); return f.bp * 1.6 * (Math.exp(-t / .004) + .4 * Math.exp(-Math.abs(t - .03) / .003)) + Math.sin(TAU * 210 * p * t) * .3 * Math.exp(-t / .012); }; } },
  success: { d: .9, about: 'two rising notes', make: (p) => t => [[0, 659.3], [.11, 987.8]].reduce((s, [a, f]) => t < a ? s : s + (Math.sin(TAU * f * p * (t - a)) + .3 * Math.sin(TAU * 2 * f * p * (t - a))) * Math.exp(-(t - a) / .2) * .5, 0) },
  error: { d: .4, about: 'two low buzzes', make: (p) => t => (t % .17 < .11 && t < .3 ? Math.tanh(3 * Math.sin(TAU * 155 * p * t)) * .5 : 0) * Math.min(1, (t % .17) / .004) * Math.min(1, Math.max(0, .11 - (t % .17)) / .01) },
  coin: { d: .5, about: 'game pickup', make: (p) => { let a = 0; return t => { a += (t < .07 ? 987.8 : 1318.5) * p / SR; return (a % 1 < .5 ? .5 : -.5) * Math.exp(-Math.max(0, t - .07) / .12); }; } },
  jump: { d: .22, about: 'game jump', make: (p) => { let a = 0; return (t, u) => { a += (190 + 520 * u) * p / SR; return (a % 1 < .5 ? .5 : -.5) * (1 - u); }; } },
  laser: { d: .3, about: 'game shot', make: (p) => { let a = 0; return t => { a += (170 + 1900 * Math.exp(-t / .06)) * p / SR; return (2 * (a % 1) - 1) * .6 * Math.exp(-t / .09); }; } },
  explosion: { d: 1.4, about: 'noise blast', make: (p) => { const f = sweep(); return (t, u, n) => { f.set((90 + 2600 * Math.exp(-t / .22)) * p, .9); return Math.tanh(f.run(n()) * 3.2) * Math.exp(-t / .4); }; } },
  glitch: { d: .35, about: 'digital stutter', make: (p) => { let h = 0, c = 0, f = 400; return (t, u, n) => { if (c-- <= 0) { c = 500 + Math.abs(n()) * 1900; f = 120 + Math.abs(n()) * 3200; h = Math.abs(n()) > .3 ? 1 : 0; } return h * Math.sign(Math.sin(TAU * f * p * t)) * .5; }; } },
  shimmer: { d: 1.6, about: 'sparkle, for a reveal', make: (p) => t => [0, 4, 7, 12, 16, 19].reduce((s, k, i) => { const a = i * .06; return t < a ? s : s + Math.sin(TAU * 1046.5 * p * 2 ** (k / 12) * (t - a)) * Math.exp(-(t - a) / .35) * .22; }, 0) },
};
const LEAD = { riser: 1, whoosh: .5, swipe: .5 }; // how much of the effect plays before its cue
function renderCue(c, L, R, seed) {
  const s = SFX[c.name], d = s.d * c.len, fn = s.make(2 ** (c.pitch / 12)), r = rng(hash(c.name) + seed), n = () => r() * 2 - 1;
  const i0 = Math.max(0, Math.round((c.t - d * (LEAD[c.name] || 0)) * SR)), N = Math.floor(d * SR), g = db(c.gain - 9), a = (c.pan + 1) * Math.PI / 4;
  for (let i = 0; i < N && i0 + i < L.length; i++) { const y = fn(i / SR / c.len, i / N, n) * g * fadeEnd(i, N) * Math.min(1, i / 24); L[i0 + i] += y * Math.cos(a) * Math.SQRT2; R[i0 + i] += y * Math.sin(a) * Math.SQRT2; }
}

/* ---------- effects and mix ---------- */
function reverb(inL, inR) {
  const S = SR / 44100, mk = (x, k) => ({ b: new Float32Array(Math.round((x + k) * S)), i: 0, z: 0 }), N = inL.length, oL = new Float32Array(N), oR = new Float32Array(N);
  const cs = [0, 23].map(k => [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(x => mk(x, k))), as = [0, 23].map(k => [556, 441, 341, 225].map(x => mk(x, k)));
  const pre = Math.round(.018 * SR), hp = [new Svf(), new Svf()]; hp.forEach(h => h.set(220, .7));
  for (let n = 0; n < N; n++) {
    const x = n >= pre ? (inL[n - pre] + inR[n - pre]) * .5 : 0;
    for (let c = 0; c < 2; c++) {
      let y = 0;
      for (const q of cs[c]) { const v = q.b[q.i]; q.z = v * .72 + q.z * .28; q.b[q.i] = x + q.z * .86; if (++q.i === q.b.length) q.i = 0; y += v; }
      for (const q of as[c]) { const v = q.b[q.i]; q.b[q.i] = y + v * .5; y = v - y; if (++q.i === q.b.length) q.i = 0; }
      hp[c].run(y * .13); (c ? oR : oL)[n] = hp[c].hp;
    }
  }
  return [oL, oR];
}
// seconds to fade by 60 dB, size of the room, high cut, wait before the first echo, level
const SPACES = { room: [.35, .3, 6500, .004, .5], plate: [2.05, .6, 9000, .008, .36], hall: [2.5, 1, 5200, .024, .36], church: [4.1, 1.3, 3800, .034, .32] }; // decay times: listening room .2-.4 s (EBU), concert hall about 2 s (Beranek), churches 1.2-3.5 s
// Eight delay lines that feed each other through a matrix without zeros, about one second in all (Jot 1992), behind four
// diffusers with Dattorro's lengths, slowly moving so nothing rings
function space(inL, inR, [rt, size, high, wait, level]) {
  const N = inL.length, oL = new Float32Array(N), oR = new Float32Array(N), T = [3089, 3581, 4201, 4801, 5351, 5903, 6449, 7019].map(x => Math.round(x * size * SR / 44100)), bufs = T.map(d => new Float32Array(d + 64)), g = T.map(d => 10 ** (-3 * d / SR / rt)), lp = new Float64Array(8), y = new Float64Array(8), pre = Math.round(wait * SR), dampC = 1 - Math.exp(-TAU * high / SR);
  const ap = [[210, .75], [159, .75], [562, .625], [410, .625]].flatMap(([d, k]) => [0, 1].map(c => ({ b: new Float32Array(Math.round((d + c * 13) * SR / 44100)), i: 0, k, c }))), er = [[.0043, .8, .3], [.0117, .3, .7], [.0191, .55, .2], [.0273, .2, .5], [.041, .3, .12], [.058, .1, .24]].map(([t, a, c]) => [Math.round(t * size * SR) + pre, a, c]), hp = [new Svf(), new Svf()]; hp.forEach(h => h.set(200, .7));
  const rs = new Float64Array(8), rc = new Float64Array(8), cw = Float64Array.from(rs, (_, k) => Math.cos(TAU * (.31 + k * .077) / SR)), sw = Float64Array.from(rs, (_, k) => Math.sin(TAU * (.31 + k * .077) / SR));
  for (let n = 0; n < N; n++) {
    if ((n & 4095) === 0) for (let k = 0; k < 8; k++) { const ph = TAU * (.31 + k * .077) * n / SR + k; rs[k] = Math.sin(ph); rc[k] = Math.cos(ph); } // exact again every 4096 samples
    let a = n >= pre ? inL[n - pre] : 0, c = n >= pre ? inR[n - pre] : 0;
    for (const q of ap) { const x = q.c ? c : a, z = q.b[q.i], w = x + z * q.k; q.b[q.i] = w; if (++q.i === q.b.length) q.i = 0; if (q.c) c = z - w * q.k; else a = z - w * q.k; }
    let sum = 0; for (let k = 0; k < 8; k++) { const B = bufs[k], m = 12 + 9 * rs[k], d = T[k] + m; { const c0 = rc[k] * cw[k] - rs[k] * sw[k]; rs[k] = rs[k] * cw[k] + rc[k] * sw[k]; rc[k] = c0; } const r = n - d, i = Math.floor(r), u = r - i, len = B.length, j = ((i % len) + len) % len, x = B[j] * (1 - u) + B[(j + 1) % len] * u; lp[k] += (x - lp[k]) * dampC; y[k] = lp[k] * g[k]; sum += y[k]; }
    sum *= .25; for (let k = 0; k < 8; k++) bufs[k][n % bufs[k].length] = (k % 2 ? c : a) * .5 + y[k] - sum;
    let l = (y[0] + y[2] - y[4] + y[6]) * level, r = (y[1] + y[3] - y[5] + y[7]) * level; for (const [d, e, f] of er) if (n >= d) { l += inL[n - d] * e * .22 + inR[n - d] * f * .22; r += inR[n - d] * e * .22 + inL[n - d] * f * .22; }
    hp[0].run(l); hp[1].run(r); oL[n] = hp[0].hp; oR[n] = hp[1].hp;
  }
  return [oL, oR];
}
function glueBus(L, R, amount) { // one compressor and a little warmth over the whole mix: 2:1, 30 ms attack, 2 to 4 dB of reduction
  const k = db(-16 - lufs(L, R)), hp = new Svf(), at = 1 - Math.exp(-1 / (.03 * SR)), re = 1 - Math.exp(-1 / (.25 * SR)); hp.set(110, .6); let e = 0, g = 0; const sl = softSat(), sr = softSat(), th = -20, dr = 1 + amount * 1.1, back = 1 / Math.tanh(dr) / k;
  for (let i = 0; i < L.length; i++) { hp.run((L[i] + R[i]) * .5 * k); e += (hp.hp * hp.hp - e) * .003; const over = Math.max(0, 10 * Math.log10(e + 1e-12) - th), want = -over * amount * .5; g += (want - g) * (want < g ? at : re); const m = k * 10 ** (g / 20); L[i] = sl(L[i] * m * dr) * back; R[i] = sr(R[i] * m * dr) * back; }
}
function vinyl(L, R, amount, rand) { // hiss, and a click now and then
  const f = new Svf(), h = new Svf(); f.set(1800, .7); h.set(3200, 1.2); let c = 0, side = 0;
  for (let i = 0; i < L.length; i++) { if (rand() < 9 / SR) { c = (rand() - .5) * rand() ** 2 * 2.6; side = rand() - .5; } f.run((rand() - .5) * .02); h.run(c); c *= .86; const n = (f.lp * .8 + h.bp) * amount * .35; L[i] += n * (1 + side); R[i] += n * (1 - side); }
}
function pingpong(L, R, time) {
  const d = Math.max(1, Math.round(time * SR)), N = L.length, oL = new Float32Array(N), oR = new Float32Array(N), f = [new Svf(), new Svf()], h = [new Svf(), new Svf()]; f.forEach(x => x.set(3200, .6)); h.forEach(x => x.set(300, .7));
  for (let n = d; n < N; n++) { h[0].run((L[n - d] + R[n - d]) * .5 + oR[n - d] * .42); oL[n] = f[0].run(h[0].hp); h[1].run(oL[n - d] * .85); oR[n] = f[1].run(h[1].hp); }
  return [oL, oR];
}
const biquad = (x, b0, b1, b2, a1, a2) => { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
export function lufs(L, R) { // ITU-R BS.1770-4 integrated loudness at 48 kHz
  const k = c => biquad(biquad(c, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), 1, -2, 1, -1.99004745483398, .99007225036621);
  const a = k(L), b = k(R), H = 4800, sums = [];
  for (let i = 0; i + H <= a.length; i += H) { let s = 0; for (let j = i; j < i + H; j++) s += a[j] * a[j] + b[j] * b[j]; sums.push(s / H); }
  const blocks = []; if (sums.length < 4) blocks.push(sums.reduce((x, y) => x + y, 0) / (sums.length || 1));
  for (let i = 0; i + 4 <= sums.length; i++) blocks.push((sums[i] + sums[i + 1] + sums[i + 2] + sums[i + 3]) / 4);
  const l = p => -.691 + 10 * Math.log10(p + 1e-20), mean = q => q.reduce((x, y) => x + y, 0) / (q.length || 1);
  const g1 = blocks.filter(p => l(p) > -70); if (!g1.length) return -70;
  const th = l(mean(g1)) - 10; return l(mean(g1.filter(p => l(p) > th)));
}
function limit(L, R, ceil) { // look-ahead limiter: gain is ready before the peak arrives
  const la = Math.round(.004 * SR), N = L.length, g = new Float32Array(N + la).fill(1); let most = 1;
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (p > ceil) g[i] = ceil / p; }
  const q = []; const m = new Float32Array(N); // sliding minimum over the look-ahead window
  for (let i = 0; i < N + la; i++) { while (q.length && g[q[q.length - 1]] >= g[i]) q.pop(); q.push(i); while (q[0] < i - 2 * la) q.shift(); if (i >= la) m[i - la] = g[q[0]]; }
  let e = 1; const rel = Math.exp(-1 / (.09 * SR)), box = new Float32Array(la).fill(1); let s = la, bi = 0;
  for (let i = 0; i < N; i++) { e = m[i] < e ? m[i] : m[i] + (e - m[i]) * rel; s += e - box[bi]; box[bi] = e; bi = (bi + 1) % la; const k = Math.min(s / la, g[i]); most = Math.min(most, k); L[i] *= k; R[i] *= k; }
  return -toDb(most);
}
// tanh without the harsh aliasing of a plain waveshaper: the average of tanh between two samples, from its antiderivative ln cosh
const lncosh = x => { const a = Math.abs(x); return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2; };
const softSat = () => { let x1 = 0, f1 = 0, y1 = 0; return x => { const f = lncosh(x), d = x - x1, y = Math.abs(d) > 1e-5 ? (f - f1) / d : Math.tanh((x + x1) / 2), out = y * 1.3 - y1 * .3; x1 = x; f1 = f; y1 = y; return out; }; }; // the last step lifts back the highs that averaging two samples takes away
// The true peak: the highest point of the wave between samples too, which is what a player's converter reaches (ITU-R BS.1770, 4 times oversampled)
const TP = [.25, .5, .75].map(u => Array.from({ length: 24 }, (_, k) => { const x = k - 11 - u; return Math.sin(Math.PI * x) / (Math.PI * x) * (.5 + .5 * Math.cos(Math.PI * x / 12)); })); // windowed sinc, three points between samples
const truePeak = (L, R) => { let p = 0; for (const X of [L, R]) for (let i = 0; i < X.length; i++) { const b = Math.abs(X[i]); if (b > p) p = b; if (b < p * .4 || i < 11 || i > X.length - 13) continue; for (const h of TP) { let y = 0; for (let k = 0; k < 24; k++) y += X[i - 11 + k] * h[k]; if (y > p) p = y; else if (-y > p) p = -y; } } return p; };
const peakOf = (L, R) => { let p = 0; for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); return p; };
const rms = (L, R) => { let s = 0; for (let i = 0; i < L.length; i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * L.length || 1)); };

export function render(text, opt = {}) {
  const song = typeof text === 'string' ? parse(text) : text, sch = schedule(song);
  const cueEnd = Math.max(0, ...song.cues.map(c => c.t + SFX[c.name].d * c.len * (1 - (LEAD[c.name] || 0))));
  if (song.loop && !sch.end) throw new TuneError(1, 'loop needs a section');
  const full = song.loop ? sch.end + 3 : song.length ?? Math.max(sch.end ? sch.end + 2.5 : 0, cueEnd + .3);
  let N = Math.ceil(full * SR), dur = full, mL = new Float32Array(N), mR = new Float32Array(N); const rL = new Float32Array(N), rR = new Float32Array(N), dL = new Float32Array(N), dR = new Float32Array(N);
  const duck = new Float32Array(N);
  for (const [v, evs] of Object.entries(sch.tracks)) if (['kick', 'kitkick', 'livekick'].includes(song.voices[v].kind)) for (const e of evs) { const a = Math.round(e.t * SR); for (let i = 0; i < SR * .3 && a + i < N; i++) duck[a + i] = Math.max(duck[a + i], Math.exp(-i / SR / .09) * Math.min(1, i / 120) * e.vel); }
  const secGain = new Float32Array(N).fill(1);
  for (const m of sch.marks) { const a = Math.round(m.t * SR), n = Math.round(m.dur * SR), last = m === sch.marks[sch.marks.length - 1]; for (let i = 0; a + i < N && (i < n || last); i++) secGain[a + i] = db(m.gain) * (m.fade === 'in' ? Math.min(1, i / n) : m.fade === 'out' ? Math.max(0, 1 - i / n) ** 1.5 : 1); }
  let sweep = null; // a filter over every track of a section, still or opening
  if (sch.marks.some(m => m.lowpass)) { sweep = new Float32Array(Math.ceil(N / 16)); let c = 20000, at = 0; for (let k = 0; k < sweep.length; k++) { const t = k * 16 / SR; while (at < sch.marks.length - 1 && sch.marks[at + 1].t <= t) at++; const m = sch.marks[at], w = m.lowpass ? m.lowpass[0] * (m.lowpass[1] / m.lowpass[0]) ** clamp((t - m.t) / m.dur, 0, 1) : 20000; c += (w - c) * .12; sweep[k] = c; } }
  const drL = new Float32Array(song.punch ? N : 0), drR = new Float32Array(song.punch ? N : 0);
  const stems = {}, info = {}, band = pink(song.seed + 4242);
  for (const [name, evs] of Object.entries(sch.tracks)) {
    const v = song.voices[name]; v.beat = 60 / song.bpm; const L = new Float32Array(N), R = new Float32Array(N), rand = rng(hash(name) + song.seed), own = pink(hash(name) + song.seed), step = 15 / song.bpm;
    // The band drifts together and each player a little on top: about 5 ms, half of what players measure, which listeners rate best (Senn et al. 2016).
    // Loudness follows the beat in a pattern that repeats, as drummers do (Rasanen et al. 2015), with only a little chance on top
    for (const e of evs) { if (e.t >= dur) continue; const H = song.human * 2, n = Math.round(e.t / step), j = (band(n) * .004 + own(n) * .003 + (e.late || 0)) * H; synthNote(v, { ...e, t: Math.max(0, e.t + j), vel: clamp(e.vel * (1 + (rand() - .5) * .07 * H) * (1 - (e.weak || 0) * .22 * H) * (e.swell || 1), 0, 1) }, L, R, rand); }
    if (v.drive && v.kind !== '808' && v.kind !== 'reese') { const d = 1 + v.drive * 9, p = peakOf(L, R) || 1, q = p / Math.tanh(d); const sl = softSat(), sr = softSat(); for (let i = 0; i < N; i++) { L[i] = sl(L[i] / p * d) * q * (1 - v.drive * .35); R[i] = sr(R[i] / p * d) * q * (1 - v.drive * .35); } }
    if (sweep) { const fl = new Svf(), fr = new Svf(); for (let i = 0; i < N; i++) { const c = sweep[i >> 4]; if ((i & 15) === 0) { fl.set(c, .8); fr.set(c, .8); } const l = fl.run(L[i]), q = fr.run(R[i]); if (c < 19000) { L[i] = l; R[i] = q; } } }
    const g = db(v.gain), a = (v.pan + 1) * Math.PI / 4, gl = Math.cos(a) * Math.SQRT2 * g, gr = Math.sin(a) * Math.SQRT2 * g, xl = new Svf(), xr = new Svf(); xl.set(200, .7); xr.set(200, .7);
    for (let i = 0; i < N; i++) { const lo = 1 - v.duck * duck[i], hi = 1 - v.duck * .3 * duck[i]; if (v.duck) { xl.run(L[i]); xr.run(R[i]); L[i] = xl.lp * lo + (L[i] - xl.lp) * hi; R[i] = xr.lp * lo + (R[i] - xr.lp) * hi; } const k = secGain[i]; L[i] *= gl * k; R[i] *= gr * k; mL[i] += L[i]; mR[i] += R[i]; if (song.punch && DRUMS.has(v.kind)) { drL[i] += L[i]; drR[i] += R[i]; } rL[i] += L[i] * v.reverb; rR[i] += R[i] * v.reverb; dL[i] += L[i] * v.delay; dR[i] += R[i] * v.delay; }
    info[name] = { notes: evs.length, level: rms(L, R), peak: peakOf(L, R), low: evs.reduce((x, e) => Math.min(x, e.midi), 999), high: evs.reduce((x, e) => Math.max(x, e.midi), 0), drum: DRUMS.has(v.kind), out: evs.filter(e => e.out).length, melody: evs.length > 3 && evs.every(e => !e.by) && Math.min(...evs.map(e => e.midi)) >= 55 };
    if (v.kind === 'rec') { const ms = BANK.get(v.file).zones.map(z => z.m), lo = Math.min(...ms), hi = Math.max(...ms), t = v.tune || 0; if (info[name].low + t < lo - 3 || info[name].high + t > hi + 3) info[name].far = `${midiName(Math.round(lo))} to ${midiName(Math.round(hi))}`; }
    if (opt.stems) stems[name] = [L, R];
  }
  if (song.cues.length) { const L = new Float32Array(N), R = new Float32Array(N); for (const [i, c] of song.cues.entries()) renderCue(c, L, R, song.seed + i); for (let i = 0; i < N; i++) { mL[i] += L[i]; mR[i] += R[i]; rL[i] += L[i] * .12; rR[i] += R[i] * .12; } if (opt.stems) stems.cues = [L, R]; info.cues = { notes: song.cues.length, level: rms(L, R), peak: peakOf(L, R), drum: true, out: 0 }; }
  const [pL, pR] = pingpong(dL, dR, 60 / song.bpm * .75); for (let i = 0; i < N; i++) { mL[i] += pL[i]; mR[i] += pR[i]; rL[i] += pL[i] * .25; rR[i] += pR[i] * .25; }
  const sp = song.space || (Object.keys(sch.tracks).some(k => song.voices[k].file) ? 'hall' : null), [vL, vR] = sp ? space(rL, rR, SPACES[sp]) : reverb(rL, rR); const hL = new Svf(), hR = new Svf(); hL.set(26, .7); hR.set(26, .7);
  const s1 = new Svf(), s2 = new Svf(); s1.set(100, .54); s2.set(100, 1.31); // bass in the middle: nothing on the sides under 100 Hz, 24 dB an octave
  for (let i = 0; i < N; i++) { hL.run(mL[i] + vL[i]); hR.run(mR[i] + vR[i]); const mid = (hL.hp + hR.hp) * .5; s1.run((hL.hp - hR.hp) * .5); s2.run(s1.hp); mL[i] = mid + s2.hp; mR[i] = mid - s2.hp; }
  if (song.punch) { // the drums again, squashed 10:1 with a 10 ms attack and 200 ms release, mixed under the dry ones
    let e = 0, g = 0; const at = 1 - Math.exp(-1 / (.01 * SR)), re = 1 - Math.exp(-1 / (.2 * SR)), ref = peakOf(drL, drR) || 1, mix = song.punch * .55;
    for (let i = 0; i < N; i++) { const x = Math.max(Math.abs(drL[i]), Math.abs(drR[i])) / ref; e += (x - e) * (x > e ? .2 : .002); const over = Math.max(0, toDb(e) + 24), want = -over * .9; g += (want - g) * (want < g ? at : re); const k = db(g + 9) * mix; mL[i] += drL[i] * k; mR[i] += drR[i] * k; }
  }
  if (song.vinyl) vinyl(mL, mR, song.vinyl * rms(mL, mR) * 9, rng(song.seed + 99));
  if (song.glue) glueBus(mL, mR, song.glue);
  const wrap = x => { const n = Math.round(sch.end * SR), y = x.slice(0, n); for (let i = n; i < x.length; i++) y[i - n] += x[i]; return y; };
  if (song.loop) { mL = wrap(mL); mR = wrap(mR); N = mL.length; dur = N / SR; for (const k in stems) stems[k] = stems[k].map(wrap); } // the tail plays over the start
  // loudness, then limiter, twice: limiting changes the loudness a little
  let reduced = 0; const oL = Float32Array.from(mL), oR = Float32Array.from(mR); let gain = db(song.loudness - lufs(mL, mR));
  const top = db(song.loudness > -14 ? -2.1 : -1.1); let ceil = top; // true peak allowed: -1 dB, or -2 dB for louder masters, as streaming services ask
  for (let pass = 0; pass < 4; pass++) { { const c = db(-2.5), cl = x => (Math.abs(x) <= c ? x : Math.sign(x) * (c + (1 - c) * Math.tanh((Math.abs(x) - c) / (1 - c)))); for (let i = 0; i < N; i++) { mL[i] = cl(oL[i] * gain); mR[i] = cl(oR[i] * gain); } } reduced = limit(mL, mR, ceil); { const tp = truePeak(mL, mR), off = song.loudness - lufs(mL, mR); if (tp > top) ceil *= top / tp; else if (Math.abs(off) < .01) break; gain *= db(clamp(off, -6, 3)); } }
  { const tp = truePeak(mL, mR); if (tp > top) for (let i = 0; i < N; i++) { mL[i] *= top / tp; mR[i] *= top / tp; } } // whatever is left over after the last pass
  const tail = song.loop ? 0 : Math.min(N, Math.round(.02 * SR)); for (let i = 0; i < tail; i++) { mL[N - 1 - i] *= i / tail; mR[N - 1 - i] *= i / tail; }
  return { L: mL, R: mR, song, sch, dur, stems, report: listen(mL, mR, song, sch, info, reduced, dur) };
}

/* ---------- ears ---------- */
function bands(L, R) {
  const e = { low: 0, mid: 0, high: 0 }, a = new Svf(), b = new Svf(); a.set(200, .7); b.set(3000, .7);
  for (let i = 0; i < L.length; i++) { const x = (L[i] + R[i]) * .5; a.run(x); e.low += a.lp ** 2; b.run(a.hp); e.mid += b.lp ** 2; e.high += b.hp ** 2; }
  const t = e.low + e.mid + e.high || 1; for (const k in e) e[k] = Math.round(e[k] / t * 1000) / 10; return e;
}
function clashes(sch) { // a semitone held together by two tracks usually sounds like a mistake
  const all = Object.entries(sch.tracks).flatMap(([v, evs]) => evs.filter(e => e.src && e.dur > .3).map(e => ({ ...e, v }))).sort((a, b) => a.t - b.t);
  const hits = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j].t < all[i].t + all[i].dur - .3; j++) {
    const a = all[i], b = all[j]; if (a.v !== b.v && Math.abs(a.midi - b.midi) === 1 && !(a.by && b.by)) hits.push([a, b]);
  }
  if (!hits.length) return null;
  const [a, b] = hits[0]; return `${a.v} ${midiName(a.midi)} and ${b.v} ${midiName(b.midi)} rub a semitone apart at ${b.t.toFixed(1)}s${hits.length > 1 ? `, and ${hits.length - 1} more like it` : ''}. Fine if you meant the tension`;
}
function muddy(sch) { // close intervals deep in the bass turn to mud: nothing tighter than a fifth under C2
  const low = Object.entries(sch.tracks).flatMap(([v, evs]) => evs.filter(e => e.src && e.midi < 36 && e.dur > .25).map(e => ({ ...e, v }))).sort((a, b) => a.t - b.t);
  for (let i = 0; i < low.length; i++) for (let j = i + 1; j < low.length && low[j].t < low[i].t + .05; j++) { const d = Math.abs(low[i].midi - low[j].midi); if (d > 0 && d < 7) return `${low[i].v} ${midiName(low[i].midi)} and ${low[j].v} ${midiName(low[j].midi)} sound together under C2 at ${low[i].t.toFixed(1)}s. That low, anything closer than a fifth is muddy. Move one up an octave`; }
  return null;
}
function listen(L, R, song, sch, info, reduced, dur) {
  let peak = truePeak(L, R), lr = 0, ll = 0, rr = 0; for (let i = 0; i < L.length; i++) { lr += L[i] * R[i]; ll += L[i] ** 2; rr += R[i] ** 2; }
  const notes = [...sch.warnings], loud = lufs(L, R), b = bands(L, R), corr = lr / Math.sqrt(ll * rr || 1), tr = {};
  const top = Math.max(...Object.values(info).map(x => x.level), 1e-9), topPeak = Math.max(...Object.values(info).map(x => x.peak), 1e-9);
  for (const [k, x] of Object.entries(info)) {
    const rel = toDb(x.level / top); tr[k] = { notes: x.notes, level_db: +rel.toFixed(1), ...(x.drum ? {} : { range: `${midiName(x.low)}-${midiName(x.high)}` }) };
    if (x.melody && rel < -14 && !x.drum) notes.push(`${k} carries a written melody but sits ${Math.round(-rel)} dB under the loudest track. Raise its gain or lower the accompaniment`);
    if (x.far) notes.push(`${k} plays ${midiName(x.low)} to ${midiName(x.high)}, but the real instrument was recorded from ${x.far}. Notes far outside that sound fake. Move them, or pick another instrument`);
    if (x.out) notes.push(`${k}: ${x.out} of ${x.notes} notes are outside ${NAMES[song.root]} ${song.scale} and the chord. Fine if you meant it`);
    const under = x.drum ? toDb(x.peak / topPeak) : rel; // drums and effects are short, so compare their peaks
    if (under < -30) notes.push(`${k} is ${Math.round(-under)} dB under the loudest track, probably inaudible. Raise its gain`);
  }
  const pitched = Object.keys(info).filter(k => !info[k].drum);
  if (pitched.length && b.low > 78) notes.push(`${b.low}% of the energy is under 200 Hz. Boomy on headphones, silent on phones. Lower bass, sub or kick`);
  if (pitched.length && b.low < 6 && dur > 8) notes.push('almost nothing under 200 Hz. Add bass or sub if it should feel full');
  if (b.high > 35) notes.push(`${b.high}% of the energy is over 3 kHz. May sound harsh. Lower hats or cutoff`);
  if (pitched.length && b.high < 1 && dur > 8) notes.push(`only ${b.high}% of the energy is over 3 kHz, so it sounds dull. Raise hats or cutoff, unless you want it dark`);
  if (reduced > 7) notes.push(`the limiter is cutting ${reduced.toFixed(1)} dB on peaks. Lower drums, or use loudness -16`);
  if (corr < 0) notes.push('left and right cancel out: parts vanish on a phone speaker');
  if (Math.abs(loud - song.loudness) > 1.5) notes.push(`loudness landed at ${loud.toFixed(1)}, target was ${song.loudness}`);
  const clash = clashes(sch); if (clash) notes.push(clash);
  const mud = muddy(sch); if (mud) notes.push(mud);
  if (sch.marks.length > 3 && new Set(sch.marks.map(m => m.name)).size === 1) notes.push('the same section plays the whole time. Add a second one so it goes somewhere');
  return { title: song.title, seconds: +dur.toFixed(2), bpm: song.bpm, key: `${NAMES[song.root]} ${song.scale}`, loudness_lufs: +loud.toFixed(1), peak_db: +toDb(peak).toFixed(1), balance_percent: b, sections: sch.marks.map(m => `${m.name}@${+Math.max(0, m.t).toFixed(2)}s`), tracks: tr, check: notes };
}
export function formatReport(r) {
  const w = Math.max(...Object.keys(r.tracks).map(k => k.length), 4);
  return [`${r.title}: ${r.seconds}s, ${r.bpm} bpm, ${r.key}`, `loudness ${r.loudness_lufs} LUFS, peak ${r.peak_db} dB, low/mid/high ${r.balance_percent.low}/${r.balance_percent.mid}/${r.balance_percent.high}%`,
    r.sections.length ? `sections ${r.sections.join(' ')}` : '', 'tracks, level against the loudest one:', ...Object.entries(r.tracks).map(([k, t]) => `  ${k.padEnd(w)} ${String(t.notes).padStart(4)} notes ${String(t.level_db).padStart(6)} dB ${t.range || ''}`.trimEnd()),
    ...(r.check.length ? ['check:', ...r.check.map(x => `  - ${x}`)] : ['check: nothing stands out'])].filter(Boolean).join('\n');
}

/* ---------- files ---------- */
export function wav(L, R) {
  const n = L.length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))), r = rng(7);
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true);
  const q = x => clamp(Math.round(x * 32767 + r() - r()), -32768, 32767); // dithered
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, q(L[i]), true); v.setInt16(46 + i * 4, q(R[i]), true); }
  return new Uint8Array(b);
}
export function midi(song, sch) {
  const PPQ = 480, bt = 60 / song.bpm, vlq = n => { const o = [n & 127]; while (n >>= 7) o.unshift((n & 127) | 128); return o; }, str = s => [...new TextEncoder().encode(s)];
  const chunk = (id, d) => [...str(id), d.length >>> 24, (d.length >> 16) & 255, (d.length >> 8) & 255, d.length & 255, ...d], us = Math.round(6e7 / song.bpm);
  const GM = { kick: 36, snare: 38, clap: 39, hat: 42, ohat: 46, shaker: 70, rim: 37, tom: 45, crash: 49 }, PR = { bass: 38, sub: 39, pad: 89, strings: 48, epiano: 4, piano: 0, organ: 16, pluck: 46, guitar: 24, lead: 81, square: 80, bell: 14 };
  const trk = [chunk('MTrk', [0, 255, 81, 3, us >> 16, (us >> 8) & 255, us & 255, 0, 255, 47, 0])]; let ch = 0;
  for (const [name, evs] of Object.entries(sch.tracks)) {
    const k = song.voices[name].kind, dr = k in GM, c = dr ? 9 : (ch === 9 ? ++ch : ch); if (!dr) ch = (ch + 1) % 16;
    const nm = str(name), d = [0, 255, 3, ...vlq(nm.length), ...nm, ...(dr ? [] : [0, 0xc0 | c, PR[k]])], q = [];
    for (const e of evs) { const m = dr ? GM[k] : e.midi, t = Math.round(e.t / bt * PPQ); q.push([t, 1, m, Math.round(e.vel * 110)], [Math.max(t + 1, Math.round((e.t + e.dur) / bt * PPQ)), 0, m, 0]); }
    q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let last = 0; for (const [t, on, m, v] of q) { d.push(...vlq(t - last), (on ? 0x90 : 0x80) | c, m, v); last = t; }
    d.push(0, 255, 47, 0); trk.push(chunk('MTrk', d));
  }
  return Uint8Array.from([...str('MThd'), 0, 0, 0, 6, 0, 1, 0, trk.length, PPQ >> 8, PPQ & 255, ...trk.flat()]);
}

/* ---------- picture and video ---------- */
const PALETTE = [[255, 107, 74], [255, 196, 61], [74, 201, 163], [89, 157, 255], [196, 120, 255], [255, 130, 178], [150, 214, 90], [120, 216, 232]];
export function painter(out, W, H) {
  const { sch, song, L, R } = out, names = Object.keys(sch.tracks), pit = names.filter(n => !DRUMS.has(song.voices[n].kind)), dr = names.filter(n => DRUMS.has(song.voices[n].kind));
  const all = pit.flatMap(n => sch.tracks[n].map(e => e.midi)), lo = all.reduce((a, b) => Math.min(a, b), 60) - 2, hi = all.reduce((a, b) => Math.max(a, b), 61) + 2;
  const win = 6, x0 = W * .3, pps = W / win, rowH = Math.max(5, Math.round(H * .028)), drumTop = H - Math.round(H * .06) - dr.length * rowH, top = Math.round(H * .08), nh = Math.max(3, (drumTop - top - H * .03) / (hi - lo));
  const evs = names.flatMap(n => sch.tracks[n].map(e => ({ ...e, n, c: PALETTE[names.indexOf(n) % PALETTE.length], y: dr.includes(n) ? drumTop + dr.indexOf(n) * rowH : top + (hi - e.midi) * nh, h: dr.includes(n) ? rowH - 2 : nh - 1, d: dr.includes(n) ? .07 : e.dur }))).sort((a, b) => a.t - b.t);
  return t => {
    const px = new Uint8Array(W * H * 3);
    for (let i = 0; i < px.length; i += 3) { px[i] = 17; px[i + 1] = 17; px[i + 2] = 24; }
    const rect = (x, y, w, h, c, a) => { const x1 = Math.max(0, Math.round(x)), x2 = Math.min(W, Math.round(x + w)), y1 = Math.max(0, Math.round(y)), y2 = Math.min(H, Math.round(y + h)); for (let j = y1; j < y2; j++) for (let i = x1; i < x2; i++) { const o = (j * W + i) * 3; for (let k = 0; k < 3; k++) px[o + k] += (c[k] - px[o + k]) * a; } };
    const bar = 60 / song.bpm * song.beats; for (let b = Math.floor((t - 2) / bar); b * bar < t + win; b++) rect(x0 + (b * bar - t) * pps, 0, 1, H, [255, 255, 255], .07);
    for (const e of evs) {
      const x = x0 + (e.t - t) * pps, w = Math.max(3, e.d * pps - 2); if (x > W || x + w < 0) continue;
      const on = t >= e.t && t < e.t + Math.max(e.d, .12), age = t - e.t, glow = on ? Math.exp(-age * 3) : 0;
      if (glow > .05) rect(x - 5, e.y - 5, w + 10, e.h + 10, e.c, glow * .35);
      rect(x, e.y, w, e.h, on ? e.c.map(v => v + (255 - v) * .45 * glow) : e.c, on ? 1 : t > e.t ? .28 : .42 + .3 * e.vel);
    }
    rect(x0, 0, 2, H, [255, 255, 255], .5);
    const step = 3, i0 = Math.floor(t * SR), y = H - H * .025; for (let x = 0; x < W; x += step) { let m = 0; const a = i0 + Math.floor(x * 1.2); for (let k = 0; k < 4 * step; k++) m = Math.max(m, Math.abs((L[a + k] || 0) + (R[a + k] || 0)) / 2); const h = Math.max(1, m * H * .045); rect(x, y - h / 2, step - 1, h, [255, 255, 255], .55); }
    return px;
  };
}

/* ---------- scoring a silent video ---------- */
// Each mood: a bpm range, a key, two chord loops, two four-bar tunes and the parts that play them
export const MOODS = {
  upbeat: { bpm: [108, 128], key: 'G major', a: 'Gmaj7 Em7 Cadd9 D6', b: 'Cadd9 D6 Em7 G',
    voices: 'voice hook = pluck gain=-3 reverb=.3\nvoice comp = guitar gain=-10 pan=-.3', intro: ['shaker x.o.x.o.x.o.x.o.', 'keys stab x.....x...x.....'],
    full: ['kick x...x...x...x...', 'clap ....x.......x...', 'hat ..x...x...x...x.', 'bass root x..x..x...x.x...', 'keys stab x.....x...x.....', 'comp stab ..x...x...x...x.'],
    live: { voices: 'voice hook = vibes gain=-7\nvoice comp = upright gain=-9 pan=-.25\nvoice kitkick gain=-6\nvoice ebass gain=-3', intro: ['shaker x.o.x.o.x.o.x.o.', 'comp stab x.....x...x.....'], full: ['kitkick x...x...x...x...', 'liveclap ....x.......x...', 'kithat ..x...x...x...x.', 'ebass root x..x..x...x.x...', 'comp stab x.....x...x.....', 'pizz stab ..x...x...x...x.'] },
    tune: ['hook', ['B4:.5 D5:.5 E5:1 -:2', '-:2 G5:.5 E5:.5 D5:1', 'E5:1.5 D5:.5 C5:1 -:1', 'A4:.5 B4:.5 D5:2 -:1'], ['E5:.5 G5:.5 A5:1 G5:.5 E5:.5 -:1', 'F#5:1.5 E5:.5 D5:2', 'B5:1 G5:1 E5:1 -:1', 'D5:.5 E5:.5 G5:2 -:1']] },
  calm: { bpm: [70, 88], key: 'D major', a: 'Dmaj9 Bm7 Gmaj7 A7sus4', b: 'Gmaj7 A6 F#m7 Bm7',
    voices: 'voice soft = piano reverb=.45 gain=-12', intro: ['pad hold'],
    full: ['kick x.......o.......', 'rim ....o.......o...', 'shaker o.o.o.o.o.o.o.o.', 'bass root x.....x...x.....', 'pad hold', 'guitar arp updown 8'],
    live: { voices: 'voice soft = grand reverb=.3 gain=-9', intro: ['cellos hold'], full: ['shaker o.o.o.o.o.o.o.o.', 'upbass root x.....x...x.....', 'cellos hold', 'harp arp updown 8'] },
    tune: ['soft', ['F#5:2 -:2', '-:1 D5:1 F#5:1 -:1', 'B4:2 D5:1 -:1', 'E5:3 -:1'], ['D5:1 F#5:1 A5:2', 'E5:1.5 C#5:.5 E5:2', 'C#5:2 A4:1 -:1', 'D5:3 -:1']] },
  dark: { bpm: [84, 104], key: 'C minor', a: 'Cm7 Abmaj7 Fm9 Gm7', b: 'Abmaj7 Bb Cm7 Cm7',
    voices: 'voice pulse = bass cutoff=1500 gain=-12\nvoice glass = bell gain=-16 delay=.4', intro: ['pad hold', 'pulse root x.x.x.x.x.x.x.x.'],
    full: ['kick x.....x.x.......', 'snare ....x.......x...', 'hat x.x.x.x.x.x.x.x.', 'pulse root x.x.x.x.x.x.x.x.', 'pad hold', 'strings hold'],
    live: { voices: 'voice pulse = bass cutoff=1500 gain=-12\nvoice glass = harp gain=-9 delay=.3', intro: ['cellos hold', 'pulse root x.x.x.x.x.x.x.x.'], full: ['kitkick x.....x.x.......', 'kitsnare ....x.......x...', 'kithat x.o.x.o.x.o.x.o.', 'pulse root x.x.x.x.x.x.x.x.', 'cellos hold', 'violins hold'] },
    tune: ['glass', ['G5:2 -:2', 'F5:1 Eb5:1 C5:2', 'Eb5:1 C5:1 -:2', 'D5:1 Bb4:1 G4:2'], ['C6:2 Bb5:1 G5:1', 'F5:3 -:1', 'Eb5:1 G5:1 C6:2', '-:4']] },
  playful: { bpm: [116, 138], key: 'C major', a: 'C Am F G', b: 'F G Em Am',
    voices: 'voice toy = square gain=-15 reverb=.2\nvoice tick2 = pluck gain=-9 pan=.3', intro: ['tick2 arp up 8', 'shaker o...o...o...o...'],
    full: ['kick x...x...x...x...', 'snare ....x.......x..o', 'hat x.x.x.x.x.x.x.x.', 'bass root x...x.x.x...x.x.', 'tick2 arp up 8', 'keys stab ..x...x...x...x.'],
    live: { voices: 'voice toy = flute gain=-9\nvoice tick2 = pizz pan=.3\nvoice kitkick gain=-6\nvoice ebass gain=-3', intro: ['tick2 arp up 8', 'shaker o...o...o...o...'], full: ['kitkick x...x...x...x...', 'liveclap ....x.......x...', 'tambourine x.x.x.x.x.x.x.x.', 'ebass root x...x.x.x...x.x.', 'tick2 arp up 8', 'marimba stab ..x...x...x...x.'] },
    tune: ['toy', ['E5:.5 -:.5 G5:.5 -:.5 C5:1 -:1', '-:2 E5:.5 D5:.5 C5:1', 'A4:.5 -:.5 C5:.5 -:.5 F5:1 -:1', 'D5:1 B4:1 -:2'], ['A5:.5 F5:.5 C5:1 -:2', 'B5:.5 G5:.5 D5:1 -:2', 'G5:1 E5:1 B4:1 -:1', 'C5:.5 E5:.5 A5:2 -:1']] },
  epic: { bpm: [80, 100], key: 'D minor', a: 'Dm Bb F C', b: 'Bb C Dm F',
    voices: 'voice brass = lead cutoff=2400 attack=.05 gain=-13 delay=.05 reverb=.4\nvoice low = strings center=48 gain=-17', intro: ['low hold', 'strings arp updown 16'],
    full: ['kick X.....x.X.......', 'tom ....x..x....x.xx', 'crash x...............................................................', 'bass root x...x...x...x...', 'low hold', 'strings arp updown 16'],
    live: { voices: 'voice brass = horns gain=-8\nvoice low = cellos', intro: ['low hold', 'violins arp updown 16'], full: ['livekick X.....x.X.......', 'livetom ....x..x....x.xx', 'livecrash x...............................................................', 'trombone root x...x...x...x...', 'low hold', 'violins arp updown 16'] },
    tune: ['brass', ['p D4:3 -:1', '-:4', 'F4:3 -:1', '-:4'], ['f D4:1.5 F4:.5 D4:2', 'E4:1.5 G4:.5 E4:2', 'F4:1 A4:1 D5:2', 'C5:3 -:1']] },
};
export function compose({ seconds, cuts = [], mood = 'upbeat', title = 'Soundtrack', synth = false, events = [] }) { // synth: no recorded instruments, so nothing to fetch
  for (const e of events) if (e.name !== 'logo' && !Object.hasOwn(SFX, e.name)) throw new Error(`unknown event "${e.name}". Use logo, or a sound effect: ${Object.keys(SFX).join(' ')}`);
  const m0 = Object.hasOwn(MOODS, mood) ? MOODS[mood] : null, m = m0 && !synth ? { ...m0, ...m0.live } : m0; if (!m) throw new Error(`unknown mood "${mood}". Use one of: ${Object.keys(MOODS).join(' ')}`);
  if (!(seconds >= 2 && seconds <= 600)) throw new Error('the video must last from 2 seconds to 10 minutes');
  const hits = cuts.map(c => (typeof c === 'number' ? { t: c, w: 1 } : c)).filter(c => c.t > .25 && c.t < seconds - .25).sort((a, b) => a.t - b.t);
  // the main cut is where the music opens up: a strong one in the middle of the video
  const mid = hits.filter(c => c.t > seconds * .2 && c.t < seconds * .7), main = mid.length ? mid.reduce((a, b) => (b.w * (1 - Math.abs(b.t / seconds - .42)) > a.w * (1 - Math.abs(a.t / seconds - .42)) ? b : a)) : null;
  let best = null; // a bar always starts on the main cut. Pick the bpm that also puts beats near the other cuts
  for (let bpm = m.bpm[0]; bpm <= m.bpm[1] + 1e-9; bpm = Math.round((bpm + .1) * 10) / 10) {
    const beat = 60 / bpm, from = main ? main.t : 0, off = (t, g) => Math.abs((t - from) / g - Math.round((t - from) / g)) * g;
    const cost = hits.reduce((x, c) => x + off(c.t, beat / 2) * c.w, 0) + (main ? off(0, beat) * 2 + off(0, beat * 4) * .3 : off(seconds, beat * 4) * 3);
    if (!best || cost < best.cost - 1e-9) best = { bpm, cost };
  }
  const bpm = best.bpm, bar = 240 / bpm, n1 = main ? Math.max(1, Math.ceil(main.t / bar - .01)) : seconds / bar > 5 ? 2 : 0, skip = main ? Math.max(0, n1 * bar - main.t) : 0;
  const bars = Math.max(n1 + 1, Math.ceil((seconds + skip) / bar - .02));
  const end = bars - n1 >= 4 ? 1 : 0, parts = []; let left = bars - n1 - end, k = 0;
  const line = (tune, n) => { const x = Array.from({ length: n }, (_, i) => tune[i % 4]); return `  ${m.tune[0]} ${x.join(' | ')}`; };
  const section = (name, n, chords, lines, tune, opt = '') => { parts.push(`section ${name} ${n}${opt}\n  chords ${chords}\n${lines.map(l => `  ${l}`).join('\n')}${tune && !tune.every(x => x === '-:4') ? `\n${line(tune, n)}` : ''}`); };
  // even parts thin out by one layer, and from the third part the tune climbs an octave
  const up = (tune, o) => (o ? tune.map(b => b.replace(/([A-G][#b]?)(\d)/g, (_, n, d) => n + (d < 6 ? +d + o : d))) : tune);
  const fill = n => (mood === 'calm' || mood === 'epic' || n < 2 ? [] : [`${synth ? 'tom' : 'kittom'} ${'................ '.repeat(n - 1)}..........x.x.xX`]); // a fill into the next section
  if (n1 >= 6) { section('intro', n1 - 4, m.a, m.intro, m.tune[1]); section('build', 4, m.a, [...new Set([...m.intro, m.full[2], m.full[3]])], m.tune[1]); }
  else if (n1) section('intro', n1, m.a, m.intro, n1 > 2 ? m.tune[1] : null);
  while (left > 0) { const n = left > 11 ? 8 : left; section(`part${++k}`, n, k % 2 ? m.b : m.a, [...(k % 2 ? m.full : m.full.filter((_, i) => i !== m.full.length - 1)), ...fill(n)], up(k % 2 ? m.tune[2] : m.tune[1], k > 2 && mood !== 'epic' ? 1 : 0), ' gain=1'); left -= n; }
  if (end) section('finish', 1, m.a.split(' ')[0], [/kick$/.test(m.full[0].split(' ')[0]) ? `${m.full[0].split(' ')[0]} X...............` : m.full[0], 'crash x...............', 'bass root x...............', 'pad hold'].map(l => (synth ? l : l.replace('crash x', 'livecrash x').replace('pad hold', 'cellos hold').replace('bass root', 'upbass root'))));
  const cue = []; let side = -1, last = -9;
  for (const c of hits) {
    if (c === main) { cue.push(`cue ${c.t} riser gain=-6 len=${+clamp(c.t / 2 * .9, .3, 1).toFixed(2)}`, `cue ${c.t} impact gain=-2`); last = c.t; continue; }
    if (c.t - last < .3) continue; // cuts this close would only blur
    last = c.t; cue.push(c === hits[hits.length - 1] && hits.length > 2 ? `cue ${c.t} impact gain=-6 pitch=5\ncue ${c.t} shimmer gain=-5` : `cue ${c.t} ${c.w > .5 ? 'whoosh' : 'swipe'} gain=-4 pan=${side * .4}`); side = -side;
  }
  return `// Written by "tunesmith score". Change anything, then render it again.\ntitle ${title}\nbpm ${bpm}\nkey ${m.key}\nlength ${+seconds.toFixed(3)}\n${skip > .0005 ? `skip ${+skip.toFixed(4)}\n` : ''}${m.voices}\n\n${parts.join('\n\n')}\n${cue.length ? `\n// one sound on each cut\n${cue.join('\n')}\n` : ''}${events.length ? `\n// named moments\n${events.map(e => (e.name === 'logo' ? `cue ${e.t} impact gain=-4 pitch=5\ncue ${e.t} shimmer gain=-5` : `cue ${e.t} ${e.name} gain=-4`)).join('\n')}\n` : ''}`;
}
const tool = async (cmd, args, raw) => {
  const { spawn } = await import('node:child_process');
  return new Promise((ok, no) => { const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }), o = [], e = []; p.stdout.on('data', d => o.push(d)); p.stderr.on('data', d => e.push(d)); p.on('error', () => no(new Error(`${cmd} is missing. Install ffmpeg first`))); p.on('close', c => (c ? no(new Error(`${cmd} could not read this video: ${Buffer.concat(e).toString().trim().split('\n').pop().slice(0, 200)}`)) : ok(raw ? Buffer.concat(o) : Buffer.concat(o).toString()))); });
};
export async function watch(file) { // length, sound and cuts of a video
  const path = await import('node:path'), url = `file:${path.resolve(file)}`;
  const info = JSON.parse(await tool('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', url]));
  if (!info.streams?.some(s => s.codec_type === 'video')) throw new Error('this file has no picture');
  const seconds = +info.format.duration, log = await tool('ffmpeg', ['-v', 'error', '-i', url, '-an', '-sn', '-vf', "scale=320:-2,select='gt(scene,0.12)',metadata=print:file=-", '-f', 'null', '-']);
  let cuts = [...log.matchAll(/pts_time:([\d.]+)[\s\S]*?scene_score=([\d.]+)/g)].map(x => ({ t: +(+x[1]).toFixed(3), w: +x[2] }));
  cuts = cuts.filter((c, i) => !cuts.some((d, j) => j !== i && Math.abs(d.t - c.t) < .4 && (d.w > c.w || (d.w === c.w && j < i)))); // one per moment, the strongest
  const top = Math.max(...cuts.map(c => c.w), .01); cuts = cuts.map(c => ({ t: c.t, w: +(c.w / top).toFixed(2) }));
  while (cuts.length > Math.max(4, seconds / 1.2)) cuts.splice(cuts.indexOf(cuts.reduce((a, b) => (b.w < a.w ? b : a))), 1);
  let voice = null; // how loud its own sound is. Many silent videos carry an empty track
  if (info.streams.some(s => s.codec_type === 'audio')) {
    const b = await tool('ffmpeg', ['-v', 'error', '-i', url, '-map', '0:a:0', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], true), x = new Float32Array(b.length >> 2);
    for (let i = 0; i < x.length; i++) x[i] = b.readFloatLE(i * 4);
    const l = x.length ? lufs(x, x) : -Infinity; if (l > -38) voice = l; // quieter than that is room noise, not something to stay under
  }
  return { seconds, cuts, sound: voice !== null, voice };
}
export async function score(file, { out, mood = 'upbeat', cuts, tune, force, synth, seconds, events = [], stems } = {}) {
  const fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os');
  if (!file) return scoreAudio({ out, mood, cuts, tune, force, synth, seconds, events, stems });
  if (!fs.existsSync(file)) throw new Error(`there is no file at ${file}`);
  const p = path.parse(file);
  if (/^[a-z][\w+.-]+:\/\//i.test(out || '')) throw new Error('the output must be a file on this machine, not an address');
  const target = path.resolve(out || path.join(p.dir, `${p.name}-scored.mp4`)), notes = target.replace(/\.[^./\\]*$/, '') + '.tune';
  if (target === path.resolve(file)) throw new Error('the output would replace your video. Give another name with -o');
  if (!/\.(mp4|mov|mkv)$/i.test(target)) throw new Error('the output must end in .mp4, .mov or .mkv');
  const v = await watch(file), list = cuts?.length ? cuts : v.cuts; checkCuts(cuts, v.seconds);
  const make = synth => compose({ seconds: v.seconds, cuts: list, mood, synth, events, title: p.name.replace(/[^\w -]/g, ' ').trim() || 'Soundtrack' });
  let text = tune ? fs.readFileSync(tune, 'utf8') : make(synth), note = '';
  if (!tune && !synth) try { await prepare(text, m => console.error(m)); } catch (e) { text = make(true); note = `${e.message}. Used synthesized sounds instead`; }
  if (!force) for (const f of tune ? [target] : [target, notes]) if (fs.existsSync(f)) throw new Error(`${f} already exists. Add --force to replace it`);
  const song = parse(text); song.length ??= v.seconds; await prepare(song); const r = render(song, { stems: !!stems }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tunesmith-'));
  try {
    const a = path.join(dir, 'a.wav'); fs.writeFileSync(a, wav(r.L, r.R)); // music sits under any sound the video already has
    await tool('ffmpeg', ['-v', 'error', '-y', '-i', `file:${path.resolve(file)}`, '-i', a, ...(v.sound ? ['-filter_complex', `[1:a]volume=${clamp(v.voice + 1, -12, 0).toFixed(1)}dB[m];[0:a:0][m]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.89:level=0[o]`, '-map', '0:v:0', '-map', '[o]'] : ['-map', '0:v:0', '-map', '1:a']), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '224k', '-t', String(v.seconds), '-movflags', '+faststart', `file:${target}`]);
    const peak = await tool('ffmpeg', ['-v', 'error', '-i', `file:${target}`, '-map', '0:a:0', '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], true), q = new Float32Array(peak.length >> 2); for (let i = 0; i < q.length; i++) q[i] = peak.readFloatLE(i * 4);
    const tp = toDb(truePeak(q, new Float32Array(0))); // AAC raises peaks: check the finished file and encode once more if it went over
    if (tp > -1) { const fix = `${target}.fix${path.extname(target)}`; await tool('ffmpeg', ['-v', 'error', '-y', '-i', `file:${target}`, '-c:v', 'copy', '-af', `volume=${(-1.4 - tp).toFixed(2)}dB`, '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', `file:${fix}`]); fs.renameSync(fix, target); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  if (!tune) fs.writeFileSync(notes, text); writeStems(fs, path, stems, r);
  return { target, notes: tune || notes, given: !!tune, text, report: r.report, cuts: list.map(c => c.t ?? c), seconds: v.seconds, sound: v.sound, voice: v.voice, note };
}
const checkCuts = (cuts, seconds) => { for (const c of cuts || []) if (!(c > 0 && c < seconds)) throw new Error(`the cut at ${c}s is outside the video, which lasts ${+seconds.toFixed(2)}s`); };
const writeStems = (fs, path, dir, r) => { if (!dir) return; fs.mkdirSync(dir, { recursive: true }); for (const [k, [l, q]] of Object.entries(r.stems)) fs.writeFileSync(path.join(dir, `${k}.wav`), wav(l, q)); }; // one file per track, to mix under a voice yourself
async function scoreAudio({ out, mood, cuts, tune, force, synth, seconds, events, stems }) { // the soundtrack alone, from scene times: nothing to render first
  const fs = await import('node:fs'), path = await import('node:path'); cuts ||= [];
  if (!(seconds > 0)) throw new Error('give a video, or its length: tunesmith score --seconds 20 --cuts 4,8,14 -o music.wav');
  if (!out || /\.(mp4|mov|mkv)$/i.test(out)) throw new Error('without a video, -o must be an audio file such as music.wav');
  checkCuts(cuts, seconds);
  const notes = path.resolve(out).replace(/\.[^./\\]*$/, '') + '.tune'; if (!force) for (const f of tune ? [out] : [out, notes]) if (fs.existsSync(f)) throw new Error(`${f} already exists. Add --force to replace it`);
  const make = s => compose({ seconds, cuts, mood, synth: s, events, title: path.parse(out).name }); let text = tune ? fs.readFileSync(tune, 'utf8') : make(synth), note = '';
  if (!tune && !synth) try { await prepare(text, m => console.error(m)); } catch (e) { text = make(true); note = `${e.message}. Used synthesized sounds instead`; }
  const song = parse(text); song.length ??= seconds; await prepare(song); const r = render(song, { stems: !!stems }); await save(r, out); if (!tune) fs.writeFileSync(notes, text); writeStems(fs, path, stems, r);
  return { target: path.resolve(out), notes: tune || notes, given: !!tune, text, report: r.report, cuts, seconds, sound: false, note };
}
const scored = r => `${r.note ? `${r.note}\n` : ''}${r.cuts.length ? `cuts at ${r.cuts.map(t => `${t}s`).join(' ')}` : 'no cuts found. Fades are not detected: give the times with --cuts 4,8,14'}${r.sound ? '\nthis video had sound already, so the music is mixed under it' : ''}\n${formatReport(r.report)}\nwrote ${r.target}\n${r.given ? 'used' : 'wrote'} ${r.notes}${r.given ? '' : '  (edit it, then score again with --tune)'}`;

export const SPEC = `tunesmith ${VERSION}: write a text file, get finished audio.

  tunesmith 1            // optional: the language version this song was written for
  title Night Drive
  bpm 96
  key A minor            // major minor dorian phrygian lydian mixolydian
  swing jazz             // or shuffle, hiphop, or a number: swing .2 (sixteenths), swing .33 8 (eighths)
  voice hook = pluck reverb=.4 gain=-10     // your own track from a built-in sound

  section verse 4        // name, bars. Options: gain=-3 fade=in fade=out ritard lowpass=800
    chords Am7 Fmaj7 C G // one per bar, repeats. "Am,F" is two in one bar
    kick  x...x...x...x...      // 16 steps = 1 bar. x hit, X loud, o soft, . rest
    hat   ..x...x...x...x.      // patterns repeat to fill the section
    bass  root x..x..x...x.x...
    keys  hold
    hook  A4:1 C5:.5 E5:1.5 -:1 | D5:2 C5:2 | -:4 | -:4

  play verse chorus versex2     // order of sections, put it after them

DRUMS   ${[...DRUMS].filter(k => !VOICES[k].file).join(' ')}
BASS    bass808 (long sine, slides), reese (two detuned saws over a clean sub: drum and bass, techno), bass, sub
SOUNDS  ${Object.keys(VOICES).filter(v => !DRUMS.has(v) && !VOICES[v].file).join(' ')}
RECORDED real players, public domain. Each is fetched once (1 to 13 MB), then kept on this machine:
        ${Object.keys(REC).join(' ')}
        drum kit: ${Object.keys(LIVE).filter(k => LIVE[k][4]).join(' ')}
        other drums: ${Object.keys(LIVE).filter(k => !LIVE[k][4]).join(' ')}
        Stay in the range of the real instrument. Use these when it should sound played, not programmed
PARTS   hold = sustain the chords. stab x..x = short chords. arp up|down|updown|random 4|8|12|16
        root x... = chord bass note. walk = walking bass
NOTES   pp p mp mf f ff before a note set how hard the following notes are played
        A4:1.5 = note:beats. -:1 rest. [A3 C4 E4]:2 together. A4! loud, A4? soft, A4. short (staccato). | checks the bar
        ~C2:1 slides in from the note before (bass808, bass, lead, recorded). In a drum line a digit
        is a roll: hat x.x.x3x6 plays 3 then 6 hits inside one step
CHORDS  ${Object.keys(CHORDS).filter(Boolean).join(' ')}, and slash chords such as C/E
VOICE   gain= dB, pan= -1..1, reverb= delay= duck= 0..1, cutoff= Hz, attack= release= seconds,
        drive= 0..1 grit, tune= semitones, wobble= filter sweeps per beat (.5 1 2 3 4) with depth= 0..1
GLOBAL  beats 3 (waltz), loudness -14 (LUFS), length 15 (cut to seconds), seed 1
        skip .5 (start half a second into the song, to put a bar on a cut)
        human .5 (0 machine to 1 loose), space room|plate|hall|church, glue .5 (mix compressor),
        punch .5 (drums squashed in parallel, for electronic music),
        vinyl .3 (record noise). A section takes lowpass=300>12000, a filter that opens
        loop on (exact bars, the reverb tail wraps to the start, for games)
CUES    cue 2.4 whoosh gain=-3 pitch=5 len=1.5 pan=-.5     // sound effect at 2.4 seconds
        ${Object.keys(SFX).join(' ')}. riser ends on its cue, whoosh and swipe peak on it

COMMANDS
  tunesmith song.tune -o song.wav     also .mp3 .m4a .ogg .flac .mp4 (need ffmpeg), .mid
  tunesmith song.tune                 report only. Add --json for data
  tunesmith song.tune --stems dir     one file per track
  tunesmith score video.mp4           music for a silent video, with sounds on its cuts. Needs ffmpeg
        --mood ${Object.keys(MOODS).join('|')}  --cuts 4,8,14  --tune edited.tune  -o out.mp4
  tunesmith score --seconds 20 --cuts 4,8,14 -o music.wav   the soundtrack alone, before any video
        is rendered. Frames work too: --fps 30 --seconds 600f --cuts 120f,240f
        --events 9.2:click,17:logo  a sound on a named moment.  --stems dir  one file per track
        --scenes scenes.json  a list such as [{"at":4},{"at":17,"name":"logo"}]
  tunesmith sfx whoosh -o whoosh.wav  one sound effect. pitch=3 len=2 also work
  tunesmith spec                      this page
  tunesmith mcp                       run as an MCP server

CRAFT   What makes music sound programmed is flat loudness and exposed fake instruments, more than timing.
        Write dynamics: start a melody p, reach f where it peaks. Use ! and ? for accents and ghost notes.
        Prefer recorded instruments for anything exposed: a melody, a piano, strings.
        Keep the motif, but add or remove one thing every 4 or 8 bars. Put a drum fill or a rest
        before a new section. At most 4 different rhythms at once: parts that share a rhythm count as one.
        Give the melody rests. Put the hook where the bass is simple. Nothing closer than a fifth under C2.
        End a piece that should feel played with a last section marked ritard.
        Read "check" in the report, fix it, render again.`;

/* ---------- fetching recorded instruments ---------- */
export const FILES = { cellos: ['09e2446da7e005fa89a2d4618e61419d1d1dd799b492bc3df6eb37de7ff346c3', 9631142], clarinet: ['96141361eeabd4ffce751604303e2900f2b445129ad6312830c92f5bd688da5c', 5734391], drumkit2: ['627d94eb70d0d6a44bae716d9b6a6b39e27416db0edf6eaf6be0347a68bbedb6', 12615350], ebass: ['4a59d650ccae7f153c71795848fe47f467e622754ced8888a1ffd8dbacafe8ef', 3998844], eguitar: ['3166e6f7df78d609973715bca5ac62469bccebb4890187b654bb5c8d8f8555e0', 7161837], flute: ['59054bfc73d680a6f77c31cd2820274e0c382c68847c6fd01e51d6e7de0f3482', 3870103], fmpiano: ['ad91eb6390053398f3308f5278097783f854e779445f888507a690c60e511e11', 6338544], grand: ['b37f476117da5c8237a8b0dd4eeb0e85ee747f3b509867888f04425cf0a50d2e', 12864807], harp: ['5363a61ebed57638705312ad71719a1fbdb7b63ae3a2003c1c2b1a1511f80746', 8278052], horns: ['493d8818c7d545f94f95038966c580cdb16c4d6e2ee856050fe58c4912d72e7c', 5596601], livedrums: ['455d1c83e41e8122cb8e4783da88fd2eb55b4d21dc2ada1d1b6acae8344a2384', 3549076], marimba: ['022a46427a80015028b7c4e8387a6c04bbab32f4c390fa02206e239d15572abf', 1350727], oboe: ['83adcc017e7863852881f1480d6da1752a1aefdb6863a693406ca3ef96241f57', 4648637], pizz: ['6e6b069ba194870aaeca5f2bcada71230d68a82a6edab85331ee0966ce701b44', 1910705], sax: ['2b066f698db4a91c3b6697ae1832881f02aeedb0d1d1ab930a2a189a53beafd4', 3628916], trombone: ['c0bfc71072ee8d5885d927b9fbc9f41612760b1ffa0dab14c9fb471c0ff8fe13', 3823383], trumpet: ['efa03b483eb6410b33c3a63fd6d69fd0b85bb28156b373aaf9ecb95245e69acc', 6056784], upbass: ['f5c9715b8b23ba978be3943dffab1417eb0379ee9218d13f41c41a490610d528', 2089948], upright: ['5ea017bd46c48e8dff2310bd02219b1763a1995a45e20e52fbba03726150ef0a', 4868233], vibes: ['c186812e2b22795d5a6f03965396362e8b38c02865c4aebdd51b5b800562cf9c', 5647623], violin: ['4157f164e12411b216f16ffd34214213b24b3f8f5e4a362f42e1ac5c65aec12f', 7610858], violins: ['a1ff69ff409eab3ecaf83ed17c5fd23ecea20b756daff7c89380be928a58843f', 8301477] }; // written by tools/build-instruments.py
const env = k => (typeof process !== 'undefined' ? process.env?.[k] : undefined);
const STORE = (env('TUNESMITH_STORE') || 'https://raw.githubusercontent.com/7h30th3r0n3/tunesmith/instruments-1').replace(/\/?$/, '/'); // set TUNESMITH_STORE to your own mirror
export const needs = text => { const song = typeof text === 'string' ? parse(text) : text; return [...new Set(song.play.flatMap(s => song.sections[s].parts.map(p => song.voices[p.voice].file)).filter(f => f && !BANK.has(f)))]; };
const nodeOnly = typeof process !== 'undefined' && !!process.versions?.node;
export async function prepare(text, say = () => {}) { // loads what a song needs. Fetched once, checked, then kept on this machine
  const list = needs(text); await Promise.all(list.map(async name => {
    const [sha, size] = FILES[name], url = `${STORE}${name}.bin`, sum = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
    const get = async () => { if (env('TUNESMITH_OFFLINE')) throw new Error(`the ${name} recording is not on this machine and TUNESMITH_OFFLINE is set. Fetch it once without it, copy it into the cache folder, or use synthesized sounds`); say(`fetching ${name}, ${(size / 1e6).toFixed(1)} MB, only this once`); let r; try { r = await fetch(url); } catch { throw new Error(`could not fetch the ${name} recording. Go online once, or use a synthesized sound`); } if (!r.ok) throw new Error(`could not fetch the ${name} recording (${r.status})`); const b = new Uint8Array(await r.arrayBuffer()); if (await sum(b) !== sha) throw new Error(`the ${name} recording arrived damaged. Try again`); return b; };
    let b = null;
    if (nodeOnly) {
      const fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os'), dir = process.env.TUNESMITH_INSTRUMENTS || path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'tunesmith'), f = path.join(dir, `${name}-${sha.slice(0, 12)}.bin`);
      try { b = new Uint8Array(fs.readFileSync(f)); if (await sum(b) !== sha) b = null; } catch { /* not here yet */ }
      if (!b) { b = await get(); try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${f}.${process.pid}`, b); fs.renameSync(`${f}.${process.pid}`, f); } catch { /* read-only home: use it without keeping it */ } }
      b = new Uint8Array((await import('node:zlib')).inflateRawSync(b));
    } else {
      let c = null; try { c = await caches.open('tunesmith'); const hit = await c.match(url); if (hit) { b = new Uint8Array(await hit.arrayBuffer()); if (await sum(b) !== sha) b = null; } } catch { /* private window */ }
      if (!b) { b = await get(); try { await c?.put(url, new Response(b)); } catch { /* no room */ } }
      b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    addInstrument(name, b);
  }));
}

/* ---------- links ---------- */
export async function playLink(text) { // the song is inside the link, after #, so no server sees it
  const { deflateRawSync } = await import('node:zlib'), u = `https://7h30th3r0n3.github.io/tunesmith/#s=${deflateRawSync(text).toString('base64url')}`;
  return u.length > 6000 ? null : u;
}

/* ---------- command line ---------- */
async function save(out, outF, size = '1280x720') {
  const fs = await import('node:fs'), path = await import('node:path'), { spawn } = await import('node:child_process');
  const ff = (a, feed) => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: ['pipe', 'ignore', 'inherit'] }); p.on('error', () => no(new Error('this format needs ffmpeg. Install it, or use -o song.wav'))); p.on('close', c => (c ? no(new Error('ffmpeg failed')) : ok())); p.stdin.on('error', () => {}); feed(p.stdin); });
  if (/^[a-z][\w+.-]+:/i.test(outF)) throw new Error('the output must be a file on this machine, not an address');
  const ext = path.extname(outF).toLowerCase(), local = `file:${path.resolve(outF)}`, data = () => wav(out.L, out.R);
  if (ext === '.wav') fs.writeFileSync(outF, data());
  else if (ext === '.mid') fs.writeFileSync(outF, midi(out.song, out.sch));
  else if (['.mp3', '.m4a', '.ogg', '.flac'].includes(ext)) await ff(['-i', 'pipe:0', ...(ext === '.flac' ? [] : ['-b:a', '224k']), local], s => s.end(data()));
  else if (ext === '.mp4') {
    const [W, H] = size.split('x').map(Number); if (!(W > 63 && H > 63 && W % 2 === 0 && H % 2 === 0)) throw new Error('--size needs even numbers, for example 1080x1920');
    const os = await import('node:os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tunesmith-')), tmp = path.join(dir, 'a.wav'), paint = painter(out, W, H), fps = 30, n = Math.ceil(out.dur * fps);
    fs.writeFileSync(tmp, data());
    try { await ff(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(fps), '-i', 'pipe:0', '-i', tmp, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '224k', '-shortest', '-movflags', '+faststart', local], async s => { let wake = () => {}; s.on('drain', () => wake()); s.on('close', () => wake()); for (let i = 0; i < n && !s.destroyed; i++) if (!s.write(paint(i / fps)) && !s.destroyed) await new Promise(r => { wake = r; }); s.end(); }); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  } else throw new Error(`cannot write "${ext || outF}". Use .wav .mp3 .m4a .ogg .flac .mid or .mp4`);
}
function sfxText(name, opts = []) {
  const len = +(opts.find(x => x.startsWith('len='))?.slice(4) || 1);
  return `title ${name}\nloudness -16\ncue ${(SFX[name]?.d || 0) * len * (LEAD[name] || 0)} ${[name, ...opts].join(' ')}`;
}
async function mcp() { // Model Context Protocol over stdio: one JSON message per line
  const { createInterface } = await import('node:readline'), path = await import('node:path');
  const str = description => ({ type: 'string', description }), num = description => ({ type: 'number', description });
  const file = str('Where to write the result. The ending picks the format: .wav .mid, or with ffmpeg .mp3 .m4a .ogg .flac .mp4. An existing file is kept unless force is true');
  const tools = [
    { name: 'tunesmith_spec', description: 'The tunesmith music language on one page. Read it once before writing a song.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
    { name: 'tunesmith_render', description: 'Turn tunesmith text into finished audio, and get a report on loudness, balance and out-of-key notes. Fix what "check" says and render again. Leave out path for the report alone.', inputSchema: { type: 'object', properties: { text: str('The song in the tunesmith language'), path: file, force: { type: 'boolean', description: 'Replace an existing file' } }, required: ['text'] } },
    { name: 'tunesmith_sfx', description: `Write one sound effect to a file. Names: ${Object.entries(SFX).map(([k, s]) => `${k} (${s.about})`).join(', ')}`, inputSchema: { type: 'object', properties: { name: { type: 'string', enum: Object.keys(SFX) }, path: file, pitch: num('Semitones, -36 to 36'), len: num('Length multiplier, .2 to 6'), force: { type: 'boolean', description: 'Replace an existing file' } }, required: ['name', 'path'] } },
  ];
  tools.push({ name: 'tunesmith_score', description: 'Give a silent video a soundtrack. Finds the cuts, writes music that opens up on the main one, puts a sound on each, and saves a new video plus the .tune text to edit. To revise, change the .tune file and call again with tune set. Needs ffmpeg.', inputSchema: { type: 'object', properties: { video: str('Path of the video. Leave it out to get the soundtrack alone from seconds and cuts'), seconds: num('Length in seconds, when there is no video yet. Then path must be an audio file such as music.wav'), path: str('Where to write the new video, .mp4 .mov or .mkv'), mood: { type: 'string', enum: Object.keys(MOODS) }, cuts: { type: 'array', items: { type: 'number' }, description: 'Cut times in seconds, if you know them' }, tune: str('An edited .tune file to use in place of a new one'), force: { type: 'boolean', description: 'Replace existing output files' }, synth: { type: 'boolean', description: 'Use only synthesized sounds, so nothing is fetched' }, events: { type: 'array', description: 'Named moments, such as a logo or a click', items: { type: 'object', properties: { t: num('Seconds'), name: str('logo, or a sound effect name') }, required: ['t', 'name'] } } }, } });
  const run = async (name, a) => {
    a ??= {};
    if (name === 'tunesmith_score') { if (!a.video && !(a.seconds > 0)) throw new Error('give video, or seconds with cuts and an audio path'); if (root) for (const k of ['video', 'path', 'tune']) if (a[k] && !path.resolve(root, a[k]).startsWith(root + path.sep)) throw new Error(`${a[k]} is outside ${root}, where this server may work`); return scored(await score(a.video, { out: a.path, mood: a.mood, cuts: a.cuts, tune: a.tune, force: a.force, synth: a.synth, seconds: a.seconds, events: a.events })); }
    if (name === 'tunesmith_spec') return SPEC.split('\nCOMMANDS')[0] + SPEC.slice(SPEC.indexOf('\n\nCRAFT'));
    const isSfx = name === 'tunesmith_sfx', text = isSfx ? sfxText(a.name, ['pitch', 'len'].filter(k => a[k] !== undefined).map(k => `${k}=${a[k]}`)) : a.text;
    if (typeof text !== 'string') throw new Error('text is missing');
    if (a.path !== undefined && !a.path || isSfx && !a.path) throw new Error('path is missing. Give a file name such as song.wav');
    const dest = guard(a.path, a.force); await prepare(text); const out = render(text); if (dest) await save(out, dest);
    const u = isSfx ? null : await playLink(text); return formatReport(out.report) + (a.path ? `\nwrote ${dest}` : '') + (u ? `\nlisten and edit: ${u}` : '');
  };
  const root = env('TUNESMITH_ROOT') ? path.resolve(env('TUNESMITH_ROOT')) : null, fsx = await import('node:fs');
  const guard = (f, force) => { // files stay under TUNESMITH_ROOT when it is set, and nothing is replaced unless asked
    if (typeof f !== 'string' || !f) return; if (/^[a-z][\w+.-]+:/i.test(f)) throw new Error('the output must be a file on this machine, not an address'); const full = path.resolve(root || '.', f);
    if (root && full !== root && !full.startsWith(root + path.sep)) throw new Error(`${f} is outside ${root}, where this server may write`);
    if (!force && fsx.existsSync(full)) throw new Error(`${f} already exists. Pass force: true to replace it`); return full; };
  const send = m => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  for await (const line of createInterface({ input: process.stdin })) {
    let m; try { m = JSON.parse(line); } catch { if (line.trim()) send({ id: null, error: { code: -32700, message: 'not JSON' } }); continue; }
    if (m?.id === undefined) continue; // notifications need no answer
    if (m.method === 'initialize') send({ id: m.id, result: { protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'tunesmith', version: VERSION } } });
    else if (m.method === 'ping') send({ id: m.id, result: {} });
    else if (m.method === 'tools/list') send({ id: m.id, result: { tools } });
    else if (m.method === 'tools/call' && tools.some(t => t.name === m.params?.name)) {
      let text, isError = false; try { text = await run(m.params.name, m.params.arguments); } catch (e) { text = e.message; isError = true; }
      send({ id: m.id, result: { content: [{ type: 'text', text }], isError } });
    } else send({ id: m.id, error: { code: m.method === 'tools/call' ? -32602 : -32601, message: `unknown ${m.method === 'tools/call' ? 'tool' : 'method'}` } });
  }
}
async function main(argv) {
  const fs = await import('node:fs'), path = await import('node:path');
  const args = [...argv], flag = (f, val) => { const i = args.indexOf(f); if (i < 0) return null; const r = args.splice(i, val ? 2 : 1); if (val && r[1] === undefined) throw new Error(`${f} needs a value`); return val ? r[1] : true; };
  const outF = flag('-o', true), noLink = flag('--no-link'), json = flag('--json'), stemDir = flag('--stems', true), size = flag('--size', true) || '1280x720';
  if (flag('--version')) return console.log(VERSION);
  if (!args.length || ['spec', 'help', '--help', '-h'].includes(args[0])) return console.log(SPEC);
  if (args[0] === 'mcp') return mcp();
  if (args[0] === 'score') {
    const mood = flag('--mood', true) || 'upbeat', fps = +(flag('--fps', true) || 0), secs = flag('--seconds', true), evs = flag('--events', true), scenes = flag('--scenes', true), cuts = flag('--cuts', true), tune = flag('--tune', true), force = !!flag('--force'), synth = !!flag('--synth'), odd = args.find(a => a.startsWith('--'));
    if (odd) throw new Error(`unknown option ${odd}. Run "tunesmith spec"`); if (!args[1] && !secs) throw new Error('give a video: tunesmith score video.mp4, or a length: tunesmith score --seconds 20 --cuts 4,8 -o music.wav');
    const time = x => { const f = /^(\d+)f$/.exec(x); if (f && !fps) throw new Error('times in frames need --fps, for example --fps 30 --cuts 120f,240f'); return f ? f[1] / fps : Number(x.replace(/s$/, '')); };
    let list = cuts ? cuts.split(',').map(time) : null; if (list?.some(x => !Number.isFinite(x))) throw new Error('--cuts needs times in seconds or frames, for example --cuts 4,8,14 or --fps 30 --cuts 120f,240f');
    let events = evs ? evs.split(',').map(x => { const [t, name] = x.split(':'); return { t: time(t), name }; }) : [];
    if (events.some(e => !Number.isFinite(e.t) || !e.name)) throw new Error('--events needs time:name pairs, for example --events 9.2:click,17:logo');
    if (scenes) { const js = JSON.parse(fs.readFileSync(scenes, 'utf8')); if (!Array.isArray(js)) throw new Error('--scenes needs a JSON list such as [{"at":4},{"at":17,"name":"logo"}]'); const at = x => time(String(x.at)); list = [...(list || []), ...js.filter(x => !x.name).map(at)]; events = [...events, ...js.filter(x => x.name).map(x => ({ t: at(x), name: x.name }))]; }
    return console.log(scored(await score(args[1], { out: outF, mood, cuts: list, tune, force, synth, seconds: secs ? time(secs) : undefined, events, stems: stemDir })));
  }
  const bad = args.find(a => a.startsWith('--')); if (bad) throw new Error(`unknown option ${bad}. Run "tunesmith spec"`);
  let text;
  if (args[0] === 'sfx') { if (!args[1]) return console.log(Object.entries(SFX).map(([k, s]) => `${k.padEnd(10)} ${s.about}`).join('\n')); text = sfxText(args[1], args.slice(2)); }
  else text = args[0] === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(args[0], 'utf8');
  await prepare(text, m => console.error(m));
  const out = render(text, { stems: !!stemDir });
  if (stemDir) { fs.mkdirSync(stemDir, { recursive: true }); for (const [k, [l, r]] of Object.entries(out.stems)) fs.writeFileSync(path.join(stemDir, `${k}.wav`), wav(l, r)); }
  if (outF) await save(out, outF, size);
  const u = args[0] === 'sfx' || noLink ? null : await playLink(text);
  console.log(json ? JSON.stringify(u ? { ...out.report, link: u } : out.report, null, 2) : formatReport(out.report) + (outF ? `\nwrote ${outF}` : '') + (u ? `\nlisten and edit: ${u}` : ''));
}
if (typeof process !== 'undefined' && process.argv?.[1]) {
  const { realpathSync } = await import('node:fs'), { fileURLToPath } = await import('node:url');
  let me = false; try { me = realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { /* imported from elsewhere */ }
  if (me) main(process.argv.slice(2)).catch(e => { console.error(`tunesmith: ${e.message}`); process.exit(1); });
}
