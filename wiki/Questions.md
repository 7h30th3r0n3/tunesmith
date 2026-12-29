# Questions

## Is it an AI model?

No. It is a synthesizer that reads text. Your agent does the composing. The engine calculates the sound, and the same text gives the same audio on the same version of Node.

## Why not use a music model?

Use one if you want vocals or a finished pop song. Use tunesmith when you want to change one note and keep the rest, hit an exact time, keep the music in git, work offline, or have a sound in a second or two.

## Who owns the music?

You do. The code is MIT and there are no samples inside. If your agent copies a known melody, that melody still belongs to its author, so ask for original ones.

## Can it sing? Can it sound like a real orchestra?

No, and no. Export MIDI with `-o song.mid` and open it in a music program with better instruments.

## Can I use my own samples?

Not today. If you need it, [say so](https://github.com/7h30th3r0n3/tunesmith/issues).

## My agent writes boring music. What helps?

Tell it a mood, a tempo and a use, not only a genre: "calm, 80 bpm, under a voice-over". Ask for a melody with rests, and for a second section. Then tell it what you hear: "the bass is too busy".

## Does the website send my music anywhere?

No. The song is rendered in your browser. A shared link holds the song in the part after `#`, which browsers do not send to the server.

## How is a new sound added?

It is a few lines in `synthNote` or `SFX`, in [tunesmith.mjs](https://github.com/7h30th3r0n3/tunesmith/blob/main/tunesmith.mjs). Open a pull request with a short song that uses it.
