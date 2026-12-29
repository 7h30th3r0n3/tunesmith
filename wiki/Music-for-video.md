# Music for a video

A video made by an agent is often silent. Here is how to score one, with the hits on the cuts.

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
tunesmith music.tune -o music.wav
ffmpeg -i video.mp4 -i music.wav -map 0:v -map 1:a -c:v copy -c:a aac -shortest final.mp4
```

If there is a voice, turn the music down. This keeps the voice at full level and the music about 15 dB lower:

```
ffmpeg -i video.mp4 -i music.wav -filter_complex "[1:a]volume=-15dB[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac final.mp4
```

## Ask your agent

> Here is my video. Find the cuts, then use tunesmith to write a soundtrack with a hit on each one, and put it under the video.
