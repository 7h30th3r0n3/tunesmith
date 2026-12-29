# Music for a video

One command gives a silent video a soundtrack:

```
npx -y github:7h30th3r0n3/tunesmith score video.mp4 --mood upbeat
```

It finds the cuts with ffmpeg, picks a tempo, starts the main part of the music on the main cut, and puts a sound on each of the others. You get `video-scored.mp4` and `video-scored.tune`. Your video file is not changed.

| Option | |
|---|---|
| `--mood` | `upbeat`, `calm`, `dark`, `playful` or `epic` |
| `--cuts 4,8,14` | your own times. Use it for soft fades, which are not detected |
| `--tune my.tune` | put this song under the video. Edit the one you got, then use it here |
| `-o out.mp4` | another name. `.mov` and `.mkv` work too |
| `--force` | replace files from an earlier run |

If the video already has sound, the music is mixed about 13 dB under it. An empty sound track counts as silent.

## Before the video exists

Tools such as Remotion and HyperFrames know their scene times before anything is rendered. Give them, and get the soundtrack alone:

```
tunesmith score --seconds 20 --cuts 4,8,14 --mood upbeat -o public/music.wav
tunesmith score --fps 30 --seconds 600f --cuts 120f,240f,420f -o public/music.wav
```

Name the moments that need their own sound, and ask for one file per track if you want to mix under a voice yourself:

```
tunesmith score --seconds 20 --cuts 4,8,14 --events 9.2:click,17:logo --stems public/stems -o public/music.wav
tunesmith score --seconds 20 --scenes scenes.json -o public/music.wav
```

`scenes.json` is a list such as `[{"at":4},{"at":8},{"at":17,"name":"logo"}]`. An entry with a name gets that sound: `logo`, or any [sound effect](Sound-effects.md).

Then play it in the composition. In Remotion:

```
import { Audio, staticFile } from 'remotion';
export const Soundtrack = () => <Audio src={staticFile('music.wav')} />;
```

In HyperFrames: `<audio data-start="0" data-duration="20" src="music.wav"></audio>`. These two snippets follow each tool's documentation and were not run here.

The rest of this page shows how to write a score by hand.

## 1. Write down the cuts

Say the video lasts 15 seconds, the main cut is at 8 seconds and the logo lands at 14.

## 2. Pick a bpm that lands on the main cut

In 4/4, one bar lasts 240 / bpm seconds. At 120 bpm that is 2 seconds, so 8 seconds is exactly 4 bars.

| Main cut at | bpm | Bars before it |
|---|---|---|
| 5 s | 96 | 2 |
| 6 s | 120 | 3 |
| 8 s | 120 | 4 |
| 10 s | 96 | 4 |
| 12 s | 100 | 5 |

If no tempo fits, `skip .4` starts the song 0.4 seconds in, so every bar comes that much earlier.

## 3. Build before the cut, open up after it

```tune
bpm 120
key E minor
length 15
voice spark = pluck pan=.25

section build 4
  chords Em9 Cmaj7
  pad   hold
  spark arp updown 16
  kick  x...x...x...x...

section drop 3 gain=2
  chords Em9 Cmaj7 D
  kick  x...x...x...x...
  clap  ....x.......x...
  hat   ..x...x...x...x.
  bass  root x.xx..x.x.xx..x.
  pad   hold
  spark arp updown 16

cue 8 riser gain=-4
cue 8 impact
cue 14 shimmer
```

`riser` ends exactly on its cue, so give it the time of the cut. `whoosh` and `swipe` peak on theirs. All the others start on it.

## 4. Put the sound under the picture

```
tunesmith score video.mp4 --tune music.tune
```

Or with ffmpeg:

```
tunesmith music.tune -o music.wav
ffmpeg -i video.mp4 -i music.wav -map 0:v -map 1:a -c:v copy -c:a aac -shortest final.mp4
```

If there is a voice, turn the music down. This keeps the voice at full level and the music about 15 dB lower:

```
ffmpeg -i video.mp4 -i music.wav -filter_complex "[1:a]volume=-15dB[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac final.mp4
```

## Ask your agent

> Here is my video. Find the cuts, then use tunesmith to write a soundtrack with a hit on each one, and put it under the video.
