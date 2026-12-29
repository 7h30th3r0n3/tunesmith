import { make, pack, copyButtons } from '../engine.js';
copyButtons();
const audio = new Audio(); let now = null, url = null;
const stop = () => { audio.pause(); if (now) now.textContent = 'Play'; now = null; };
audio.onended = stop;
for (const box of document.querySelectorAll('.tune')) {
  const text = box.querySelector('pre').textContent, play = box.querySelector('button'), msg = box.querySelector('.msg'), edit = box.querySelector('a');
  play.onclick = async () => {
    if (now === play) { const busy = play.textContent !== 'Stop'; if (!busy) stop(); return; }
    stop(); now = play; play.textContent = 'Rendering'; msg.textContent = '';
    const r = await make(text, m => { msg.textContent = m; }); if (now !== play) return; msg.textContent = '';
    if (r.error) { msg.textContent = r.error; return stop(); }
    if (url) URL.revokeObjectURL(url);
    audio.src = url = URL.createObjectURL(new Blob([r.audio], { type: 'audio/wav' })); play.textContent = 'Stop';
    try { await audio.play(); } catch { if (now === play) { msg.textContent = 'Press Play once more.'; stop(); } }
  };
  edit.onclick = async e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); location.href = '../#s=' + await pack(text); };
}
