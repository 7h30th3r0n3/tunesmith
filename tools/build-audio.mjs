// Renders the MP3 files the site plays at once: every example and every sound effect. Needs ffmpeg.
// Run it after a change to the engine or the examples: node tools/build-audio.mjs
import { execFileSync } from 'node:child_process';
import { readdirSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { render, prepare, wav, SFX } from '../tunesmith.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'docs/audio'), tmp = mkdtempSync(join(tmpdir(), 'tune-')); mkdirSync(out, { recursive: true });
const write = async (name, text, rate) => { await prepare(text); const o = render(text), w = join(tmp, 'a.wav'); writeFileSync(w, wav(o.L, o.R)); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-b:a', rate, join(out, `${name}.mp3`)]); };
for (const f of readdirSync(join(root, 'examples'))) await write(f.replace('.tune', ''), readFileSync(join(root, 'examples', f), 'utf8'), '112k');
for (const name of Object.keys(SFX)) await write(`sfx-${name}`, `loudness -18\ncue ${{ riser: SFX.riser.d, whoosh: .35, swipe: .11 }[name] || 0} ${name}`, '96k');
rmSync(tmp, { recursive: true });
