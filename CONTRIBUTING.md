# Contributing

The engine is one file, `tunesmith.mjs`, with no dependencies. Keep it that way.

## Set up

```
git clone --single-branch https://github.com/7h30th3r0n3/tunesmith
cd tunesmith
node --test
```

`--single-branch` skips the 100 MB of recorded instruments, which live on the `instruments-1` branch. The tests fetch the few they need. Some tests need ffmpeg and are skipped without it.

The site is checked in a real browser by `python tools/browser-check.py OUT_DIR URL`, which needs Playwright and Chrome. It is not part of `node --test`.

## What helps most

1. **Songs.** Add a `.tune` file to `examples/`, or [paste one in an issue](https://github.com/7h30th3r0n3/tunesmith/issues/new?template=song.yml). The tests check that it renders with a clean report.
2. **Ears.** Most of this code was written by an AI assistant that cannot hear. If something sounds wrong, say which song, which second and what you hear.
3. **Sources.** Settings come from published measurements, listed in [Research](wiki/Research.md). A change to a default needs a source, or a listening test.

## Rules of the house

- After changing `wiki/*.md` or the language page in the engine: `node tools/build-site.mjs`
- After changing the engine or an example: `node tools/build-audio.mjs`, which needs ffmpeg
- A mistake in a song must give an error with the line and a fix. A silent wrong result is a bug
- New sounds: a synthesized one is a few lines in `synthNote`. A recorded one goes through `tools/build-instruments.py` and must come from a CC0 source
