# Sounds

21 sounds, all made by calculation. There are no recordings inside, so there is nothing to license.

## Drums

```tune
bpm 100
section kick 1
  kick x...x...x...x...
section snare 1
  snare x...x...x...x...
section clap 1
  clap x...x...x...x...
section hats 1
  hat x.x.x.x.x.x.x...
  ohat ..............x.
section shaker 1
  shaker xoxoxoxoxoxoxoxo
section rim 1
  rim x...x...x...x...
section tom 1
  tom x...x...x...x...
section crash 1
  crash x...............
```

That is `kick`, `snare`, `clap`, `hat` with `ohat`, `shaker`, `rim`, `tom` and `crash`, in that order.

## Low

`bass` is a filtered saw with body. `sub` is a pure low tone: you feel it on headphones, and a phone hardly plays it.

```tune
bpm 100
section a 2
  chords Am F
  bass root x..x..x...x.x...
section b 2
  chords Am F
  sub root x.....x...x.....
```

## Keys

`keys` is an electric piano. `piano` is an acoustic one. `organ` holds as long as you want.

```tune
bpm 90
section a 2
  chords Dm9 G7
  keys hold
section b 2
  piano D5:1 F5:1 A5:2 | G5:1 F5:1 D5:2
section c 2
  chords Dm7 G7
  organ hold
```

## Strings you pick, and pads

`guitar` is a nylon string. `pluck` is brighter and shorter. `pad` is wide and slow. `strings` moves faster than a pad.

```tune
bpm 90
section a 2
  chords Am G
  guitar arp updown 8
section b 2
  chords Am G
  pluck arp up 16
section c 2
  chords Am G
  pad hold
section d 2
  chords Am G
  strings hold
```

## Melody

`lead` is a warm synth. `square` is the 8-bit one. `bell` rings.

```tune
bpm 110
section a 2
  lead A4:1 C5:1 E5:2 | D5:1 C5:1 A4:2
section b 2
  square A4:1 C5:1 E5:2 | D5:1 C5:1 A4:2
section c 2
  bell A5:1 C6:1 E6:2 | D6:1 C6:1 A5:2
```

## Shape them

Any sound can become several voices. Here is the same `lead`, dark and then bright.

```tune
bpm 110
voice dark = lead cutoff=900 attack=.08
voice bright = lead cutoff=9000 delay=.4
section a 2
  dark A4:1 C5:1 E5:2 | D5:1 C5:1 A4:2
section b 2
  bright A4:1 C5:1 E5:2 | D5:1 C5:1 A4:2
```

`cutoff` works on `bass`, `pad`, `strings`, `pluck`, `guitar`, `lead` and `square`. `attack` works on `pad`, `strings` and `lead`.
