# tunesmith

**Your agent can write code. Now it can write the soundtrack.**

A music and sound engine for AI agents. The agent writes a short text file, tunesmith turns it into finished audio. No samples, no audio model, no API key. One 56 KB file with no dependencies.

![A song playing as falling notes](docs/demo.gif)

**[Hear it (MP4, sound on)](docs/demo.mp4)** · [the 38 lines of text behind it](examples/night-drive.tune)

**[Play with it in your browser](https://7h30th3r0n3.github.io/tunesmith/)** · **[Wiki](https://7h30th3r0n3.github.io/tunesmith/wiki/)**, with a Play button on every example

## Install

Paste this to your agent (Claude Code, Codex, Cursor, or any other that can run commands):

> Run `npx -y github:7h30th3r0n3/tunesmith spec`, then make me a 20 second upbeat track for my product video, with cuts at 4, 8 and 14 seconds.

Or install it, so your agent knows when to use it:

| | |
|---|---|
| Any agent with skills | `npx skills add 7h30th3r0n3/tunesmith` |
| Claude Code | `/plugin marketplace add 7h30th3r0n3/tunesmith` then `/plugin install tunesmith@tunesmith` |
| Codex | `codex mcp add tunesmith -- npx -y github:7h30th3r0n3/tunesmith mcp` |
| Cursor and other MCP clients | command `npx`, arguments `-y github:7h30th3r0n3/tunesmith mcp` |

You need Node 20 or later, and Git. MP3 and MP4 output also need ffmpeg.

## What it writes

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

- 21 sounds: drums, bass, piano, electric piano, guitar, strings, pads, leads, bells, organ
- 16 sound effects for video, apps and games. A riser ends on its cue, a whoosh peaks on it
- Chords voiced for you, with small moves from one to the next. Arpeggios, walking bass, swing
- Reverb, delay, ducking under the kick, loudness set to -14 LUFS and a limiter
- The same text gives the same audio on the same version of Node, so music can live in git and be reviewed in a diff
- MIDI export, to finish the song in Ableton, Logic or anything else

The whole language is one page: `tunesmith spec`, or [with examples on the wiki](https://7h30th3r0n3.github.io/tunesmith/wiki/Language.html). Agents can read [llms.txt](https://7h30th3r0n3.github.io/tunesmith/llms.txt).

## Examples

| | |
|---|---|
| [night-drive](examples/night-drive.tune) | synthwave, 1 minute |
| [rainy-desk](examples/rainy-desk.tune) | lofi with a nylon guitar |
| [pocket-quest](examples/pocket-quest.tune) | 8-bit game loop |
| [paper-boats](examples/paper-boats.tune) | piano waltz |
| [warehouse](examples/warehouse.tune) | techno |
| [launch-video](examples/launch-video.tune) | 15 second product video, with sounds on the cuts |
| [coffee-launch](examples/coffee-launch.tune) | written by Claude Code from one sentence, with only the skill. Cue times were simplified afterwards |

## What it is not

It does not sing, and it will not fool anyone into hearing a real orchestra. If you want a finished pop song with vocals, use an audio model. Use this when you want music you can edit, a clean license, exact timing, or a sound in two seconds.

The music you make with it is yours. The code is MIT.

## Contributing

Songs are the best contribution. [Paste yours here](https://github.com/7h30th3r0n3/tunesmith/issues/new?template=song.yml), or open a pull request that adds a `.tune` file to `examples/`. The tests check that it renders cleanly. New sounds are welcome too: each one is a few lines in `synthNote` or `SFX`.
