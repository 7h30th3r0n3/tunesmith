#!/usr/bin/env python3
"""Builds the recorded instruments from public domain (CC0) libraries. Versilian Studios: VSCO 2 CE and VCSL (github.com/sgossner).
Karoryfer Samples: Big Rusty Drums, Growlybass and Emilyguitar (github.com/sfzinstruments). Needs numpy and ffmpeg.
First save each file list: gh api "repos/OWNER/REPO/git/trees/HEAD?recursive=1" > CACHE_DIR/REPO.json
Usage: build-instruments.py CACHE_DIR OUT_DIR [name ...]     only the start of each recording is downloaded
"""
import sys, os, re, json, zlib, hashlib, subprocess, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
import numpy as np
CACHE, OUT, ONLY = sys.argv[1], sys.argv[2], sys.argv[3:]
V, C = 'VSCO-2-CE', 'VCSL'
B, G, E = 'karoryfer.big-rusty-drums', 'karoryfer.growlybass', 'karoryfer.emilyguitar'
OWNER = {V: 'sgossner', C: 'sgossner', B: 'sfzinstruments', G: 'sfzinstruments', E: 'sfzinstruments'}
STR, BR, WW = 'Strings/', 'Brass/', 'Woodwinds/'
# name: (rate, seconds, sustained?, [(articulation, library, folder, pattern, layers low to high)])  articulation 1 is used for short notes
P = {
 'grand':     (32000, 5, 0, [(0, C, 'Chordophones/Zithers/Grand Piano, Steinway B/Sus', r'Close_([A-G]#?\d)_vl(2|4)_rr1', '24')]),
 'upright':   (32000, 4.5, 0, [(0, C, 'Chordophones/Zithers/Upright Piano, Yamaha/Sustains', r'Sus_([A-G]#?\d)_vl(1|3)_rr1', '13')]),
 'fmpiano':   (32000, 4, 0, [(0, C, 'Electrophones/TX81Z/FM Piano', r'FMPiano_([A-G]#?\d)_vl(1|3)', '13')]),
 'violins':   (32000, 3.8, 1, [(0, V, STR + 'Violin Section/susVib', r'susVib_([A-G]#?\d)_v(1|2)', '12'), (1, V, STR + 'Violin Section/Spic', r'Spic_([A-G]#?\d)_v(2)_rr[12]', '2')]),
 'cellos':    (32000, 3.8, 1, [(0, V, STR + 'Cello Section/susvib', r'susvib_([A-G]#?\d)_v(1|3)_1', '13'), (1, V, STR + 'Cello Section/spic', r'spic_([A-G]#?\d)_v(2)_RR[12]', '2')]),
 'pizz':      (32000, 1.2, 0, [(0, V, STR + 'Violin Section/Pizz', r'Pizz_([A-G]#?\d)_v(2)_rr[12]', '2'), (0, V, STR + 'Cello Section/pizzT', r'pizzT_([CDEFG]#?[12]|A1|B1)_v(2)_RR[12]', '2')]),
 'violin':    (32000, 3.5, 1, [(0, V, STR + 'Solo Violin/Arco Vib', r'ArcoVib_([A-G]#?\d)_(p|f)', 'pf')]),
 'upbass':    (32000, 1.8, 0, [(0, V, STR + 'Solo Contrabass/Pizz', r'Pizz_([A-G]#?\d)_v(1)_rr[12]', '1')]),
 'horns':     (32000, 3.5, 1, [(0, V, BR + 'F Horn/sus', r'sus_([A-G]#?\d)_v(1|3)_1', '13'), (1, V, BR + 'F Horn/stac', r'stac_([A-G]#?\d)_v(2)_rr[12]', '2')]),
 'trumpet':   (32000, 3, 1, [(0, V, BR + 'Trumpet/susvib', r'susvib_([A-G]#?\d)_v(1|2)_rr1', '12'), (1, V, BR + 'Trumpet/stac', r'stac_([A-G]#?\d)_v(2)_rr[12]', '2')]),
 'trombone':  (32000, 3, 1, [(0, V, BR + 'Tenor Trombone/sus', r'sus_([A-G]#?\d)_v(1|3)_1', '13'), (1, V, BR + 'Tenor Trombone/stac', r'stac_([A-G]#?\d)_v(3)_rr[12]', '3')]),
 'flute':     (32000, 3.5, 1, [(0, V, WW + 'Flute/susvib', r'susvib_([A-G]#?\d)_v(1)_1', '1'), (1, V, WW + 'Flute/stac', r'stac_([A-G]#?\d)_v(2)_rr[12]', '2')]),
 'clarinet':  (32000, 3.5, 1, [(0, V, WW + 'Clarinet/susLong', r'susLong_([A-G]#?\d)_v(1|3)_rr1', '13')]),
 'oboe':      (32000, 3, 1, [(0, V, WW + 'Oboe/Vib', r'Vib_([A-G]#?\d)_v(1|3)_Main', '13')]),
 'sax':       (32000, 3.5, 1, [(0, C, 'Aerophones/Reed Aerophones/Tenor Saxophone/Vibrato', r'Main_([A-G]#?\d)_(v)ar', 'v'), (1, C, 'Aerophones/Reed Aerophones/Tenor Saxophone/Staccato', r'Main_([A-G]#?\d)_vl(2)_', '2')]),
 'harp':      (32000, 3.5, 0, [(0, C, 'Chordophones/Composite Chordophones/Concert Harp', r'KSHarp_([A-G]#?\d)_(mf|f)\d', ('mf', 'f'))]),
 'vibes':     (32000, 4, 0, [(0, C, 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets', r'soft_([A-G]#?\d)_v(1|2)_', '12')]),
 'ebass':     (32000, 3, 0, [(0, G, 'sustain', r'^([a-g]b?\d)_(p|f|ff)_rr1$', ('p', 'f', 'ff')), (1, G, 'staccato', r'^([a-g]b?\d)_(s)taccato_rr[12]$', ('s',))]),
 'eguitar':   (32000, 2.5, 0, [(0, E, 'notes', r'^([a-g]b?\d)_(p|mf|f)_rr[12]$', ('p', 'mf', 'f'))]),
 'marimba':   (32000, 1.6, 0, [(0, C, 'Idiophones/Struck Idiophones/Marimba', r'Outrigger_([A-G]#?\d)_(soft|loud)_', ('soft', 'loud'))]),
}
S = 'Membranophones/Struck Membranophones/'; I = 'Idiophones/Struck Idiophones/'
D = { # drums: one file holds them all, with 2 or more takes per loudness
 'livekick': (.9, C, S + 'Bass Drum 1', r'BDrumNew_hit_v(2|3|5|7)_rr[12]', '2357'), 'livesnare': (.8, C, S + 'Snare Drum, Modern 1', r'HitSN_v(3|5|6|7)_rr[12]', '3567'),
 'livehat': (.4, C, I + 'Hi-Hat Cymbal', r'HitC_v(1|2|3|4)_rr[12]', '1234'), 'liveopen': (1.6, C, I + 'Hi-Hat Cymbal', r'Hit(O)_rr[12]', 'O'),
 'livecrash': (3.5, C, I + 'Suspended Cymbal 1', r'hit_stick_(mp|f)1', ('mp', 'f')), 'livetom': (1.4, C, S + 'Tom 2/Stick', r'HitS_v(2|3|4)_rr[12]', '234'),
 'liveclap': (.6, C, I + 'Claps', r'^(Clap)_rr[1-6]', ('Clap',)), 'tambourine': (.7, C, I + 'Tambourine 1', r'Tamb1_Hit_v(1|2)_', '12'),
 'conga': (.8, C, S + 'Conga', r'Conga_HitN_v(1|3)_rr[12]', '13'), 'bongo': (.6, C, S + 'Bongos', r'BongoH_Hit1_v(1|3)_rr[12]', '13'),
 'cajon': (.7, C, I + 'Cajon', r'Cajon_hit1_(mp|f)_rr[12]', ('mp', 'f')),
}
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi_of(n): return PC[n[0].upper()] + ('#' in n) - (n[1:2] == 'b') + 12 * (int(n[-1]) + 1) # A#1, eb2
# the drum kit: every hit is the close microphones and the overheads recorded together, mixed here. The microphone under the snare
# points the other way, so it is flipped (a negative level) to add up with the one above. name: (seconds, folder, [(mic, level)], pattern, layers)
K = {
 'kitkick': (.7, 'Samples/kick_24/kick', [('kick', 1), ('oh', .8)], r'^k_vl(2|5|8|11|14)_rr[1-4]$', ('2', '5', '8', '11', '14')),
 'kitsnare': (.9, 'Samples/snare_14/center', [('top', 1), ('btm', -.5), ('oh', .6)], r'^sn_center_vl(1|3|5|7|10)_rr[1-4]$', ('1', '3', '5', '7', '10')),
 'kitrimshot': (.9, 'Samples/snare_14/rimshot', [('top', 1), ('btm', -.5), ('oh', .6)], r'^sn_rims_vl(3|6)_rr[1-4]$', ('3', '6')),
 'kitstick': (.4, 'Samples/snare_14/sidestick', [('top', 1), ('oh', .6)], r'^sn_ss_vl(2|4)_rr[1-4]$', ('2', '4')),
 'kithat': (.3, 'Samples/hihat_14/tc', [('cl', 1), ('oh', .6)], r'^ht_tc_vl(2|4|6|8)_rr[1-4]$', ('2', '4', '6', '8')),
 'kitopen': (1.6, 'Samples/hihat_14/open', [('cl', 1), ('oh', .6)], r'^ht_open_vl(2|4|6)_rr[1-4]$', ('2', '4', '6')),
 'kitpedal': (.3, 'Samples/hihat_14/chik', [('cl', 1), ('oh', .6)], r'^ht_chik_vl(2|4)_rr[1-4]$', ('2', '4')),
 'kittom': (1.2, 'Samples/tom_14/center', [('cl', 1), ('oh', .6)], r'^t\d+_vl(2|4|6)_rr[1-4]$', ('2', '4', '6')),
 'kitfloor': (1.5, 'Samples/tom_18/center', [('cl', 1), ('oh', .6)], r'^t\d+_vl(3|5|8)_rr[1-4]$', ('3', '5', '8')),
 'kitride': (2.5, 'Samples/ride_22/rd', [('cl', .8), ('oh', 1)], r'^rd_vl(3|6|9)_rr[1-3]$', ('3', '6', '9')),
 'kitcrash': (3.5, 'Samples/crash_17/cr', [('cl', .7), ('oh', 1)], r'^cr_vl(3|5)_rr[1-2]$', ('3', '5')),
}
tree = {r: [f['path'] for f in json.load(open(f'{CACHE}/{r}.json'))['tree'] if f['path'].lower().endswith(('.wav', '.flac'))] for r in OWNER if os.path.exists(f'{CACHE}/{r}.json')}
def find(lib, folder, pat):
    out = []
    for p in tree[lib]:
        if os.path.dirname(p) == folder:
            m = re.search(pat, os.path.splitext(os.path.basename(p))[0])
            if m: out.append((p, *m.groups()))
    return out
def fetch(lib, path, secs):
    f = next((g for s in (secs, 5.5, 4.5) if os.path.exists(g := f'{CACHE}/{hashlib.md5((lib + path + str(s)).encode()).hexdigest()}.wav')), f'{CACHE}/{hashlib.md5((lib + path + str(secs)).encode()).hexdigest()}.wav')
    if not os.path.exists(f):
        q = urllib.request.Request(f'https://raw.githubusercontent.com/{OWNER[lib]}/{lib}/HEAD/{urllib.parse.quote(path)}', headers={} if path.endswith('.flac') else {'Range': f'bytes=0-{int((secs + 1.2) * 48000 * 6)}'})
        for k in range(4):
            try: d = urllib.request.urlopen(q, timeout=40).read(); break
            except Exception:
                if k == 3: raise
        open(f + '.t', 'wb').write(d); os.replace(f + '.t', f)
    return f
def load(f, rate):
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f, '-ac', '2', '-ar', str(rate), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw[:len(raw) // 8 * 8], np.float32).reshape(-1, 2).astype(np.float64)
def env(x, rate, ms=10):
    n = max(1, int(rate * ms / 1000)); e = np.add.reduceat((x ** 2).sum(1), np.arange(0, len(x), n)) / n; return np.sqrt(e), n
def trim(x, rate, secs):
    e, n = env(x, rate, 2); k = np.argmax(e > e.max() * .03); x = x[max(0, k * n - int(rate * .002)):][:int(secs * rate)]; return x - x.mean(0)
def pitch(x, rate, guess): # autocorrelation around the named note, any octave
    y = x[int(.12 * rate):int(.9 * rate)].mean(1)
    if len(y) < rate * .2: y = x[int(.03 * rate):].mean(1)
    y = y * np.hanning(len(y)); n = 1 << (2 * len(y) - 1).bit_length(); a = np.fft.irfft(np.abs(np.fft.rfft(y, n)) ** 2)[:len(y)]; a /= a[0]; a /= np.maximum(.2, 1 - np.arange(len(y)) / len(y))
    best = []
    for o in (-12, 0, 12, 24):
        f = 440 * 2 ** ((guess + o - 69) / 12); lo, hi = int(rate / f / 1.045), int(np.ceil(rate / f * 1.045)) + 1
        if hi >= len(y) - 1 or lo < 3: continue
        k = lo + int(np.argmax(a[lo:hi])); d = a[k - 1] - 2 * a[k] + a[k + 1]; p = k + float(np.clip(.5 * (a[k - 1] - a[k + 1]) / d if d else 0, -.5, .5)); best.append((a[k], 69 + 12 * np.log2(rate / p / 440), o))
    top = max(b[0] for b in best); return max((b for b in best if b[0] > top * .9), key=lambda b: b[1]) # the shortest period that explains the wave
def loop(x, rate): # returns the sound with a hidden seam, and the loop points
    e, n = env(x, rate, 50); med = np.median(e[4:]); good = np.where(e > med * .55)[0]; end = min(len(x), (good[-1] + 1) * n) - int(.05 * rate); xf = int(.07 * rate); start = int(max(.7 * rate, end * .3))
    if end - start < xf * 3: xf = max(400, (end - start) // 4)
    m = x.mean(1); tail = m[end - xf:end]; best = (-2, start + xf)
    for s in range(start + xf, max(start + xf + 1, end - int(.9 * rate)), 3): # a short seam, at the place that looks most like the end: same wave, same point of the vibrato
        h = m[s - xf:s]; c = float(h @ tail / (np.linalg.norm(h) * np.linalg.norm(tail) + 1e-12))
        if c > best[0]: best = (c, s)
    c, s = best; s, end = int(s), int(end); t = np.linspace(0, 1, xf)[:, None]; g = max(0, min(1, c)); a, b = (1 - t), t; k = 1 / np.sqrt(a * a + b * b + 2 * g * a * b)
    x = x[:end].copy(); w = int(.3 * rate); pw = np.convolve((x ** 2).sum(1), np.ones(w) / w, 'same'); ref = np.sqrt(pw[s:end - w].mean()) # even out slow swells in the looped part, vibrato stays
    gain = np.clip(ref / np.sqrt(pw + 1e-12), .5, 2.5); a0 = max(0, s - xf - w); gain[:a0] = 1; gain[a0:s - xf] = 1 + (gain[s - xf] - 1) * np.linspace(0, 1, s - xf - a0); gain[end - w // 2:] = gain[end - w // 2 - 1]; x *= gain[:, None]
    x[end - xf:] = (x[end - xf:] * a + x[s - xf:s] * b) * k; return x, s, end, c
def level(x, rate, ls=None, le=None): # how loud it is while it sounds: the held part of a bowed note, the first moments of a struck one
    if le: return float(np.sqrt((x[ls:le] ** 2).mean())) * 1.5
    e, _ = env(x, rate, 60); return float(np.sort(e)[-3:].mean())
def pack(name, rate, zones):
    data, head, off = [], [], 0
    for z in zones:
        x = z.pop('x'); x = x * min(1 / (np.abs(x).max() + 1e-9), 1e9) * .98; z['g'] = round(1 / (level(x, rate, z.get('ls'), z.get('le')) + 1e-9), 4)
        if not z.get('le'): n = min(len(x), int(rate * .06)); x[-n:] *= np.linspace(1, 0, n)[:, None]
        ms = np.stack([(x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2]); q = np.round(ms * 32767).astype(np.int32)
        z['o'], z['n'] = off, len(x); off += len(x); data.append(q)
    q = np.concatenate(data, 1); d = np.diff(q, axis=1, prepend=0).astype(np.int16) # wraps, and so does the reader
    b = d.astype('<i2').view(np.uint8).reshape(2, -1, 2); body = np.concatenate([b[..., 0].ravel(), b[..., 1].ravel()]).tobytes()
    h = json.dumps({'name': name, 'rate': rate, 'frames': off, 'zones': zones}, separators=(',', ':')).encode(); c = zlib.compressobj(9, zlib.DEFLATED, -15); out = c.compress(len(h).to_bytes(4, 'little') + h + body) + c.flush()
    open(f'{OUT}/{name}.bin', 'wb').write(out); return len(out)
def build(name):
    rate, secs, sus, arts = P[name]; zones, note = [], []
    for art, lib, folder, pat, layers in arts:
        got = {}
        for p, nn, layer in find(lib, folder, pat): got.setdefault((nn, layer), []).append(p)
        named = sorted({midi_of(k[0]): k[0] for k in got}.items()); keep, last = set(), -99
        for m, nn in named:
            if m - last >= (4 if name == 'grand' else 3): keep.add(nn); last = m
        for (nn, layer), ps in sorted(got.items()):
            if nn not in keep: continue
            m = midi_of(nn)
            for p in ps[:2]:
                x = trim(load(fetch(lib, p, secs if not art else .8), rate), rate, secs if not art else .8); conf, f0, o = pitch(x, rate, m); z = {'m': round(float(f0), 3), 'l': list(layers).index(layer) / max(1, len(layers)), 'a': art, 'x': x}
                if sus and not art: z['x'], z['ls'], z['le'], cc = loop(x, rate)
                zones.append(z); note.append((nn, m, o, round(f0 - m - o, 2), round(conf, 2)))
    octs = [n[2] for n in note]; o = max(set(octs), key=octs.count); odd = []
    ok = [abs(n[3]) < .5 for n in note]; zones, note = [z for z, k in zip(zones, ok) if k], [n for n, k in zip(note, ok) if k] # a recording that far off is not the note it claims
    for z, n in zip(zones, note): # one library names every note the same way, so an odd octave is a wrong guess
        if n[2] != o: z['m'] = round(z['m'] + o - n[2], 3)
        if abs(n[3]) > .45 or n[4] < .5: odd.append(n)
    z = sorted(zones, key=lambda z: (z['a'], z['m'], z['l'])); lo, hi = z[0]['m'], max(q['m'] for q in z)
    size = pack(name, rate, z); return f'{name:9} {len(z):3} zones  octave {o:+d}  {min(q["m"] for q in z):.0f}-{hi:.0f}  {size / 1e6:.1f} MB  detune ±{max(abs(n[3]) for n in note)}  odd {odd[:4]}'
def kit():
    zones = []
    for name, (secs, folder, mics, pat, layers) in K.items():
        takes = sorted({(os.path.basename(p), layer) for p, layer in find(B, f'{folder}/{mics[0][0]}', pat)}); assert takes, name
        for base, layer in takes:
            parts = [load(fetch(B, f'{folder}/{mic}/{base}', secs), 44100) * w for mic, w in mics if f'{folder}/{mic}/{base}' in tree[B]]; n = max(len(x) for x in parts); x = sum(np.pad(q, ((0, n - len(q)), (0, 0))) for q in parts)
            zones.append({'d': name, 'm': 60, 'l': list(layers).index(layer) / len(layers), 'a': 0, 'x': trim(x, 44100, secs)})
    return f'drumkit2 {len(zones)} takes  {pack("drumkit2", 44100, zones) / 1e6:.1f} MB'
def drums():
    zones = []
    for name, (secs, lib, folder, pat, layers) in D.items():
        got = find(lib, folder, pat); assert got, name
        for p, layer in got: zones.append({'d': name, 'm': 60, 'l': list(layers).index(layer) / len(layers), 'a': 0, 'x': trim(load(fetch(lib, p, secs), 44100), 44100, secs)})
    return f'livedrums {len(zones)} takes  {pack("livedrums", 44100, zones) / 1e6:.1f} MB'
def job(n): return drums() if n == 'livedrums' else kit() if n == 'drumkit2' else build(n)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); names = ONLY or [*P, 'livedrums', 'drumkit2']; jobs = []
    for n in names:
        if n == 'drumkit2': jobs += [(B, f'{folder}/{mic}/{os.path.basename(p)}', secs) for secs, folder, mics, pat, _ in K.values() for p, _ in find(B, f'{folder}/{mics[0][0]}', pat) for mic, _ in mics if f'{folder}/{mic}/{os.path.basename(p)}' in tree[B]]
        elif n == 'livedrums': jobs += [(lib, p[0], s) for s, lib, folder, pat, _ in D.values() for p in find(lib, folder, pat)]
        else: jobs += [(lib, p[0], .8 if a else P[n][1]) for a, lib, folder, pat, _ in P[n][3] for p in find(lib, folder, pat)]
    with ThreadPoolExecutor(32) as t: list(t.map(lambda j: fetch(*j), jobs))
    print(len(jobs), 'recordings ready', flush=True)
    from multiprocessing import Pool
    with Pool(min(6, os.cpu_count())) as pool:
        for r in pool.imap_unordered(job, names): print(r, flush=True)
    if not ONLY: # tell the engine what to expect
        eng = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tunesmith.mjs'); t = open(eng).read()
        lit = ', '.join(f"{n}: ['{hashlib.sha256(open(f'{OUT}/{n}.bin', 'rb').read()).hexdigest()}', {os.path.getsize(f'{OUT}/{n}.bin')}]" for n in sorted(names))
        t, k = re.subn(r'export const FILES = \{.*?\};', lambda m: 'export const FILES = { ' + lit + ' };', t, count=1); assert k == 1; open(eng, 'w').write(t)
