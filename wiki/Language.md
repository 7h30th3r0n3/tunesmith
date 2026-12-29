# Language

A `.tune` file has settings, then sections, then `play`. One command per line. `//` starts a comment. Spaces at the start of a line are optional.

## Settings

| Line | Meaning | Default |
|---|---|---|
| `tunesmith 1` | the version of the language this song was written for. Optional | |
| `tunesmith 1` | the version of the language this song was written for. Optional | |
| `title Night Drive` | name of the song | untitled |
| `bpm 96` | speed, 30 to 240 | 100 |
| `key A minor` | major, minor, dorian, phrygian, lydian or mixolydian | C major |
| `beats 3` | beats in a bar, 2 to 7 | 4 |
| `swing .2` | delays every second sixteenth, 0 to .6 | 0 |
| `swing .3 8` | delays every second eighth instead | |
| `loop on` | exact bars, and the reverb tail plays over the start | off |
| `skip .5` | starts half a second into the song, to put a bar on a cut | 0 |
| `human .5` | how much the players move, 0 (a machine) to 1: accents, phrase swells, and a timing drift of about 5 ms | .5 |
| `space hall` | the room: `room`, `plate`, `hall` or `church` | a small plate, or `hall` with recorded instruments |
| `glue .5` | one gentle compressor over the whole mix, 0 to 1 | 0 |
| `punch .5` | the drums again, heavily compressed and mixed under the dry ones, 0 to 1. For electronic music and rock | 0 |
| `vinyl .3` | record hiss and clicks, 0 to 1 | 0 |
| `swing jazz` | swing by name: `jazz` follows the tempo, `shuffle`, `hiphop` | |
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

Write `pp`, `p`, `mp`, `mf`, `f` or `ff` before a note to set how hard the following notes are played. A note is a letter, an optional `#` or `b`, an octave, then a colon and its length in beats. Without a length it lasts one beat. `-` is a rest. Brackets play notes together. `!` is loud, `?` is soft, and `.` is short: a staccato note sounds for 40% of its length, as measured on pianists. They combine: `C5.!:1`. `|` checks that the bar is full.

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

## More for producers

| Write | What it does |
|---|---|
| `hat x.x.x3x6` | a digit is a roll: that many hits inside one step. 2, 3, 4 or 6 |
| `bass808 C1:2 ~Eb1:2` | `~` slides into the note from the one before. Works on `bass808`, `reese`, `bass`, `lead` and recorded instruments |
| `reese F1:4` | the drum and bass and techno bass: two saws 30 cents apart over a clean sine. `detune=15` beats slower, `cutoff=` opens it |
| `voice sub808 = bass808 drive=.6` | `drive` adds grit, 0 to 1, on any voice |
| `voice wub = lead cutoff=2500 wobble=2 depth=.8` | the filter opens and closes in time: `wobble` is how many times a beat (.5, 1, 2, 3, 4), `depth` how far |
| `voice low = snare tune=-5` | `tune` moves a voice by semitones, drums included |
| `section end 2 ritard` | slows the last two bars to a stop, the way players end a piece |
| `section intro 4 lowpass=300>12000` | a filter over the whole section that opens from 300 to 12000 Hz. One number keeps it still |

```tune
bpm 140
key C minor
glue .5
vinyl .25
section a 4
  chords Cm9 Abmaj7
  kick  x.........x.....
  clap  ........x.......
  hat   x.x.x.x.x.x.x3x. x.x.x.x.x.4.x.x6
  bass808 C1:3 -:.5 ~Eb1:.5 | Ab0:3.5 ~Ab1:.5
  fmpiano hold
```

## Where the settings come from

- Phrases, high notes, legato and the final `ritard` follow the KTH performance rules, a model built from measured performances: a phrase starts about 0.5 dB down and ends 1 dB down, high notes are louder by 3 dB an octave ([Friberg 1991](https://www.continuum-hypothesis.com/music/Friberg-GenerativeRulesMusic-1991.pdf), [1995](https://www.speech.kth.se/qpsr/1995/1995_36_2-3_063-070.pdf)), and a ritard slows to 43% of the tempo the way a runner comes to a stop ([Friberg and Sundberg 1999](https://continuum-hypothesis.com/music/Does_music_performance_allude_to_locomotion_A_mode.pdf)).
- Timing drift follows the long-range (1/f) pattern measured in human playing, which listeners preferred to random jitter: [Hennig et al. 2011](https://doi.org/10.1371/journal.pone.0026457).
- `swing jazz` uses the long to short ratio that listeners preferred at each tempo, from 2.4 at 120 bpm down to 1.5 at 300: [Friberg and Sundström](https://www.speech.kth.se/music/performance/Texts/ensemble_swing.htm). `shuffle` is 1.7, the middle of measured funk and half-time shuffles. `hiphop` is 1.2 on sixteenths, the median of 30 sampled breaks (Frane 2017).
- Timing is kept tight on purpose. In listening tests, music played exactly on the grid was rated as high as the original performance, and exaggerated timing lower: [Senn et al. 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5050221/). What listeners reward is loudness that moves, so melodies swell toward the middle of a phrase and drums follow a repeating accent pattern.
- Loudness is set to -14 LUFS with peaks under -1 dB, the level [Spotify](https://support.spotify.com/us/artists/article/loudness-normalization/) plays at.
- `glue` is a 2 to 1 compressor with a 30 ms attack that takes off 2 to 4 dB at most, a common mix bus setting.
- Inside the range of the real instrument, recorded notes are moved at most about two semitones from where they were played. Outside it they are moved further, and the report says so. Beyond three they [start to sound thin or dull](https://www.soundonsound.com/sound-advice/q-how-can-get-my-multisampled-synths-sound-more-even).
