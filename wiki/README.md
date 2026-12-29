# Documentation

**[Open it with a Play button on every song](https://7h30th3r0n3.github.io/tunesmith/wiki/)**, or read it here:

- [Overview](Home.md): tunesmith turns a short text file into finished audio. You can write that text by hand, but it was made for AI agents: they are good at text and they have no ears.
- [Install](Install.md): You need Node 20 or later, and Git, because npx fetches the package from GitHub. MP3, M4A, OGG, FLAC and MP4 also need ffmpeg. WAV and MIDI need nothing else.
- [Your first song](Your-first-song.md): Five steps. Each block is a complete song: press Play at every step to hear what changed.
- [Language](Language.md): A .tune file has settings, then sections, then play. One command per line. // starts a comment. Spaces at the start of a line are optional.
- [Sounds](Sounds.md): Two families. 23 sounds are made by calculation and live inside the one file. 20 instruments and 22 drums are real recordings, fetched the first time a song uses them.
- [Sound effects](Sound-effects.md): 16 effects for video, games and apps. Use them in a song with cue, or save one to a file.
- [Music for video](Music-for-video.md): One command gives a silent video a soundtrack:
- [Games and apps](Games-and-apps.md): Each one is a small file you can ship. pitch is in semitones and len stretches it.
- [Recipes](Recipes.md): Complete songs to copy, play and change. More of them are in examples.
- [The report](The-report.md): An agent cannot hear what it made. So every render measures the audio and says what stands out:
- [MCP server](MCP-server.md): npx -y github:7h30th3r0n3/tunesmith mcp
- [JavaScript API](JavaScript-API.md): The engine is one ES module with no dependencies. It works in Node 20 or later and in current browsers.
- [Research](Research.md): What makes rendered music sound programmed, and what tunesmith does about it. Most settings below come from a published measurement or a documented practice, and each one names its source. A few are choices with no source: they are listed at the end. Where studies disagree, this page says so.
- [Questions](Questions.md): No. It is a synthesizer that reads text. Your agent does the composing. The engine calculates the sound, and the same text gives the same audio on the same version of Node.
