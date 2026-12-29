import { formatReport, render, parse, schedule, wav, SFX, VOICES } from './tunesmith.mjs';
import { make, pack, unpack, copyButtons } from './engine.js';
const $ = id => document.getElementById(id), text = $('text'), audio = new Audio(), out = $('out'), cv = $('roll'), g = cv.getContext('2d');
const SONGS = ['night-drive', 'rainy-desk', 'pocket-quest', 'paper-boats', 'warehouse', 'launch-video', 'coffee-launch'];
const COL = ['#ff6b4a', '#ffc43d', '#4ac9a3', '#599dff', '#c478ff', '#ff82b2', '#96d65a', '#78d8e8'];
for (const s of SONGS) $('song').add(new Option(s.replace('-', ' '), s));
let made = null, view = null;
const DRUMS = new Set(['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'rim', 'tom', 'crash'].filter(k => VOICES[k]));
function preview() { // draw the notes at once, before any sound is made
  try { const song = parse(text.value), sch = schedule(song), notes = []; for (const [v, evs] of Object.entries(sch.tracks)) for (const e of evs) notes.push({ t: e.t, d: e.dur, m: e.midi, v, drum: DRUMS.has(song.voices[v].kind) }); view = { notes, names: Object.keys(sch.tracks), bar: 60 / song.bpm * song.beats }; } catch { /* keep the last good picture while typing */ }
}
const say = (s, bad) => { out.textContent = s; out.className = bad ? 'bad' : ''; };

/* player */
async function build() {
  const src = text.value; $('play').disabled = true; $('play').textContent = 'Rendering'; say('Rendering. A one minute song takes a few seconds.');
  const r = await make(src); if (r.cancelled) return false;
  $('play').disabled = false; $('play').textContent = 'Play';
  if (r.error) {
    say(r.error, true);
    if (r.line) { const l = src.split('\n'), a = l.slice(0, r.line - 1).join('\n').length + (r.line > 1 ? 1 : 0); text.focus(); text.setSelectionRange(a, a + (l[r.line - 1] || '').length); }
    return false;
  }
  if (made) URL.revokeObjectURL(made.url);
  made = { ...r, src, url: URL.createObjectURL(new Blob([r.audio], { type: 'audio/wav' })) };
  audio.src = made.url; preview(); $('wav').disabled = $('mid').disabled = false; say(formatReport(r.report)); return true;
}
async function play() {
  if (!audio.paused) return audio.pause();
  if (!made || made.src !== text.value) if (!await build()) return;
  try { await audio.play(); } catch { say('Ready. Press Play once more to hear it.'); }
}
$('play').onclick = play;
audio.onplay = () => { $('play').textContent = 'Pause'; }; audio.onpause = () => { $('play').textContent = 'Play'; };
const save = (url, ext) => { const a = document.createElement('a'); a.href = url; a.download = (made.report.title.replace(/[^\w -]/g, '').trim() || 'song') + ext; a.click(); };
$('wav').onclick = () => save(made.url, '.wav');
$('mid').onclick = () => { const u = URL.createObjectURL(new Blob([made.mid], { type: 'audio/midi' })); save(u, '.mid'); setTimeout(() => URL.revokeObjectURL(u), 5000); };

/* sharing */
const link = async () => { const u = `${location.origin}${location.pathname}#s=${await pack(text.value)}`; history.replaceState(null, '', u); return u; };
$('share').onclick = async () => {
  const u = await link(), b = $('share');
  try { await navigator.clipboard.writeText(u); b.textContent = 'Copied'; } catch { b.textContent = 'See address bar'; }
  setTimeout(() => { b.textContent = 'Copy link'; }, 2500);
};
$('post').onclick = async () => {
  const w = open('', '_blank'); if (w) w.opener = null;
  const n = text.value.split('\n').filter(l => l.trim()).length, u = `https://x.com/intent/post?text=${encodeURIComponent(`This song is ${n} lines of text. Press Play:`)}&url=${encodeURIComponent(await link())}`;
  if (w) w.location = u; else location.href = u;
};
async function load(name) { const r = await fetch(`examples/${name}.tune`); if (!r.ok) throw new Error(); text.value = await r.text(); $('song').value = name; }
async function start(name) { audio.pause(); try { await load(name); } catch { return say('Could not load that example.', true); } history.replaceState(null, '', location.pathname); await play(); }
$('song').onchange = e => { if (e.target.value) start(e.target.value); };
$('coffee').onclick = () => { $('play-area').scrollIntoView(); start('coffee-launch'); };
text.oninput = () => { $('song').value = ''; if (audio.paused) preview(); };
text.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); audio.pause(); play(); } };

