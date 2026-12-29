// Lights up the text of a song while it plays: each step, note and chord glows when it sounds.
import { parse, schedule, VOICES } from './tunesmith.mjs';
export const COL = ['#ff6b4a', '#ffc43d', '#4ac9a3', '#599dff', '#c478ff', '#ff82b2', '#96d65a', '#78d8e8'];
const DRUMS = new Set(['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'rim', 'tom', 'crash'].filter(k => VOICES[k]));
export function read(text) { // everything a picture of the song needs, or an error if the text is not a song yet
  const song = parse(text), sch = schedule(song), names = Object.keys(sch.tracks), notes = [];
  names.forEach((v, i) => { for (const e of sch.tracks[v]) notes.push({ t: e.t, d: e.dur, m: e.midi, v, drum: DRUMS.has(song.voices[v].kind), src: e.src, by: e.by, c: COL[i % COL.length] }); });
  text.split('\n').forEach((l, i) => { const m = /^\s*cue\s+([\d.]+)s?\s+\w+/.exec(l); if (m) notes.push({ t: +m[1], d: .3, cue: true, src: [i + 1, l.indexOf('cue'), m[0].trim().length], c: '#f1eee6' }); });
  notes.sort((a, b) => a.t - b.t);
  return { notes, names, bar: 60 / song.bpm * song.beats };
}
export function light(pre, text, view) { // fills pre with the text, returns a function to call on every frame
  const lines = text.split('\n'), spots = new Map(), els = new Map(), on = new Map();
  for (const n of view?.notes || []) for (const w of [n.src, n.by]) if (w) spots.set(`${w[0]}:${w[1]}`, w);
  const by = lines.map(() => []); for (const [k, w] of spots) by[w[0] - 1]?.push([k, w[1], w[2]]);
  pre.replaceChildren(...lines.flatMap((l, i) => {
    const out = []; let c = 0;
    for (const [k, a, n] of by[i].sort((x, y) => x[1] - y[1])) { if (a < c) continue; out.push(l.slice(c, a)); const e = document.createElement('i'); e.textContent = l.slice(a, a + n); els.set(k, e); out.push(e); c = a + n; }
    out.push(l.slice(c) + '\n'); return out;
  }));
  return t => {
    const now = new Map();
    if (t !== null) for (const n of view?.notes || []) {
      if (n.t > t) break; if (t > n.t + Math.max(n.drum ? .1 : n.d, .1)) continue;
      for (const w of [n.src, n.by]) { const e = w && els.get(`${w[0]}:${w[1]}`); if (e) now.set(e, w === n.by ? '#f1eee6' : n.c); }
    }
    for (const e of on.keys()) if (!now.has(e)) { e.classList.remove('on'); on.delete(e); }
    for (const [e, c] of now) if (on.get(e) !== c) { e.style.setProperty('--c', c); e.classList.add('on'); on.set(e, c); }
  };
}
