# tunesmith

[![tests](https://github.com/7h30th3r0n3/tunesmith/actions/workflows/test.yml/badge.svg)](https://github.com/7h30th3r0n3/tunesmith/actions/workflows/test.yml) [![release](https://img.shields.io/github/v/release/7h30th3r0n3/tunesmith)](https://github.com/7h30th3r0n3/tunesmith/releases) [![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Soundtracks for videos made by AI agents.** It finds the cuts, writes music that opens up on the main one, and puts a sound on each of the others.

**[▶ Hear this video, sound on](https://7h30th3r0n3.github.io/tunesmith/)**: 20 seconds, in your browser.

[![A silent video gets a soundtrack while the lines of the song light up](docs/demo.gif)](https://7h30th3r0n3.github.io/tunesmith/)

The soundtrack came from this one command:

```
npx -y github:7h30th3r0n3/tunesmith score coffee.mp4
```

You get `coffee-scored.mp4`, and the music as text, so you or your agent can change any note. A few lines of it:

```
section part1 5 gain=1
  chords Cadd9 D6 Em7 G
  kick x...x...x...x...
  bass root x..x..x...x.x...
  hook E5:.5 G5:.5 A5:1 G5:.5 E5:.5 -:1 | F#5:1.5 E5:.5 D5:2

cue 8 riser len=1
cue 8 impact
```

No audio model, no API key. One 118 KB JavaScript file with no dependencies. The piano, strings, brass and drums are real recordings from the public domain, fetched the first time you use them. `score` needs ffmpeg.

Five moods to start from: `--mood upbeat`, `calm`, `dark`, `playful` or `epic`. If your cuts are soft fades, give the times yourself: `--cuts 4,8,14`. A video that already has a voice keeps it, with the music underneath.

## Why this one

Nothing to install. One JavaScript file runs with `npx`, and the same file runs in a browser tab, so a song is also a link anyone can play. No Python, no gigabytes of sound banks, no server.

No video yet? Give the scene times: `tunesmith score --seconds 20 --cuts 4,8,14 -o music.wav`. Frames work too, for Remotion: `--fps 30 --cuts 120f,240f`.

## Install

Paste this to your agent (Claude Code, Codex, Cursor, or any other that can run commands):

> Run `npx -y github:7h30th3r0n3/tunesmith spec`, then give my video a soundtrack that hits its cuts.

Or install it, so your agent knows when to use it:

| Your agent | Command |
|---|---|
| Any agent with skills | `npx skills add 7h30th3r0n3/tunesmith` |
| Claude Code | `/plugin marketplace add 7h30th3r0n3/tunesmith` then `/plugin install tunesmith@tunesmith` |
| Codex | `codex mcp add tunesmith -- npx -y github:7h30th3r0n3/tunesmith mcp` |
| Cursor and other MCP clients | command `npx`, arguments `-y github:7h30th3r0n3/tunesmith mcp` |

You need Node 20 or later, and Git. MP3 and MP4 output also need ffmpeg.

## It writes any music, not only for video

```
title Night Drive
bpm 98
key A minor

section verse 4
  chords Am9 Fmaj7 C G
  kick  x.....x.x.......
  snare ....x.......x...
  bass  root x..x..x...x.x...
  pad   hold
  lead  E5:1.5 D5:.5 C5:2 | A4:4 | G4:1 C5:1 E5:2 | D5:4

cue 0 riser
play verse
```

```
tunesmith score video.mp4           # soundtrack for a silent video
tunesmith song.tune -o song.wav     # or .mp3 .m4a .ogg .flac .mid .mp4
tunesmith song.tune --stems out/    # one file per track
tunesmith sfx whoosh -o whoosh.wav  # one sound effect
```

## Ears for something that has none

An agent cannot hear what it made, so every render comes back with a report:

```
loudness -14 LUFS, peak -2.1 dB, low/mid/high 71.7/26.2/2.1%
check:
  - lead: 1 of 8 notes are outside A minor and the chord. Fine if you meant it
```

Mistakes in the text come back with the line and the fix:

```
line 7: "kik" is not a voice or a command
  fix: did you mean "kick"?
```

## What is inside

- 20 recorded instruments and 22 recorded drums, public domain: a full drum kit, electric bass and guitar, grand and upright piano, string sections, solo violin, double bass, harp, horns, trumpet, trombone, flute, clarinet, oboe, tenor sax, vibraphone, marimba
- 23 synthesized sounds that need nothing fetched: drums, an 808 that slides, a reese bass, pads, leads, plucks, bells, organ
- It plays like people do, with most settings taken from published measurements: phrases that swell, accents, measured swing, a final ritard. [The sources](https://7h30th3r0n3.github.io/tunesmith/wiki/Research.html)
- 16 sound effects for video, apps and games. A riser ends on its cue, a whoosh peaks on it
- Chords voiced for you, with small moves from one to the next. Arpeggios, walking bass, swing
- `loop on` for game music that repeats without a gap
- Rooms from a small studio to a church, a mix compressor, a parallel drum bus, filters that wobble in time, vinyl noise, hat rolls, sweeps
- Reverb, delay, ducking under the kick, loudness set to -14 LUFS and a limiter
- The same text gives the same audio on the same version of Node, so music can live in git and be reviewed in a diff
- MIDI export, to finish the song in Ableton, Logic or anything else

The whole language is one page: `tunesmith spec`, or [with examples on the wiki](https://7h30th3r0n3.github.io/tunesmith/wiki/Language.html). Agents can read [llms.txt](https://7h30th3r0n3.github.io/tunesmith/llms.txt).

## Documentation

| Page | |
|---|---|
| [Your first song](wiki/Your-first-song.md) | from a drum beat to a full track, in five steps |
| [Language](wiki/Language.md) | every command |
| [Sounds](wiki/Sounds.md) and [sound effects](wiki/Sound-effects.md) | what each one is good for |
| [Music for a video](wiki/Music-for-video.md) | hits on the cuts |
| [Games and apps](wiki/Games-and-apps.md) | loops, pickups, clicks |
| [Recipes](wiki/Recipes.md) | whole songs to copy |
| [Research](wiki/Research.md) | where every setting comes from, with sources |
| [The report](wiki/The-report.md) | what each line means and how to fix it |
| [MCP server](wiki/MCP-server.md) and [JavaScript API](wiki/JavaScript-API.md) | for tools and code |

All of it is also [on the site](https://7h30th3r0n3.github.io/tunesmith/wiki/), with a Play button on every song.

## Examples

| Song | |
|---|---|
| [first-light](examples/first-light.tune) | film score: recorded strings, horns, harp and grand piano |
| [corner-cafe](examples/corner-cafe.tune) | jazz band: upright piano, double bass, tenor sax, vibraphone |
| [late-bus](examples/late-bus.tune) | trap: sliding 808, hat rolls, FM piano, vinyl |
| [night-tube](examples/night-tube.tune) | drum and bass: recorded kit, reese bass, grand piano and vibes |
| [yard-pressure](examples/yard-pressure.tune) | ragga jungle: a break on the recorded kit, guitar skank, horns, dub siren |
| [bunker](examples/bunker.tune) | techno: rolling 808, an acid line that slides |
| [night-drive](examples/night-drive.tune) | synthwave, 1 minute |
| [rainy-desk](examples/rainy-desk.tune) | lofi with a nylon guitar |
| [pocket-quest](examples/pocket-quest.tune) | 8-bit game loop |
| [paper-boats](examples/paper-boats.tune) | piano waltz |
| [warehouse](examples/warehouse.tune) | techno |
| [launch-video](examples/launch-video.tune) | 15 second product video, with sounds on the cuts |
| [coffee-launch](examples/coffee-launch.tune) | written by Claude Code from one sentence, with only the skill. Cue times were simplified afterwards |

## What it is not

It does not sing. The recorded instruments have one to three loudness levels each, five on the drum kit, so an exposed solo violin will not fool a violinist. If you want a finished pop song with vocals, use an audio model. Use this when you want music you can edit, a clean license, exact timing, or a sound in two seconds.

The music you write with it is yours. The code is MIT, and the recorded instruments are public domain: see [Credits](CREDITS.md).

## Contributing

If tunesmith gave your video a soundtrack, a star helps other people find it.

Songs are the best contribution, and so are ears: most of this code was written by an AI assistant that cannot hear. [How to contribute](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)
