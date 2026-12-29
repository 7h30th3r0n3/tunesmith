# Your first song

Five steps. Each block is a complete song: press Play at every step to hear what changed.

## 1. A beat

Sixteen characters are one bar. `x` is a hit, `.` is silence. Patterns repeat until the section ends.

```tune
bpm 96
section a 4
  kick  x.....x.x.......
  snare ....x.......x...
  hat   x.x.x.x.x.x.x.x.
```

## 2. Chords

`chords` gives one chord per bar. It makes no sound alone: other parts follow it. `keys hold` sustains them, and `bass root` plays the lowest note in a rhythm.

```tune
bpm 96
key A minor
section a 4
  chords Am7 Fmaj7 C G
  kick  x.....x.x.......
  snare ....x.......x...
  hat   x.x.x.x.x.x.x.x.
  bass  root x..x..x...x.x...
  keys  hold
```

## 3. A melody

`E5:1.5` is the note E5 for one and a half beats. `-` is a rest. `|` marks a bar, and tunesmith tells you if the bar is too short or too long.

```tune
bpm 96
key A minor
section a 4
  chords Am7 Fmaj7 C G
  kick  x.....x.x.......
  snare ....x.......x...
  hat   x.x.x.x.x.x.x.x.
  bass  root x..x..x...x.x...
  keys  hold
  lead  -:2 E5:.5 D5:.5 C5:1 | A4:3 -:1 | -:2 E5:.5 D5:.5 C5:1 | D5:3 -:1
```

The melody says one short thing, waits, then says it again with another ending. That does more than twice as many notes would.

## 4. Two sections

A song that never changes gets boring after eight bars. Give it a second part and put them in order with `play`.

```tune
bpm 96
key A minor
section verse 4
  chords Am7 Fmaj7 C G
  kick  x.....x.x.......
  snare ....x.......x...
  hat   x.x.x.x.x.x.x.x.
  bass  root x..x..x...x.x...
  keys  hold
  lead  -:2 E5:.5 D5:.5 C5:1 | A4:3 -:1 | -:2 E5:.5 D5:.5 C5:1 | D5:3 -:1
section chorus 4 gain=1
  chords F G Am C/E
  kick  x...x...x...x...
  clap  ....x.......x...
  ohat  ..x...x...x...x.
  bass  root x.xx..x.x.xx..x.
  pad   hold
  lead  A5:1.5 G5:.5 E5:2 | D5:1.5 E5:.5 G5:2 | C5:1.5 D5:.5 E5:2 | G5:4
play verse chorus
```

## 5. Your own voices

`voice` makes a new track from a built-in sound, with its own settings.

```tune
bpm 96
key A minor
swing .2
voice glass = pluck pan=.4 gain=-9 delay=.4
voice warm = pad cutoff=1400
section a 4
  chords Am9 Fmaj7 C G
  kick  x.....x.x.......
  rim   ....x.......x...
  shaker xoxoxoxoxoxoxoxo
  bass  root x..x..x...x.x...
  warm  hold
  glass arp updown 16
```

Next: [the full language](Language.md), or [recipes](Recipes.md) to start from.
