import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, parse, schedule, midi, wav, lufs, noteToMidi, parseChord, VOICES, SFX, SR, SPEC, VERSION, TuneError, MOODS, compose, score, playLink, prepare, addInstrument, FILES, DRUMS } from '../tunesmith.mjs';
import { inflateRawSync } from 'node:zlib';
import { reply } from '../tools/song-bot.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const one = body => `bpm 120\nkey C major\nsection a 2\n${body}\nplay a`;
const fails = (text, re) => assert.throws(() => render(text), e => e instanceof TuneError && re.test(e.message));

test('notes and chords', () => {
  assert.equal(noteToMidi('A4'), 69); assert.equal(noteToMidi('Bb3'), 58); assert.equal(noteToMidi('H2'), null);
  assert.deepEqual(parseChord('C/E').bass, 4); assert.equal(parseChord('Cwat'), null);
});
test('timing: a note lands on its beat', () => {
  const s = schedule(parse(one('lead -:1 C5:1 -:2 | -:4')));
  assert.equal(s.tracks.lead[0].t, .5); assert.equal(s.tracks.lead[0].midi, 72);
});
test('swing delays the off sixteenth only', () => {
  const s = schedule(parse('bpm 60\nswing .5\nsection a 1\nhat xx..............'));
  assert.deepEqual(s.tracks.hat.map(e => e.t), [0, .375]);
});
test('A4 really is 440 Hz', () => {
  const { stems } = render(one('piano A4:4'), { stems: true }), x = stems.piano[0];
  const power = f => { let a = 0, b = 0; for (let i = 0; i < SR; i++) { a += x[i] * Math.cos(2 * Math.PI * f * i / SR); b += x[i] * Math.sin(2 * Math.PI * f * i / SR); } return a * a + b * b; };
  assert.ok(power(440) > 20 * power(415.3)); assert.ok(power(440) > 20 * power(466.2));
});
test('loudness meter: a 997 Hz sine at -23 dBFS stereo reads -23 LUFS', () => {
  const x = Float32Array.from({ length: SR * 5 }, (_, i) => 10 ** (-23 / 20) * Math.sin(2 * Math.PI * 997 * i / SR));
  assert.ok(Math.abs(lufs(x, x) + 23) < .1);
});
test('same text, same bytes. Another seed, other bytes', () => {
  const t = one('piano C4:1 E4:1 G4:2'), a = render(t), b = render(t), c = render(`seed 2\n${t}`);
  assert.deepEqual(wav(a.L, a.R), wav(b.L, b.R)); assert.notDeepEqual(wav(a.L, a.R), wav(c.L, c.R));
});
test('every sound is finite and audible', async () => {
  for (const v of Object.keys(VOICES)) {
    const text = one(`${v} ${DRUMS.has(VOICES[v].kind) ? 'x...' : 'C3:4'}`); await prepare(text); const o = render(text);
    assert.ok(o.L.every(Number.isFinite), v); assert.ok(o.report.loudness_lufs > -24, `${v} ${o.report.loudness_lufs}`);
  }
  for (const s of Object.keys(SFX)) { const o = render(`cue 2 ${s}`); assert.ok(o.L.every(Number.isFinite), s); assert.ok(o.report.peak_db > -30, s); }
});
test('a riser ends at its cue time', () => {
  const { L } = render('length 4\ncue 3 riser'), e = (a, b) => { let s = 0; for (let i = a * SR; i < b * SR; i++) s += L[i] ** 2; return s; };
  assert.ok(e(2, 3) > 20 * e(3.2, 4)); assert.ok(e(0, .9) < 1e-3);
});
test('errors give the line and the fix', () => {
  fails('section a 1\nkik x...', /line 2: "kik".*\n.*did you mean "kick"/s);
  fails(one('hold C'), /not a voice/); fails(one('keys hold'), /has none\n.*chords/s);
  fails(one('lead C5:1 D5:1 E5:1 | C5:4'), /has 3 beats, not 4/); fails(one('lead C5:12'), /12 beats, but section "a" is 8/);
  fails(one('chords Cwat'), /unknown chord/); fails(one('kick x..y'), /bad rhythm/); fails('key H minor', /unknown key/);
  fails('bpm fast', /bpm must be a number/); fails('', /nothing to play/); fails('cue 1 wosh', /whoosh/); fails('voice kick = lead', /built-in/);
  fails('voice x = lead gain=', /gain must be/); fails('play a', /no section/);
});
test('the report hears problems', () => {
  const has = (t, re) => assert.ok(render(t).report.check.some(x => re.test(x)), String(re));
  has(one('lead F#5:4'), /outside C major/); has(one('sub C1:4\nbell gainless').replace('bell gainless', 'kick x...'), /under 200 Hz/);
  has(`voice quiet = bell gain=-60\n${one('piano C4:4\nquiet C6:4')}`, /inaudible/);
});
test('every example hits its loudness, never clips and has a clean report', async () => {
  for (const f of readdirSync(join(root, 'examples')).filter(f => f.endsWith('.tune'))) {
    const text = readFileSync(join(root, 'examples', f), 'utf8'); await prepare(text); const o = render(text), r = o.report;
    assert.ok(Math.abs(r.loudness_lufs - o.song.loudness) < 1, `${f} ${r.loudness_lufs}`); assert.ok(r.peak_db <= -1, `${f} ${r.peak_db}`); assert.deepEqual(r.check, [], f);
  }
});
test('the song in the spec works', () => {
  const t = SPEC.split('\n').slice(2).join('\n').split('\nDRUMS')[0].replace('play verse chorus versex2', 'play versex2').replace(/^ {2}/gm, '');
  assert.equal(render(t).sch.marks.length, 2);
});
test('midi file is well formed', () => {
  const song = parse(one('lead C5:1 D5:1 -:2\nkick x...')), m = midi(song, schedule(song)), v = new DataView(m.buffer); let p = 14, n = 0;
  while (p < m.length) { assert.equal(String.fromCharCode(...m.slice(p, p + 4)), 'MTrk'); p += 8 + v.getUint32(p + 4); n++; }
  assert.equal(p, m.length); assert.equal(n, v.getUint16(10));
});
test('command line', () => {
  const d = mkdtempSync(join(tmpdir(), 'tune-')), cli = join(root, 'tunesmith.mjs'), run = (...a) => execFileSync('node', [cli, ...a], { encoding: 'utf8' });
  try {
    const out = join(d, 'w.wav'); assert.match(run('sfx', 'riser', 'len=.5', '-o', out), /wrote/); assert.equal(readFileSync(out).toString('latin1', 0, 4), 'RIFF');
    assert.equal(JSON.parse(run('sfx', 'pop', '--json')).title, 'pop'); assert.match(run('spec'), /DRUMS/);
    const bad = spawnSync('node', [cli, 'sfx', 'nope'], { encoding: 'utf8' }); assert.equal(bad.status, 1); assert.match(bad.stderr, /unknown sound effect/); assert.doesNotMatch(bad.stderr, /at .*mjs/);
    if (spawnSync('ffmpeg', ['-version']).status === 0) { const v = join(d, 'v.mp4'); run('sfx', 'success', '-o', v, '--size', '320x180'); assert.ok(existsSync(v)); }
  } finally { rmSync(d, { recursive: true, force: true }); }
});
test('MCP server answers, renders and reports errors', () => {
  const d = mkdtempSync(join(tmpdir(), 'tune-')), f = join(d, 'a.wav'), q = (id, method, params) => JSON.stringify({ jsonrpc: '2.0', id, method, params });
  try {
    const input = [q(1, 'initialize', { protocolVersion: '2025-06-18' }), JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }), q(2, 'tools/list'),
      q(3, 'tools/call', { name: 'tunesmith_render', arguments: { text: 'section a 1\nkick x...', path: f } }), q(4, 'tools/call', { name: 'tunesmith_render', arguments: { text: 'section a 1\nkik x...' } }),
      q(5, 'tools/call', { name: 'tunesmith_sfx', arguments: { name: 'pop', path: f, pitch: 3, force: true } }), q(6, 'nope'), 'junk'].join('\n');
    const r = spawnSync('node', [join(root, 'tunesmith.mjs'), 'mcp'], { input, encoding: 'utf8' }), m = r.stdout.trim().split('\n').map(JSON.parse);
    assert.deepEqual(m.map(x => x.id), [1, 2, 3, 4, 5, 6, null]); assert.equal(m[1].result.tools.length, 4); assert.match(m[2].result.content[0].text, /wrote/); assert.ok(existsSync(f));
    assert.equal(m[3].result.isError, true); assert.match(m[3].result.content[0].text, /did you mean "kick"/); assert.equal(m[4].result.isError, false); assert.equal(m[5].error.code, -32601);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
test('every song in the wiki renders, and every link leads somewhere', async () => {
  const dir = join(root, 'wiki'), pages = readdirSync(dir).filter(f => f.endsWith('.md'));
  for (const f of pages) {
    const md = readFileSync(join(dir, f), 'utf8').replace(/\r/g, '');
    for (const [, song] of md.matchAll(/```tune\n([\s\S]*?)```/g)) { await prepare(song); assert.doesNotThrow(() => render(song), `${f}\n${song}`); }
    for (const [, to] of md.matchAll(/\]\(([\w-]+\.md)\)/g)) assert.ok(pages.includes(to), `${f} links to ${to}`);
  }
});
test('the generated site is up to date', () => {
  const r = spawnSync('node', [join(root, 'tools/build-site.mjs'), '--check'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
});
test('the song bot answers good, broken, missing and very long songs', async () => {
  const box = t => `### The .tune text\n\n\`\`\`text\n${t}\n\`\`\`\n`;
  assert.match(await reply(box('section a 1\nkick x...')), /It renders.*#s=[\w-]+\)/); assert.match(await reply(box('section a 1\nkik x...')), /did you mean "kick"/);
  assert.match(await reply('hello'), /could not find/); assert.match(await reply(box('bpm 60\nsection a 128\nkick x...')), /stops at 300/); assert.match(await reply(box('cue 0 pop\nlength 900')), /stops at 300/);
});
test('hostile songs stop at once, before any sound is made', () => {
  for (const [t, re] of [['section a 1\nkick x\nplay ax9999999', /1000 sections/], ['section a 1\nlead C5:.0000001', /too short/], ['section a 128\nkick x\nplay ax999', /stay under 900/], ['key C toString', /unknown key/], ['section a 1\nchords CtoString\nkeys hold', /unknown chord/], ['cue 1 constructor', /unknown sound effect/], ['voice x = constructor', /unknown sound/], ['section a 1\nkick x\nplay constructor', /no section/]]) { const a = Date.now(); assert.throws(() => render(t), re); assert.ok(Date.now() - a < 1000, t); }
});
test('files only go to this machine', () => {
  const q = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'tunesmith_sfx', arguments: { name: 'pop', path: 'tcp://127.0.0.1:9/x.mp3' } } });
  assert.match(spawnSync('node', [join(root, 'tunesmith.mjs'), 'mcp'], { input: q, encoding: 'utf8' }).stdout, /not an address/);
});
test('loops are exact, swing moves eighths, and common spellings are understood', () => {
  assert.equal(render('loop on\nbpm 120\nsection a 2\nkick x...\npad C4:8').L.length, 4 * SR);
  const h = schedule(parse('bpm 60\nswing .5 8\nsection a 1\nhat x.x.x.x.x.x.x.x.')).tracks.hat; assert.equal(h[1].t, .75); assert.equal(h[2].t, 1);
  assert.doesNotThrow(() => parse('# a note\ntempo 90\nsection a 1\nchords Amin7\nkeys hold\nlead c5:1? [C5 E5]:1! -:2'));
});
test('a play link holds the whole song', async () => {
  const t = 'title é\nsection a 1\nkick x...', u = await playLink(t); assert.equal(inflateRawSync(Buffer.from(u.split('#s=')[1], 'base64url')).toString(), t);
});
test('every step, note and chord knows where it is written', () => {
  const t = 'section a 2\n  chords Am7 C,G\n  kick  x..x  x...\n  keys stab x...\n  bass root\n  lead  C5:1 [E5 G5]:1 -:2 | A4:4', L = t.split('\n'), s = schedule(parse(t)), at = w => L[w[0] - 1].slice(w[1], w[1] + w[2]);
  for (const e of s.tracks.kick) assert.equal(at(e.src), 'x'); assert.deepEqual([...new Set(s.tracks.lead.map(e => at(e.src)))], ['C5:1', '[E5 G5]:1', 'A4:4']); assert.deepEqual([...new Set(s.tracks.keys.map(e => at(e.by)))], ['Am7', 'C', 'G']);
});
test('every mood opens up on the main cut, at any length', () => {
  for (const mood of Object.keys(MOODS)) for (const [seconds, cuts] of [[15.03, [3.2, 7.133, 11.5]], [61, [5, 21.4, 44]], [2.5, [1]], [8, []], [30, [12]]]) {
    const s = parse(compose({ seconds, cuts, mood })), sch = schedule(s), main = sch.marks.find(m => m.name === 'part1'); assert.ok(sch.end >= seconds - .1, `${mood} ${seconds}`);
    if (cuts.length) assert.ok(cuts.some(c => Math.abs(c - main.t) < .02), `${mood} ${seconds} ${main.t}`);
  }
});
test('scores a silent video on its cuts', { skip: spawnSync('ffmpeg', ['-version']).status !== 0 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'tune-')), v = join(d, 'v.mp4');
  try {
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=320x180:d=2.5[a];color=white:s=320x180:d=3.5[b];[a][b]concat=n=2:v=1', '-r', '30', v]);
    const r = await score(v, { synth: true }); assert.ok(Math.abs(r.cuts[0] - 2.5) < .05 && r.cuts.length === 1, String(r.cuts)); assert.ok(existsSync(join(d, 'v-scored.mp4')) && existsSync(join(d, 'v-scored.tune')));
    const loud = async a => { const f = join(d, 'in.mp4'), o = join(d, 'out.mp4'); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', v, '-f', 'lavfi', '-i', a, '-c:v', 'copy', '-t', '6', f]); const r = await score(f, { out: o, force: true, synth: true }); return [r.sound, r.voice]; };
    assert.deepEqual(await loud('anullsrc=r=48000:cl=stereo'), [false, null]); const [has, level] = await loud('sine=f=440'); assert.equal(has, true); assert.ok(level > -40 && level < -5);
    await assert.rejects(score(v, { synth: true }), /already exists/); await assert.rejects(score(v, { out: v, force: true }), /replace your video/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
const fake = (name, hz = 440) => { // a tiny looped instrument: one second of a sine at 8 kHz
  const rate = 8000, n = rate, h = new TextEncoder().encode(JSON.stringify({ name, rate, frames: n, zones: [{ m: 69 + 12 * Math.log2(hz / 440), l: 0, a: 0, ls: 4000, le: 8000, g: 2, o: 0, n }] })), b = new Uint8Array(4 + h.length + n * 4); new DataView(b.buffer).setUint32(0, h.length, true); b.set(h, 4);
  let last = 0; for (let i = 0; i < n; i++) { const q = Math.round(Math.sin(2 * Math.PI * hz * i / rate) * 16000), d = (q - last) & 65535; last = q; b[4 + h.length + i] = d & 255; b[4 + h.length + 2 * n + i] = d >> 8; }
  addInstrument(name, b); VOICES[name] = { ...VOICES.grand, file: name };
};
test('recorded instruments play in tune, loop past their end and stop on release', () => {
  fake('fake'); const { L } = render('bpm 60\nhuman 0\nvoice x = fake reverb=0 pan=0\nsection a 1\nx A5:3 -:1'), e = (a, b) => { let s = 0; for (let i = a * SR; i < b * SR; i++) s += L[i] ** 2; return s; };
  let z = 0; for (let i = SR + 1; i < 2 * SR; i++) if (L[i - 1] <= 0 && L[i] > 0) z++; assert.ok(Math.abs(z - 880) <= 1, `an octave up should give 880 Hz, got ${z}`);
  assert.ok(e(2, 2.8) > .5 * e(.2, 1), 'still sounding after the recording ended'); assert.ok(e(3.6, 4) < .001 * e(.2, 1), 'silent after the note');
  VOICES.ghost = { ...VOICES.grand, file: 'ghost' }; assert.throws(() => render('section a 1\nghost C4:4'), /not loaded.*prepare/); delete VOICES.ghost; assert.ok(render('section a 2\nvoice x = fake\nx C2:8').report.check.some(c => /recorded from/.test(c)));
});
test('every recorded instrument has a file, and score moods only use sounds that exist', () => {
  for (const [k, v] of Object.entries(VOICES)) if (v.file && v.file !== 'fake') assert.match(FILES[v.file]?.[0] || '', /^[0-9a-f]{64}$/, k);
  for (const mood of Object.keys(MOODS)) for (const synth of [true, false]) assert.doesNotThrow(() => schedule(parse(compose({ seconds: 30, cuts: [8, 20], mood, synth }))), `${mood} ${synth}`);
  assert.ok(!/upright|livecl/.test(compose({ seconds: 20, synth: true })));
});
test('rolls, slides, drive, filters, rooms and feel', () => {
  const s = schedule(parse('bpm 120\nsection a 1\nhat x.3.\nbass808 C1:2 ~Eb1:2')); assert.equal(s.tracks.hat.length, 4 * 4); assert.equal(s.tracks.bass808[1].from, 24);
  const st = schedule(parse('bpm 60\nhuman 0\nsection a 1\nlead C5.:1 D5.!:1 E5:2')).tracks.lead; assert.ok(Math.abs(st[0].dur - .4) < 1e-9 && st[1].vel > st[0].vel && st[2].dur > 1.9);
  const bright = w => { const [L] = render(`bpm 120\nhuman 0\nvoice b = lead cutoff=2500 reverb=0 delay=0${w}\nsection a 1\nb F2:4`, { stems: true }).stems.b, o = []; for (let k = 0; k < 4; k++) for (const at of [.02, .27]) { let hi = 0, all = 0; const a = Math.round((k * .5 + at) * SR); for (let i = 1; i < 4000; i++) { hi += (L[a + i] - L[a + i - 1]) ** 2; all += L[a + i] ** 2; } o.push(hi / all); } return o; };
  const wb = bright(' wobble=1 depth=1'); for (let k = 1; k < 4; k++) assert.ok(wb[2 * k] > 3 * wb[2 * k + 1], `wobble opens on each beat and closes between: ${wb}`);
  fails('section a 1\nkeys ~C4:1', /cannot slide/); fails('section a 1\nkick x.9.', /bad rhythm/); fails('space cave', /unknown space/); fails('section a 1 lowpass=5', /lowpass/);
  const lv = t => { const [L] = render(t, { stems: true }).stems.pad; let hi = 0, all = 0; for (let i = 1; i < L.length; i++) { const d = L[i] - L[i - 1]; hi += d * d; all += L[i] * L[i]; } return hi / all; };
  assert.ok(lv('section a 2 lowpass=300\nchords C\npad hold\nkick x...') < .3 * lv('section a 2\nchords C\npad hold\nkick x...'), 'lowpass removes highs');
  for (const t of ['space church', 'space room', 'glue 1', 'vinyl 1', 'human 0', 'human 1', 'voice bass drive=1 tune=-12']) { const r = render(`${t}\nbpm 120\nsection a 2\nchords Am\nkick x...x...\nbass root x.x.\nkeys hold`).report; assert.ok(Math.abs(r.loudness_lufs + 14) < 1 && r.peak_db <= -1, `${t} ${r.loudness_lufs} ${r.peak_db}`); }
  const t = h => schedule(parse(`human ${h}\nsection a 1\nkick x...`)).tracks.kick[0].t; assert.equal(t(0), t(1)); // the score itself never moves, only the playing
  const on = h => { const [L] = render(`human ${h}\nbpm 120\nsection a 4\nrim x...`, { stems: true }).stems.rim, at = []; for (let k = 0; k < 16; k++) { const a = Math.round(k * .5 * SR); let i = Math.max(0, a - 2400); while (Math.abs(L[i]) < .02) i++; at.push((i - a) / SR * 1000); } const m = at.reduce((x, y) => x + y) / 16; return Math.sqrt(at.reduce((x, y) => x + (y - m) ** 2, 0) / 16); };
  assert.ok(on(0) < .3, `no drift at human 0: ${on(0)}`); const sd = on(.5); assert.ok(sd > 2 && sd < 9, `drift near 5 ms at the default: ${sd}`);
});
test('the MCP server stays in its folder and keeps existing files', () => {
  const d = mkdtempSync(join(tmpdir(), 'tune-')), q = (id, a) => JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'tunesmith_sfx', arguments: { name: 'pop', ...a } } });
  try {
    const r = spawnSync('node', [join(root, 'tunesmith.mjs'), 'mcp'], { input: [q(1, { path: '../out.wav' }), q(2, { path: 'in.wav' }), q(3, { path: 'in.wav' }), q(4, { path: 'in.wav', force: true })].join('\n'), encoding: 'utf8', env: { ...process.env, TUNESMITH_ROOT: d } }), m = r.stdout.trim().split('\n').map(x => JSON.parse(x).result);
    assert.match(m[0].content[0].text, /outside/); assert.equal(m[1].isError, false); assert.match(m[2].content[0].text, /already exists/); assert.equal(m[3].isError, false); assert.ok(existsSync(join(d, 'in.wav')) && !existsSync(join(d, '..', 'out.wav')));
  } finally { rmSync(d, { recursive: true, force: true }); }
});
test('a soundtrack from scene times alone, in seconds or frames', async () => {
  const d = mkdtempSync(join(tmpdir(), 'tune-')), cli = join(root, 'tunesmith.mjs');
  try {
    const r = await score(null, { seconds: 12, cuts: [4, 8], out: join(d, 'm.wav'), synth: true }); assert.ok(existsSync(join(d, 'm.wav')) && existsSync(join(d, 'm.tune'))); assert.ok(Math.abs(r.report.seconds - 12) < .01);
    const main = schedule(parse(r.text)).marks.find(m => m.name === 'part1'); assert.ok([4, 8].some(c => Math.abs(c - main.t) < .02), String(main.t));
    await assert.rejects(score(null, { seconds: 12, cuts: [40], out: join(d, 'x.wav'), synth: true }), /outside the video/); await assert.rejects(score(null, { seconds: 12, out: join(d, 'x.mp4') }), /audio file/);
    const out = execFileSync('node', [cli, 'score', '--fps', '30', '--seconds', '360f', '--cuts', '120f,240f', '--synth', '-o', join(d, 'f.wav')], { encoding: 'utf8' }); assert.match(out, /cuts at 4s 8s/);
    const bad = spawnSync('node', [cli, 'score', '--seconds', '10', '--cuts', '120f', '-o', join(d, 'g.wav')], { encoding: 'utf8' }); assert.match(bad.stderr, /need --fps/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
test('the report names a buried melody, and settings that do nothing are refused', () => {
  assert.ok(render('section a 2\nchords C Am\nkeys hold\nvoice q = lead gain=-34\nq C5:1 D5:1 E5:1 G5:1 A5:4').report.check.some(c => /written melody.*under/.test(c)));
  fails('voice w = piano wobble=2', /wobble does nothing/); assert.doesNotThrow(() => parse('section a 1\nchords A13 E7#9 D7b9 Am11\nkeys hold'));
  fails('section a 1\nfill on', /use one of/);
});
test('all version numbers agree', () => {
  for (const f of ['package.json', 'manifest.json', '.claude-plugin/plugin.json', 'server.json']) assert.equal(JSON.parse(readFileSync(join(root, f), 'utf8')).version, VERSION, f);
});
