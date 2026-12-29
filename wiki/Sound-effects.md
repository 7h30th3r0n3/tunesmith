# Sound effects

16 effects for video, games and apps. Use them in a song with `cue`, or save one to a file.

```
tunesmith sfx whoosh -o whoosh.wav
tunesmith sfx coin -o coin.wav pitch=3 len=2
```

## For video

| Name | What it is | Seconds |
|---|---|---|
| `whoosh` | air passing, for transitions | 0.7 |
| `swipe` | short whoosh, for small moves | 0.22 |
| `riser` | tension up, ends on the hit | 2 |
| `impact` | big low hit, for a logo or a title | 1.8 |
| `shimmer` | sparkle, for a reveal | 1.6 |
| `glitch` | digital stutter | 0.35 |

All of them, in that order:

```tune
cue 0.35 whoosh
cue 1.21 swipe
cue 3.72 riser
cue 4.12 impact
cue 6.32 shimmer
cue 8.32 glitch
```

## For apps

| Name | What it is | Seconds |
|---|---|---|
| `click` | button or mouse click | 0.04 |
| `tick` | softer click, for counters and lists | 0.05 |
| `pop` | something appears | 0.12 |
| `key` | one keyboard key | 0.07 |
| `success` | two rising notes | 0.9 |
| `error` | two low buzzes | 0.4 |

All of them, in that order:

```tune
cue 0 click
cue 0.44 tick
cue 0.89 pop
cue 1.41 key
cue 1.88 success
cue 3.18 error
```

## For games

| Name | What it is | Seconds |
|---|---|---|
| `coin` | game pickup | 0.5 |
| `jump` | game jump | 0.22 |
| `laser` | game shot | 0.3 |
| `explosion` | noise blast | 1.4 |

All of them, in that order:

```tune
cue 0 coin
cue 0.9 jump
cue 1.52 laser
cue 2.22 explosion
```

## Settings

| Setting | Range | |
|---|---|---|
| `gain` | -40 to 12 dB | volume |
| `pitch` | -36 to 36 | semitones |
| `len` | .2 to 6 | 2 is twice as long |
| `pan` | -1 to 1 | left to right |

A `riser` ends on its cue. A `whoosh` and a `swipe` peak on it. All the others start on it.
