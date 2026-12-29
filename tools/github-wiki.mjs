// Copies wiki/*.md into a checkout of the GitHub wiki. Usage: node tools/github-wiki.mjs path/to/tunesmith.wiki
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from './pages.mjs';
const from = fileURLToPath(new URL('../wiki/', import.meta.url)), to = process.argv[2], SITE = 'https://7h30th3r0n3.github.io/tunesmith/wiki/';
if (!to) { console.error('give the folder of the wiki checkout'); process.exit(1); }
const name = p => (p === 'Home' ? 'Overview' : p.replace(/-/g, ' '));
for (const p of PAGES) {
  const md = readFileSync(join(from, `${p}.md`), 'utf8').replace(/\r/g, ''), url = SITE + (p === 'Home' ? '' : `${p}.html`);
  writeFileSync(join(to, `${p}.md`), `${md.replace(/^# .*\n+/, '').replace(/\]\(([\w-]+)\.md(#[\w-]+)?\)/g, ']($1$2)').replace(/^```tune$/gm, '```text')}\n---\n[▶ Open this page with a Play button on every song](${url})\n`);
}
writeFileSync(join(to, '_Sidebar.md'), `**tunesmith**\n\n${PAGES.map(p => `- [${name(p)}](${p})`).join('\n')}\n\n[Play in your browser](https://7h30th3r0n3.github.io/tunesmith/)\n`);
writeFileSync(join(to, '_Footer.md'), 'These pages are copied from the [wiki folder](https://github.com/7h30th3r0n3/tunesmith/tree/main/wiki). Edit them there: changes made here are overwritten.\n');
