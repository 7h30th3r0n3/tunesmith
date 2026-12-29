// Turns wiki/*.md into static pages, and writes llms.txt, llms-full.txt and sitemap.xml.
// Usage: node tools/build-site.mjs          writes the files
//        node tools/build-site.mjs --check  fails if they are out of date
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SPEC } from '../tunesmith.mjs';
import { PAGES } from './pages.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), SITE = 'https://7h30th3r0n3.github.io/tunesmith/', REPO = 'https://github.com/7h30th3r0n3/tunesmith';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = s => s.split(/(`[^`]+`)/).map(p => p[0] === '`' && p.length > 1 ? `<code>${esc(p.slice(1, -1))}</code>`
  : esc(p).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${u.replace(/^([\w-]+)\.md/, (m, n) => (n === 'Home' ? './' : `${n}.html`))}">${t}</a>`).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')).join('');
export function html(md) {
  const L = md.split('\n'), out = []; let i = 0;
  const id = t => t.toLowerCase().replace(/[^\w ]/g, '').trim().replace(/ +/g, '-');
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) {
      const lang = l.slice(3), b = []; i++; while (!L[i].startsWith('```')) b.push(L[i++]); i++;
      const code = esc(b.join('\n'));
      out.push(lang === 'tune' ? `<div class="tune"><pre tabindex="0">${code}</pre><div class="bar"><button>Play</button><a class="btn" href="../">Edit this song</a><span class="msg" role="status"></span></div></div>` : `<div class="copy"><pre>${code}</pre><button>Copy</button></div>`); continue;
    }
    const h = /^(#{1,3}) (.*)/.exec(l); if (h) { out.push(`<h${h[1].length} id="${id(h[2])}">${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (l.startsWith('|')) {
      const rows = []; while (L[i]?.startsWith('|')) rows.push(L[i++].slice(1, -1).match(/(?:`[^`]*`|[^|`])*(?:\||$)/g).map(c => c.replace(/\|$/, '').trim()).slice(0, rows[0]?.length ?? -1));
      out.push(`<table><thead><tr>${rows[0].map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    if (l.startsWith('- ')) { const b = []; while (L[i]?.startsWith('- ')) b.push(`<li>${inline(L[i++].slice(2))}</li>`); out.push(`<ul>${b.join('')}</ul>`); continue; }
    if (l.startsWith('> ')) { const b = []; while (L[i]?.startsWith('> ')) b.push(L[i++].slice(2)); out.push(`<blockquote><p>${inline(b.join(' '))}</p></blockquote>`); continue; }
    const b = []; while (L[i]?.trim() && !/^(#|```|\||- |> )/.test(L[i])) b.push(L[i++]); out.push(`<p>${inline(b.join(' '))}</p>`);
  }
  return out.join('\n');
}
const label = p => (p === 'Home' ? 'Overview' : p.replace(/-/g, ' '));
const src = p => readFileSync(`${root}wiki/${p}.md`, 'utf8').replace(/\r/g, '');
const first = md => (md.split('\n').slice(1).find(l => l.trim() && !/^[#`|>-]/.test(l)) || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`/g, '');
const files = {};
for (const p of PAGES) {
  const md = src(p), file = p === 'Home' ? 'index' : p, title = p === 'Home' ? 'tunesmith wiki' : `${/^# (.*)/.exec(md)[1]} - tunesmith wiki`;
  files[`wiki/${file}.html`] = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'self\' https://raw.githubusercontent.com; media-src \'self\' blob:; img-src \'self\' data:; style-src \'self\' \'unsafe-inline\'; worker-src \'self\'; object-src \'none\'; base-uri \'self\'">
<title>${esc(title)}</title>
<meta name="description" content="${esc(first(md))}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="${SITE}docs/card.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}wiki/${file === 'index' ? '' : `${file}.html`}">
<link rel="alternate" type="text/markdown" href="${p}.md">
<link rel="icon" href="../docs/icon.svg">
<link rel="stylesheet" href="../site.css">
<header class="top"><div><b><a href="../">tunesmith</a></b><nav><a href="../#play">Play</a><a href="./">Wiki</a><a class="star" href="${REPO}">Star on GitHub</a></nav></div></header>
<div class="wrap docs">
<aside><nav aria-label="Wiki pages">${PAGES.map(q => `<a href="${q === 'Home' ? './' : `${q}.html`}"${q === p ? ' aria-current="page"' : ''}>${label(q)}</a>`).join('')}</nav></aside>
<main>
${html(md)}
</main>
</div>
<footer><div class="wrap"><a href="${REPO}/edit/main/wiki/${p}.md">Edit this page</a><a href="${p}.md">Read as Markdown</a><a href="${REPO}/issues">Report a problem</a></div></footer>
<script type="module" src="wiki.js"></script>
</html>
`;
}
files['llms.txt'] = `# tunesmith

> Soundtracks for videos made by AI agents, and music and sounds for anything else. One command scores a silent video on its cuts. Or write a short text file and get finished audio (WAV, MP3, MIDI, MP4) and a report on what you cannot hear. One JavaScript file, no dependencies, no API key, MIT.

To score a silent video: \`npx -y github:7h30th3r0n3/tunesmith score video.mp4\`.

To write music yourself, run \`npx -y github:7h30th3r0n3/tunesmith spec\` to read the whole language, then \`npx -y github:7h30th3r0n3/tunesmith song.tune -o song.wav\`. As an MCP server: \`npx -y github:7h30th3r0n3/tunesmith mcp\`.

## Docs

${PAGES.map(p => `- [${label(p)}](${SITE}wiki/${p}.md): ${first(src(p))}`).join('\n')}

## Optional

- [Everything in one file](${SITE}llms-full.txt): the language and all pages above
- [Source](${REPO})
`;
const rows = (dir, md) => PAGES.map(p => `- [${label(p)}](${dir}${p}.md): ${first(md(p))}`).join('\n');
files['wiki/README.md'] = `# Documentation\n\n**[Open it with a Play button on every song](${SITE}wiki/)**, or read it here:\n\n${rows('', src)}\n`;
files['llms-full.txt'] = `${SPEC}\n\n${PAGES.map(src).join('\n\n')}`;
files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...PAGES.map(p => (p === 'Home' ? 'wiki/' : `wiki/${p}.html`))].map(u => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`;
const check = process.argv.includes('--check'), old = [];
for (const [f, t] of Object.entries(files)) {
  const now = existsSync(root + f) ? readFileSync(root + f, 'utf8').replace(/\r/g, '') : null;
  if (now !== t) { old.push(f); if (!check) writeFileSync(root + f, t); }
}
if (check && old.length) { console.error(`out of date: ${old.join(', ')}\nrun: node tools/build-site.mjs`); process.exit(1); }
console.log(check ? 'site is up to date' : `wrote ${old.length} files`);
