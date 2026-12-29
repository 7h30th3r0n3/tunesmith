# Changelog

## 0.5.1, 29 December 2026
- Peaks are now measured and limited as true peaks, between samples too: -1 dB, or -2 dB for masters louder than -14 LUFS, as streaming services ask

## 0.5.0, 29 December 2026
- A recorded drum kit (kick, snare, rimshot, side stick, hats, toms, ride, crash) with up to five loudness layers and four takes, an electric bass and an electric guitar, all public domain
- `reese` bass, `wobble=` on filters, `punch` (parallel drum bus), staccato (`C5.`)
- The mix: the kick ducks the lows of other tracks more than their highs, bass is kept in the middle, distortion no longer aliases, a soft clip sits before the limiter
- Three new examples: drum and bass, ragga jungle, techno
- `tunesmith score` uses the recorded kit and electric bass

## 0.4.0, 29 December 2026
- 19 recorded instruments and 11 recorded drums from public domain libraries, fetched on first use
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
