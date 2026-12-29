import { formatReport, SFX } from './tunesmith.mjs';
import { read, light, COL } from './lit.js';
import { make, pack, unpack, copyButtons } from './engine.js';
const $ = id => document.getElementById(id), text = $('text'), audio = new Audio(), out = $('out'), cv = $('roll'), g = cv.getContext('2d');
const SONGS = ['first-light', 'corner-cafe', 'late-bus', 'night-tube', 'yard-pressure', 'bunker', 'night-drive', 'rainy-desk', 'pocket-quest', 'paper-boats', 'warehouse', 'launch-video', 'coffee-launch'];
for (const s of SONGS) $('song').add(new Option(s.replace('-', ' '), s));
let made = null, view = null, glow = () => {}, ready = null; // ready: an example that has not been edited, with its finished MP3
function preview() { // draw the notes and colour the text at once, before any sound is made
  try { view = read(text.value); glow = light($('lit'), text.value, view); } catch { glow = light($('lit'), text.value, null); }
  $('lit').scrollTop = text.scrollTop; $('lit').scrollLeft = text.scrollLeft;
}
const label = () => { $('play').textContent = playing && playing !== text.value ? 'Play changes' : audio.paused ? 'Play' : 'Pause'; };
let playing = null; // the text you are hearing
text.onscroll = () => { $('lit').scrollTop = text.scrollTop; $('lit').scrollLeft = text.scrollLeft; };
const say = (s, bad) => { out.textContent = s; out.className = bad ? 'bad' : ''; };

/* player */
async function build() {
  const src = text.value; $('play').disabled = true; $('play').textContent = 'Rendering'; say('Rendering. A one minute song takes a few seconds.');
  const r = await make(src, m => say(`${m[0].toUpperCase()}${m.slice(1)}.`)); if (r.cancelled) return false;
  $('play').disabled = false; label();
  if (r.error) {
    say(r.error, true);
    if (r.line) { const l = src.split('\n'), a = l.slice(0, r.line - 1).join('\n').length + (r.line > 1 ? 1 : 0); text.focus(); text.setSelectionRange(a, a + (l[r.line - 1] || '').length); }
    return false;
  }
  if (made) URL.revokeObjectURL(made.url);
  made = { ...r, src, url: URL.createObjectURL(new Blob([r.audio], { type: 'audio/wav' })) };
  say(formatReport(r.report)); return true;
}
async function play() {
  const src = text.value;
  if (playing === src) { if (!audio.paused) return audio.pause(); return audio.play().catch(() => say('Press Play once more to hear it.')); }
  audio.pause();
  if (ready?.src === src) { audio.src = ready.url; playing = src; say('This one was rendered in advance. Change a line and your browser renders it.'); }
  else { if (made?.src !== src && !await build()) return; audio.src = made.url; playing = src; }
  try { await audio.play(); } catch { say('Ready. Press Play once more to hear it.'); label(); }
}
$('play').onclick = play;
audio.onplay = audio.onpause = label; audio.onended = () => { label(); ask(); };
const ask = () => { $('ask').hidden = false; };
const save = (url, ext) => { const a = document.createElement('a'); a.href = url; a.download = (made.report.title.replace(/[^\w -]/g, '').trim() || 'song') + ext; a.click(); };
const need = async () => made?.src === text.value || await build();
$('wav').onclick = async () => { if (await need()) { save(made.url, '.wav'); ask(); } };
$('mid').onclick = async () => { if (await need()) { const u = URL.createObjectURL(new Blob([made.mid], { type: 'audio/midi' })); save(u, '.mid'); setTimeout(() => URL.revokeObjectURL(u), 5000); ask(); } };
const film = $('film');
const HEAR = '\u25b6 Hear it (20 s)';
$('hear').onclick = async () => { if (film.muted) { audio.pause(); film.currentTime = 0; film.muted = false; try { await film.play(); } catch { film.muted = true; $('hear').textContent = 'Tap again to hear it'; return; } } else film.muted = true; $('hear').textContent = film.muted ? HEAR : 'Mute'; };
audio.addEventListener('play', () => { film.muted = true; $('hear').textContent = HEAR; });
if (matchMedia('(prefers-reduced-motion:reduce)').matches) { film.autoplay = false; film.pause(); film.controls = true; $('hear').hidden = true; }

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
async function load(name) { const r = await fetch(`examples/${name}.tune`); if (!r.ok) throw new Error(); text.value = await r.text(); ready = { src: text.value, url: `docs/audio/${name}.mp3` }; $('song').value = name; preview(); }
async function start(name) { audio.pause(); try { await load(name); } catch { return say('Could not load that example.', true); } history.replaceState(null, '', location.pathname); await play(); }
$('song').onchange = e => { if (e.target.value) start(e.target.value); };
$('coffee').onclick = () => { $('play-area').scrollIntoView(); start('coffee-launch'); };
text.oninput = () => { if (ready?.src !== text.value) $('song').value = ''; preview(); label(); };
text.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (playing === text.value) audio.currentTime = 0; if (audio.paused || playing !== text.value) play(); } };