/* sound effects */
const cache = {};
Object.keys(SFX).forEach((name, i) => {
  const b = document.createElement('button'); b.textContent = name; b.title = SFX[name].about; b.style.setProperty('--c', COL[i % COL.length]);
  b.onclick = () => {
    if (!cache[name]) { const o = render(`loudness -18\ncue ${{ riser: SFX.riser.d, whoosh: .35, swipe: .11 }[name] || 0} ${name}`); cache[name] = URL.createObjectURL(new Blob([wav(o.L, o.R)], { type: 'audio/wav' })); }
    const a = new Audio(cache[name]); b.classList.add('on'); a.play().catch(() => {}); setTimeout(() => b.classList.remove('on'), SFX[name].d * 1000);
  };
  $('pads').append(b);
});

/* install tabs */
const RUN = 'npx -y github:7h30th3r0n3/tunesmith', MCP = JSON.stringify({ mcpServers: { tunesmith: { command: 'npx', args: ['-y', 'github:7h30th3r0n3/tunesmith', 'mcp'] } } }, null, 2);
const TABS = {
  'Any agent': ['Paste this into the chat. The agent reads the language and starts composing.', `Run \`${RUN} spec\`, then write me a 20 second upbeat track and save it as music.wav.`],
  Skill: ['Your agent then knows when to use it, without being told.', 'npx skills add 7h30th3r0n3/tunesmith'],
  'Claude Code': ['The plugin holds the skill and the MCP server.', '/plugin marketplace add 7h30th3r0n3/tunesmith\n/plugin install tunesmith@tunesmith'],
  Codex: ['This adds the MCP server.', `codex mcp add tunesmith -- ${RUN} mcp`],
  'Cursor and other MCP clients': ['Add this to the MCP settings.', MCP],
  'Command line': ['For you, or a script.', `${RUN} song.tune -o song.wav\n${RUN} sfx whoosh -o whoosh.wav`],
};
const tabs = Object.entries(TABS).map(([name, [why, code]], i, all) => {
  const b = document.createElement('button'); b.textContent = name; b.id = `tab${i}`; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel');
  b.onclick = () => {
    tabs.forEach(t => { t.setAttribute('aria-selected', t === b); t.tabIndex = t === b ? 0 : -1; }); $('panel').setAttribute('aria-labelledby', b.id);
    const p = document.createElement('p'), c = document.createElement('div'), pre = document.createElement('pre'), k = document.createElement('button');
    p.textContent = why; c.className = 'copy'; pre.textContent = code; k.textContent = 'Copy'; c.append(pre, k); $('panel').replaceChildren(p, c); copyButtons($('panel'));
  };
  b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const t = tabs[(i + d + all.length) % all.length]; t.focus(); t.click(); } };
  $('tabs').append(b); return b;
});
tabs[0].click(); copyButtons();

/* falling notes */
cv.onclick = e => { if (made && audio.duration) { const r = cv.getBoundingClientRect(); audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + ((e.clientX - r.left) / r.width - .3) * 6)); } };
function draw() {
  requestAnimationFrame(draw);
  const k = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, pw = Math.round(W * k), ph = Math.round(H * k); if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.fillStyle = '#111118'; g.fillRect(0, 0, W, H); if (!view) return;
  const t = made?.src === text.value || !audio.paused ? audio.currentTime : 0, { names, notes, bar } = view, dr = [...new Set(notes.filter(n => n.drum).map(n => n.v))], pit = notes.filter(n => !n.drum).map(n => n.m);
  const lo = Math.min(60, ...pit) - 2, hi = Math.max(61, ...pit) + 2, top = 12, rh = 11, dt = H - 12 - dr.length * rh, nh = (dt - top - 8) / (hi - lo), x0 = W * .3, pps = W / 6;
  g.fillStyle = '#fff'; g.globalAlpha = .08; for (let b = Math.max(0, Math.floor((t - 2) / bar)); b * bar < t + 5; b++) g.fillRect(x0 + (b * bar - t) * pps, 0, 1, H);
  for (const n of notes) {
    const d = n.drum ? .07 : n.d, x = x0 + (n.t - t) * pps, w = Math.max(3, d * pps - 2); if (x > W || x + w < 0) continue;
    g.fillStyle = COL[names.indexOf(n.v) % COL.length]; g.globalAlpha = t >= n.t && t < n.t + Math.max(d, .12) ? 1 : t > n.t ? .28 : .65;
    g.fillRect(x, n.drum ? dt + dr.indexOf(n.v) * rh : top + (hi - n.m) * nh, w, n.drum ? rh - 2 : Math.max(3, nh - 1));
  }
  g.globalAlpha = .5; g.fillStyle = '#fff'; g.fillRect(x0, 0, 2, H);
}
draw();
async function openSong() {
  const m = /^#s=([\w-]+)$/.exec(location.hash);
  try { if (m) { text.value = await unpack(m[1]); $('song').value = ''; } else await load('night-drive'); preview(); say('Press Play.'); } catch { say('That link is damaged. Pick an example instead.', true); }
}
addEventListener('hashchange', () => { if (location.hash.startsWith('#s=')) { audio.pause(); openSong(); } });
await openSong();
if (location.hash === '#play') $('play-area').scrollIntoView();
