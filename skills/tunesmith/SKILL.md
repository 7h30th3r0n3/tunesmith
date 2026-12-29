---
name: tunesmith
description: Compose real music and sound effects as short text files and render them to WAV, MP3, MIDI or video. Use when the user has a silent video that needs a soundtrack, or wants a song, background music, a soundtrack or sound effects for a video, a game or an app, or a jingle. It plays recorded public domain instruments and synthesized ones, with no audio model and no API key.
---

# tunesmith

Run it with `npx -y github:7h30th3r0n3/tunesmith`, or `node tunesmith.mjs` if the file is nearby. Needs Node 20 or later, and Git for `npx`. MP3 and MP4 also need ffmpeg.

For a silent video, start with `tunesmith score video.mp4 --mood upbeat` (or calm, dark, playful, epic). It finds the cuts, writes the music and saves `video-scored.mp4` with `video-scored.tune`. If you know the cut times, pass them: `--cuts 4,8,14`. If the video is not rendered yet (Remotion, HyperFrames), score from the scene times alone: `tunesmith score --seconds 20 --cuts 4,8,14 -o music.wav`, or in frames with `--fps 30 --cuts 120f,240f`. Then make the `.tune` your own, and run `tunesmith score video.mp4 --tune video-scored.tune --force`. It needs ffmpeg.

For anything else:

1. Run `tunesmith spec` once. It is the whole language on one page.
   Prefer the recorded instruments for anything exposed (grand, upright, violins, cellos, horns, sax, upbass, ebass, eguitar) and the recorded kit for drums (kitkick, kitsnare, kithat). For techno and drum and bass use reese or bass808, `punch .5` and `glue .5`. Each is fetched once, 1 to 13 MB. Write dynamics (`p`, `mf`, `f`) into melodies.
2. Write a `.tune` file. Start with chords, bass and drums, then one melody.
3. Render it: `tunesmith song.tune -o song.wav`.
4. Read `check` in the report. You cannot hear the result, so this is your ear. Fix what it says and render again. Two or three rounds are normal.
5. Give the user the audio file and the `.tune` file, and say in one line what you made. Do not claim that you listened to it. If recorded instruments were fetched, say so once. Also give the `listen and edit` link from the output: it opens the song in a browser, ready to play and change. Anyone with that link can read the song, so leave it out if the project is private.

To score a video by hand, set `length` to its duration and put a `cue` on each cut or movement. Choose a bpm so that a bar falls on the main cut: seconds per bar = 240 / bpm in 4/4. `skip` starts the song a little later, to move a bar onto a cut. For a game loop, add `loop on`.

Write original melodies. If the user asks for a known song or a living artist's style, keep the mood, tempo and instruments, and write your own tune.
