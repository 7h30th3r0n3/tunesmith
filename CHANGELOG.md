# Changelog

## 0.7.0, 29 December 2026
The rest of the twelve-reader review, and a test for each defect it found.
- `score`: `--events 9.2:click,17:logo` puts a sound on a named moment, `--scenes scenes.json` reads scene times from a file, `--stems dir` writes one file per track. Long scores thin out and the tune climbs an octave the third time
- Sound: saturated tracks and `glue` no longer lose their highs, clap and shaker are a little wide
- A song may start with `tunesmith 1`, the version of the language it was written for
- TypeScript types (`tunesmith.d.ts`), a content security policy on the site
- Examples: warehouse, pocket-quest and night-tube now change as they go
- Ten new tests, one per defect found by the review, including one that compares what the documentation counts with what the engine has


After a review by twelve readers with different jobs. Thirteen claims in the documentation were wrong or too strong, and are corrected.
- `tunesmith score --seconds 20 --cuts 4,8,14 -o music.wav`: the soundtrack alone, from scene times, before any video is rendered. Times can be frames (`--fps 30 --cuts 120f`)
- Sound: recorded notes use a better interpolation (fewer false tones in the highs), a note on the very first beat keeps its attack, kicks have an audible click, hats and cymbals are no longer dead centre, the snare's lower microphone is in phase, the reverb uses Dattorro's diffuser lengths
- `score`: checks the encoded file and lowers it if AAC pushed peaks over the limit, no longer treats room noise as a voice, opens long intros with a build, ends sections on a drum fill. `epic` plays in the horn's real range
- The report says when a written melody is buried, and that levels are relative. Chords `13`, `7#9`, `7b9`, `m11`
- For companies: `TUNESMITH_ROOT` keeps the MCP server inside one folder, existing files are kept unless `force` is given, `TUNESMITH_STORE` points to your own mirror of the instruments, `TUNESMITH_OFFLINE=1` forbids fetching. `SECURITY.md`, `CREDITS.md`, GitHub actions pinned by commit
- About 15% faster

## 0.5.1, 29 December 2026
- Peaks are now measured and limited as true peaks, between samples too: -1 dB, or -2 dB for masters louder than -14 LUFS, as streaming services ask

## 0.5.0, 29 December 2026
- A recorded drum kit (kick, snare, rimshot, side stick, hats, toms, ride, crash) with up to five loudness layers and four takes, an electric bass and an electric guitar, all public domain
- `reese` bass, `wobble=` on filters, `punch` (parallel drum bus), staccato (`C5.`)
- The mix: the kick ducks the lows of other tracks more than their highs, bass is kept in the middle, distortion no longer aliases, a soft clip sits before the limiter
- Three new examples: drum and bass, ragga jungle, techno
- `tunesmith score` uses the recorded kit and electric bass

## 0.4.0, 29 December 2026
- 18 recorded instruments and 11 recorded drums from public domain libraries, fetched on first use
- Playing rules from published research: phrase swells, accents, legato, measured swing, `ritard`. See [Research](wiki/Research.md)
- `bass808` with slides, hat rolls, `drive`, `tune`, section filter sweeps, `space`, `glue`, `vinyl`, dynamics marks
- The report flags parts outside the range of the real instrument and muddy intervals in the bass
- Older songs sound slightly different. `human 0` gives the exact grid

## 0.3.0, 29 December 2026
- `tunesmith score video.mp4` gives a silent video a soundtrack that hits its cuts
- The site lights up the text of a song as it plays
- Every render gives a link that opens the song in a browser
- `loop on`, `swing .3 8`, `skip`
- Fixed: a hostile shared song could freeze the browser, and an output path could be a network address

## 0.2.1, 29 December 2026
- Desktop bundle (`.mcpb`), entry in the official MCP registry, automatic replies to shared songs

## 0.2.0, 29 December 2026
- MCP server, Claude Code plugin, agent skill, wiki, new site

## 0.1.0, 29 December 2026
- First release: the language, 21 synthesized sounds, 16 sound effects, the report, WAV, MP3, MIDI and MP4 output
