"""Drives the site in Chrome with Playwright: plays a song with recorded instruments, checks the cache and a wiki page.
Usage: python tools/browser-check.py OUT_DIR URL      (pip install playwright, and a Chrome at /usr/bin/google-chrome)
Not part of the test suite: tunesmith itself has no dependencies."""
import sys,time
from playwright.sync_api import sync_playwright
S,u=sys.argv[1:3]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');pg=b.new_page(viewport={'width':1360,'height':860});E=[]
    pg.on('pageerror',lambda e:E.append(str(e)));pg.on('console',lambda x:E.append(x.text) if x.type=='error' else None);pg.on('response',lambda r:E.append(f'{r.status} {r.url}') if r.status>=400 else None)
    pg.goto(u);pg.wait_for_timeout(1000);print('songs',pg.eval_on_selector_all('#song option','e=>e.map(o=>o.value).join(" ")'))
    # an edited song with recorded instruments must be rendered by the browser itself, fetching the files
    pg.evaluate("(t=>{t.value='bpm 90\\nkey C major\\nsection a 2\\n  chords C Am\\n  upbass root x...x...\\n  sax mf E5:2 G5:2 | A5:4\\n  livehat x.x.x.x.';t.dispatchEvent(new Event('input'))})(document.getElementById('text'))")
    t=time.time();pg.click('#play');seen=set()
    while time.time()-t<60:
        m=pg.inner_text('#out')[:60];seen.add(m.split(',')[0])
        if pg.inner_text('#play')=='Pause': break
        pg.wait_for_timeout(150)
    print('first play',round(time.time()-t,1),'s; messages',sorted(seen)[:6]);print(pg.inner_text('#out')[:400])
    pg.click('#play');pg.evaluate("(t=>{t.value+='\\n';t.dispatchEvent(new Event('input'))})(document.getElementById('text'))");t=time.time();pg.click('#play');pg.wait_for_function("document.getElementById('play').textContent=='Pause'",timeout=60000);print('second play',round(time.time()-t,1),'s (from the browser cache)')
    pg.goto(u+'wiki/Sounds.html');pg.wait_for_timeout(500);pg.click('.tune button');pg.wait_for_function("document.querySelector('.tune button').textContent=='Stop'",timeout=60000);print('wiki play ok');print('errors',E);b.close()
