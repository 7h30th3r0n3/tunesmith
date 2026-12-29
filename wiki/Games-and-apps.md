# Sounds for a game or an app

## Sound effects

Each one is a small file you can ship. `pitch` is in semitones and `len` stretches it.

```
tunesmith sfx coin -o coin.wav
tunesmith sfx jump -o jump.wav pitch=4
tunesmith sfx explosion -o boom.wav pitch=-6 len=1.5
```

Make three versions of a sound that plays often, one semitone apart, and pick one at random. It stops sounding like a machine.

## Music that loops

By default a song keeps a tail for the reverb. For a loop, add `loop on`. The file then lasts exactly as long as its bars, and the end of the reverb plays over the start, so it repeats without a gap. Save it as WAV or OGG, because MP3 adds a short silence.

```tune
title Loop
bpm 150
key C major
loop on
section a 4
  chords C G/B Am F
  kick   x...x...x...x...
  snare  ....x.......x...
  bass   root x.x.x.x.x.x.x.x.
  square E5:.5 G5:.5 C6:1 B5:.5 G5:.5 E5:1 | D5:.5 G5:.5 B5:1 A5:.5 G5:.5 D5:1 | C5:.5 E5:.5 A5:1 G5:.5 E5:.5 C5:1 | F5:1 A5:1 G5:2
```

The last 20 milliseconds fade out so the end does not click. On a loop with a pad or a long reverb you may hear that small dip. Loops with drums hide it.

## Layers

Render the same song with `--stems out/` to get one file per track. Start them together in your engine, then bring the drums in when a fight starts.

## In the browser, without audio files

The engine is a JavaScript module, so a web game can make its sounds at load time. See [JavaScript API](JavaScript-API.md).
