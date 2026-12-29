// Reads a "Share a song" issue, renders it, and writes a reply. Run by .github/workflows/song.yml
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { parse, schedule, render, prepare, formatReport } from '../tunesmith.mjs';
export async function reply(body) {
  const m = /```(?:text)?\r?\n([\s\S]*?)```/.exec(body || ''), text = m && m[1].replace(/\r/g, '').trim();
  if (!text) return 'I could not find a song in this issue. Paste the `.tune` text into the first box of the form, then edit the issue.';
  if (text.length > 20000) return 'This song is over 20,000 characters, which is more than this check can take. A person will look at it.';
  const link = `https://7h30th3r0n3.github.io/tunesmith/#s=${deflateRawSync(text).toString('base64url')}`;
  let out;
  try {
    const song = parse(text), s = Math.max(song.length ?? 0, schedule(song).end, ...song.cues.map(c => c.t));
    if (s > 300) return `This song lasts ${Math.round(s)} seconds. The automatic check stops at 300, so a person will look at it.`;
    await prepare(song); out = formatReport(render(song).report);
  } catch (e) { out = null; return `This does not render yet:\n\n\`\`\`text\n${e.message.replace(/`/g, "'")}\n\`\`\`\n\n[Fix it in the playground](${link}), then edit the issue.`; }
  return `It renders. **[Press Play](${link})**\n\n\`\`\`text\n${out.replace(/`/g, "'")}\n\`\`\`\n\nThis is an automatic reply. A person decides what goes into \`examples/\`.`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  writeFileSync('reply.md', await reply(issue.body));
}
