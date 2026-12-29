# Recipes

Complete songs to copy, play and change. More of them are in [examples](https://github.com/7h30th3r0n3/tunesmith/tree/main/examples).

## Film score

Recorded strings, horns and harp in a hall. Start quiet, add a layer every four bars.

```tune
bpm 76
key D major
space hall
voice low = cellos
section dawn 4
  chords Bm G D A
  low hold
  grand F#4:1 B4:1 D5:2 | G4:1 B4:1 D5:2 | F#4:1 A4:1 D5:2 | E4:1 A4:1 C#5:2
section rise 4 gain=1
  chords Bm G D A
  low hold
  violins hold
  harp arp updown 8
  horns -:2 F#4:2 | G4:3 -:1 | -:2 A4:2 | E4:3 -:1
```

## Jazz band

Swung eighths, a walking double bass and a tenor sax.

```tune
bpm 124
key F major
swing jazz
space room
voice ride = livehat gain=-15
section a 4
  chords Fmaj7 Dm7 Gm7 C7
  ride x...x.x.x...x.x.
  upbass walk
  upright stab ..x.....x.x.....
  sax C5:1.5 A4:.5 -:2 | D5:1 C5:.5 A4:.5 F4:2 | -:1 G4:.5 A4:.5 Bb4:1 D5:1 | C5:3 -:1
```

## Lofi

Slow, with swing, seventh and ninth chords, and soft drums.

```tune
bpm 76
swing .3
key D dorian
section a 4
  chords Dm9 G9 Cmaj9 Am7
  kick   x.....o...x.....
  snare  ....x.......x..o
  hat    x.x.x.x.x.x.x.x.
  bass   root x.....x...x.....
  keys   hold
  guitar -:1 F4:.5 A4:.5 B4:1 A4:1 | G4:3 E4:1 | -:1 F4:.5 A4:.5 D5:1 B4:1 | C5:4
```

## Techno

Around 130 bpm, a kick on every beat, one chord and small changes.

```tune
bpm 130
key F minor
voice acid = bass cutoff=2600 center=48 gain=-13 delay=.15
voice chord = strings attack=.005 release=.15 delay=.35 gain=-15
section a 8
  chords Fm9
  kick   X...X...X...X...
  clap   ....x.......x...
  hat    ..x...x...x...x.
  shaker xoxoxoxoxoxoxoxo
  sub    root ..x...x...x...x.
  acid   F2:.25 F3:.25 -:.25 F2:.25 Ab2:.25 -:.25 F2:.25 C3:.25 -:.25 F2:.25 Eb3:.25 -:.25 F2:.25 Ab2:.25 C3:.25 Eb2:.25
  chord  stab ...x..x.........
```

## 8-bit

`square` for the melody, and a fast arpeggio in place of chords.

```tune
bpm 150
key C major
voice echo = square gain=-24 pan=.4
section a 4
  chords C G/B Am F
  kick   x...x...x...x...
  snare  ....x.......x.x.
  bass   root x.x.x.x.x.x.x.x.
  echo   arp up 16
  square E5:.5 G5:.5 C6:1 B5:.5 G5:.5 E5:1 | D5:.5 G5:.5 B5:1 A5:.5 G5:.5 D5:1 | C5:.5 E5:.5 A5:1 G5:.5 E5:.5 C5:1 | F5:1 A5:1 G5:2
```

## Drum and bass

Fast drums over slow chords.

```tune
bpm 172
key E minor
section a 8
  chords Em9 Em9 Cmaj7 Cmaj7 G G D D
  kick   x.........x.....
  snare  ....x.......x...
  hat    x.xxx.x.x.xxx.x.
  sub    root x.......x.x.....
  pad    hold
  pluck  B5:3 G5:1 | F#5:4 | E5:3 G5:1 | B5:4
```

## Waltz

Three beats in a bar, so a bar is 12 characters.

```tune
bpm 104
beats 3
key G major
voice left = piano center=48 pan=-.2 gain=-14
section a 8
  chords G Em C D G Bm C D
  left   arp up 4
  piano  D5:2 B4:1 | G4:2 A4:1 | C5:1.5 B4:.5 G4:1 | A4:3 | D5:2 G5:1 | F#5:2 D5:1 | E5:1.5 D5:.5 C5:1 | A4:3
```

## Ambient

No drums, long notes, a lot of reverb.

```tune
bpm 60
key D lydian
voice air = pad reverb=.8 cutoff=1800 attack=2 release=4
voice drop = bell reverb=.8 delay=.5 gain=-16
section a 4 fade=in
  chords Dmaj9 E6
  air  hold
  drop A5:3 F#5:1 | -:4 | E6:2 C#6:2 | -:4
```
