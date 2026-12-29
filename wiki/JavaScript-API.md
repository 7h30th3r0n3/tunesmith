# JavaScript API

The engine is one ES module with no dependencies. It works in Node 20 or later and in current browsers.

## In the browser

```html
<button>Coin</button>
<script type="module">
  import { render, SR } from 'https://7h30th3r0n3.github.io/tunesmith/tunesmith.mjs';
  const { L, R } = render('cue 0 coin');
  document.querySelector('button').onclick = () => {
    const ctx = new AudioContext(), buf = ctx.createBuffer(2, L.length, SR);
    buf.copyToChannel(L, 0); buf.copyToChannel(R, 1);
    const src = new AudioBufferSourceNode(ctx, { buffer: buf });
    src.connect(ctx.destination); src.start();
  };
</script>
```

For a real project, copy `tunesmith.mjs` next to your code instead of loading it from this site. Render long songs in a worker, because a one minute song takes a few seconds of work.

## In Node

```js
import { writeFileSync } from 'node:fs';
import { render, wav, midi } from './tunesmith.mjs';

const out = render('bpm 100\nsection a 4\nkick x...x...');
writeFileSync('beat.wav', wav(out.L, out.R));
writeFileSync('beat.mid', midi(out.song, out.sch));
console.log(out.report.check);
```

## What you get

| Export | |
|---|---|
| `render(text, { stems })` | `{ L, R, dur, report, song, sch, stems }`. `L` and `R` are `Float32Array` |
| `wav(L, R)` | a 16-bit stereo WAV as `Uint8Array` |
| `midi(song, sch)` | a MIDI file as `Uint8Array` |
| `parse(text)` | the song as data, without making sound |
| `compose({ seconds, cuts, mood })` | the text of a soundtrack |
| `score(file, { out, mood, cuts, tune, force })` | scores a video. Node only, needs ffmpeg |
| `playLink(text)` | a link that opens the song on this site. Node only |
| `formatReport(report)` | the report as text |
| `SR` | the sample rate, 48000 |
| `SPEC` | the language on one page |
| `VOICES`, `SFX` | the built-in sounds |
| `TuneError` | thrown on a mistake in the text, with `line` and `fix` |
