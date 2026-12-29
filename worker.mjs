import { render, parse, schedule, wav, midi } from './tunesmith.mjs';
const DRUMS = new Set(['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'rim', 'tom', 'crash']);
onmessage = ({ data }) => {
  try {
    const song = parse(data.text), long = Math.max(song.length ?? 0, schedule(song).end, ...song.cues.map(c => c.t));
    if (long > 300) throw new Error('songs in the browser stop at 5 minutes. Use the command line for longer ones');
    const out = render(song), notes = [];
    for (const [name, evs] of Object.entries(out.sch.tracks)) for (const e of evs) notes.push({ t: e.t, d: e.dur, m: e.midi, v: name, src: e.src, by: e.by, drum: DRUMS.has(out.song.voices[name].kind) });
    const audio = wav(out.L, out.R), mid = midi(out.song, out.sch);
    postMessage({ audio, mid, notes, report: out.report, bar: 60 / out.song.bpm * out.song.beats }, [audio.buffer, mid.buffer]);
  } catch (e) { postMessage({ error: e.message, line: e.line }); }
};
