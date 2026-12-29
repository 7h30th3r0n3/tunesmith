import { render, wav, midi, VOICES } from './tunesmith.mjs';
const DRUMS = new Set(['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'rim', 'tom', 'crash']);
onmessage = ({ data }) => {
  try {
    const out = render(data.text), notes = [];
    if (out.dur > 300) throw new Error('songs in the browser stop at 5 minutes. Use the command line for longer ones');
    for (const [name, evs] of Object.entries(out.sch.tracks)) for (const e of evs) notes.push({ t: e.t, d: e.dur, m: e.midi, v: name, drum: DRUMS.has(out.song.voices[name].kind) });
    const audio = wav(out.L, out.R), mid = midi(out.song, out.sch);
    postMessage({ id: data.id, audio, mid, notes, report: out.report, bar: 60 / out.song.bpm * out.song.beats }, [audio.buffer, mid.buffer]);
  } catch (e) { postMessage({ id: data.id, error: e.message, line: e.line }); }
};
