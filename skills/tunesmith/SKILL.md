---
name: tunesmith
description: Compose real music and sound effects as short text files and render them to WAV, MP3, MIDI or video. Use when the user wants a song, background music, a soundtrack or sound effects for a video, a game or an app, or a jingle, without samples, an audio model or an API key.
---

# tunesmith

Run it with `npx -y github:7h30th3r0n3/tunesmith`, or `node tunesmith.mjs` if the file is nearby. Needs Node 20 or later, and Git for `npx`. MP3 and MP4 also need ffmpeg.

1. Run `tunesmith spec` once. It is the whole language on one page.
2. Write a `.tune` file. Start with chords, bass and drums, then one melody.
3. Render it: `tunesmith song.tune -o song.wav`.
4. Read `check` in the report. You cannot hear the result, so this is your ear. Fix what it says and render again. Two or three rounds are normal.
5. Give the user the audio file and the `.tune` file, and say in one line what you made. Do not claim that you listened to it.

For a video, set `length` to its duration and put a `cue` on each cut or movement. Choose a bpm so that a bar falls on the main cut: seconds per bar = 240 / bpm in 4/4.

Write original melodies. If the user asks for a known song or a living artist's style, keep the mood, tempo and instruments, and write your own tune.
