# Install

You need Node 20 or later, and Git, because `npx` fetches the package from GitHub. MP3, M4A, OGG, FLAC and MP4 also need ffmpeg. WAV and MIDI need nothing else.

## Any agent that runs commands

Paste this into the chat:

> Run `npx -y github:7h30th3r0n3/tunesmith spec`, then write me a 20 second upbeat track and save it as music.wav.

There is nothing else to set up. The `spec` command prints the whole language, about one page.

## As a skill

The skill tells your agent when to use tunesmith, so you can ask for "music for this video" without naming it.

```
npx skills add 7h30th3r0n3/tunesmith
```

## Claude Code

As a plugin, with the skill and the MCP server together:

```
/plugin marketplace add 7h30th3r0n3/tunesmith
/plugin install tunesmith@tunesmith
```

Or the MCP server alone:

```
claude mcp add tunesmith -- npx -y github:7h30th3r0n3/tunesmith mcp
```

## Codex

```
codex mcp add tunesmith -- npx -y github:7h30th3r0n3/tunesmith mcp
```

## Claude Desktop, in one click

Download [tunesmith.mcpb](https://github.com/7h30th3r0n3/tunesmith/releases/latest/download/tunesmith.mcpb) and open it with Claude Desktop.

## Cursor, Claude Desktop and other MCP clients

Add this to the client's MCP settings:

```json
{
  "mcpServers": {
    "tunesmith": {
      "command": "npx",
      "args": ["-y", "github:7h30th3r0n3/tunesmith", "mcp"]
    }
  }
}
```

## Without npm

The engine is one file. Download [tunesmith.mjs](https://raw.githubusercontent.com/7h30th3r0n3/tunesmith/main/tunesmith.mjs) and run it:

```
node tunesmith.mjs song.tune -o song.wav
```

## Without installing anything

Use the [playground](https://7h30th3r0n3.github.io/tunesmith/#play). It runs in your browser, and nothing you write is sent to a server.
