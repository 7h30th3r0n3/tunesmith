# Security

## Reporting

Open a [private security advisory](https://github.com/7h30th3r0n3/tunesmith/security/advisories/new). Please do not open a public issue for something that can be exploited.

## What tunesmith touches

- **Network.** One kind of request only: fetching a recorded instrument, the first time a song uses it. Each file is checked against a SHA-256 written in the code. `TUNESMITH_STORE` points to your own mirror, `TUNESMITH_OFFLINE=1` forbids fetching, and `--synth` avoids recorded instruments.
- **Files.** The command line writes where you tell it. The MCP server writes where the agent tells it, with your permissions: set `TUNESMITH_ROOT` to keep it inside one folder. It does not replace an existing file unless `force` is given.
- **Other programs.** `ffmpeg` and `ffprobe`, for compressed audio and video. Paths are passed as plain local files.
- **The website.** Songs are rendered in your browser. A shared link holds the song after `#`, which browsers do not send to a server.

## Limits against hostile songs

A song stops at 1,000 sections, 50,000 notes and 15 minutes (5 in the browser). A shared link stops at 100,000 characters.

## Versions

Only the latest release gets fixes. The sound of a song can change between versions: pin a version if you need the same audio again.
