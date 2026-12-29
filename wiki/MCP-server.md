# MCP server

```
npx -y github:7h30th3r0n3/tunesmith mcp
```

It speaks MCP over standard input and output, and it runs on your machine. It needs no key. The only network call it ever makes is to fetch a recorded instrument from this project's GitHub repository, the first time a song uses one. Setup for each client is on [Install](Install.md).

## Tools

| Tool | Arguments | Returns |
|---|---|---|
| `tunesmith_spec` | none | the language on one page |
| `tunesmith_score` | `video`, optional `path`, `mood`, `cuts`, `tune`, `force` | the cuts, the report and two new files. See [Music for a video](Music-for-video.md) |
| `tunesmith_render` | `text`, and `path` to save a file | the [report](The-report.md) and a link that plays the song in a browser. The song is inside the link, nothing is uploaded |
| `tunesmith_sfx` | `name`, `path`, optional `pitch` and `len` | the report |

The ending of `path` picks the format, as on the command line. Without `path`, `tunesmith_render` only reports, which is a cheap way to check a draft.

A mistake in the song comes back as a tool error with the line and the fix, so the agent can correct itself:

```
line 7: "kik" is not a voice or a command
  fix: did you mean "kick"?
```

The server writes files where the agent asks, with your permissions, and replaces a file that already exists. Most clients ask you before each call.