/* sound effects */
Object.keys(SFX).forEach((name, i) => {
  const b = document.createElement('button'); b.textContent = name; b.title = SFX[name].about; b.style.setProperty('--c', COL[i % COL.length]);
  b.onclick = () => {
    const a = new Audio(`docs/audio/sfx-${name}.mp3`); audio.volume = .35; const back = () => { audio.volume = 1; b.classList.remove('on'); }; a.onended = a.onerror = back; b.classList.add('on'); a.play().catch(back);
  };
  $('pads').append(b);
});

/* install tabs */
const RUN = 'npx -y github:7h30th3r0n3/tunesmith', MCP = JSON.stringify({ mcpServers: { tunesmith: { command: 'npx', args: ['-y', 'github:7h30th3r0n3/tunesmith', 'mcp'] } } }, null, 2);
const TABS = {
  'Silent video': ['It writes video-scored.mp4 and the text of the music next to it.', `${RUN} score video.mp4 --mood calm`],
  'Any agent': ['Paste this into the chat. The agent reads the language and starts composing.', `Run \`${RUN} spec\`, then give my video a soundtrack that hits its cuts.`],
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
cv.onclick = e => { if (audio.duration) { const r = cv.getBoundingClientRect(); audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + ((e.clientX - r.left) / r.width - .3) * 6)); } };
const notes0 = v => { const e = v.notes.at(-1)?.t || 0; return e * .5; }; // before Play, show the middle of the song
function draw() {
  requestAnimationFrame(draw);
  const k = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, pw = Math.round(W * k), ph = Math.round(H * k); if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.fillStyle = '#111118'; g.fillRect(0, 0, W, H); glow(playing === text.value && (!audio.paused || audio.currentTime) && !audio.ended ? audio.currentTime : null); if (!view) return;
  const idle = playing !== text.value || (audio.paused && !audio.currentTime), t = idle ? Math.min(30, notes0(view)) : audio.currentTime, { names, bar } = view, notes = view.notes.filter(n => !n.cue), dr = [...new Set(notes.filter(n => n.drum).map(n => n.v))], pit = notes.filter(n => !n.drum).map(n => n.m);
  const lo = Math.min(60, ...pit) - 2, hi = Math.max(61, ...pit) + 2, top = 12, rh = 11, dt = H - 12 - dr.length * rh, nh = (dt - top - 8) / (hi - lo), x0 = W * .3, pps = W / 6;
  g.fillStyle = '#fff'; g.globalAlpha = .08; for (let b = Math.max(0, Math.floor((t - 2) / bar)); b * bar < t + 5; b++) g.fillRect(x0 + (b * bar - t) * pps, 0, 1, H);
  for (const n of notes) {
    const d = n.drum ? .07 : n.d, x = x0 + (n.t - t) * pps, w = Math.max(3, d * pps - 2); if (x > W || x + w < 0) continue;
    g.fillStyle = COL[names.indexOf(n.v) % COL.length]; g.globalAlpha = t >= n.t && t < n.t + Math.max(d, .12) ? 1 : t > n.t ? .5 : .7;
    g.fillRect(x, n.drum ? dt + dr.indexOf(n.v) * rh : top + (hi - n.m) * nh, w, n.drum ? rh - 2 : Math.max(3, nh - 1));
  }
  g.globalAlpha = .5; g.fillStyle = '#fff'; g.fillRect(x0, 0, 2, H);
}
draw();
async function openSong() {
  const m = /^#s=([\w-]+)$/.exec(location.hash);
  try { if (m) { text.value = await unpack(m[1]); $('song').value = ''; } else await load('first-light'); preview(); say(m ? 'Someone shared this song. Press Play, then change a line and share your version.' : 'Press Play.'); } catch { say('That link is damaged. Pick an example instead.', true); }
}
addEventListener('hashchange', () => { if (location.hash.startsWith('#s=')) { audio.pause(); openSong(); } });
await openSong();
if (location.hash === '#play') $('play-area').scrollIntoView();
