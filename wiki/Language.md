# Language

A `.tune` file has settings, then sections, then `play`. One command per line. `//` starts a comment. Spaces at the start of a line are optional.

## Settings

| Line | Meaning | Default |
|---|---|---|
| `title Night Drive` | name of the song | untitled |
| `bpm 96` | speed, 30 to 240 | 100 |
| `key A minor` | major, minor, dorian, phrygian, lydian or mixolydian | C major |
| `beats 3` | beats in a bar, 2 to 7 | 4 |
| `swing .2` | delays every second sixteenth, 0 to .6 | 0 |
| `swing .3 8` | delays every second eighth instead | |
| `loop on` | exact bars, and the reverb tail plays over the start | off |
| `skip .5` | starts half a second into the song, to put a bar on a cut | 0 |
| `length 15` | cut the audio to this many seconds | the song, plus its tail |
| `loudness -16` | target in LUFS, -30 to -8 | -14 |
| `seed 2` | another random variation of the same song | 1 |

`key` does not force notes into the scale. It is used by the [report](The-report.md) to point out notes that may be mistakes.

## Sections and order

```
section verse 8 gain=-2 fade=in
play intro verse chorus versex2
```

A section has a name and a number of bars. `gain` is in dB. `fade` is `in` or `out`. In `play`, `versex2` plays the section twice. Put `play` after the sections. Without it, they play in the order you wrote them.

## Drums

```
kick  X...x...x...x...
snare ....x..o....x...
```

One character is a sixteenth note: `x` hit, `X` loud, `o` soft, `.` rest. Spaces and `|` inside a pattern are ignored. A pattern can be any length and repeats to fill the section.

## Chords

```
chords Am7 Fmaj7 C,G E7
```

One chord per bar. A comma splits a bar: `C,G` is half a bar each. The list repeats if the section is longer.

Endings: `m 5 6 m6 7 m7 maj7 9 m9 maj9 add9 madd9 sus2 sus4 7sus4 dim dim7 m7b5 aug m11`. A slash sets the bass note: `C/E`.

## Parts that follow the chords

| Part | What it plays |
|---|---|
| `keys hold` | the whole chord, sustained |
| `keys stab ..x...x.` | short chords in a rhythm |
| `pluck arp up 16` | one note at a time: `up`, `down`, `updown` or `random`, then `4`, `8`, `12` (triplets) or `16` |
| `bass root x..x..x.` | the bass note of the chord, in a rhythm |
| `bass walk` | a walking bass, one note per beat |

Chords are voiced for you, with small moves from one to the next.

## Notes

```
lead A4:1.5 C5:.5 -:2 | [A4 C5 E5]:2 G5!:1 E5?:1
```

A note is a letter, an optional `#` or `b`, an octave, then a colon and its length in beats. Without a length it lasts one beat. `-` is a rest. Brackets play notes together. `!` is loud and `?` is soft. `|` checks that the bar is full.

## Voices

```
voice hook = lead cutoff=2000 gain=-12 pan=.3
voice kick gain=-6
```

The first line makes a new track called `hook`. The second changes a built-in one.

| Setting | Range | |
|---|---|---|
| `gain` | -60 to 12 dB | volume |
| `pan` | -1 to 1 | left to right |
| `reverb`, `delay` | 0 to 1 | how much is sent to each effect |
| `duck` | 0 to 1 | how much it dips when the kick hits |
| `cutoff` | 80 to 18000 Hz | lower is darker |
| `attack`, `release` | seconds | how fast it starts and fades |
| `center` | 24 to 96 | the middle note for chords, 60 is C4 |

`cutoff`, `attack` and `release` act on the sounds that use them. See [Sounds](Sounds.md).

## Cues

```
cue 2.4 whoosh gain=-3 pitch=5 len=1.5 pan=-.5
```

A [sound effect](Sound-effects.md) at an exact time in seconds. Cues do not follow the bpm, so they fit a video.

## Commands

```
tunesmith song.tune                  report only
tunesmith song.tune -o song.wav      also .mp3 .m4a .ogg .flac .mp4 .mid
tunesmith song.tune --stems out/     one WAV per track
tunesmith song.tune --json           the report as data
tunesmith song.tune -o v.mp4 --size 1080x1920
tunesmith sfx pop -o pop.wav pitch=3
tunesmith spec                       the language on one page
tunesmith mcp                        run as an MCP server
```

Use `-` in place of the file name to read the song from standard input.
