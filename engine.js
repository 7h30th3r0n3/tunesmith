// Renders songs in a worker, one at a time. A newer request replaces the running one.
let worker = null, drop = null;
export function make(text, say = () => {}) {
  worker?.terminate(); drop?.({ cancelled: true });
  worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
  return new Promise(done => {
    drop = done;
    worker.onerror = () => done({ error: 'This browser could not start the engine. Try a recent Firefox, Chrome or Safari.' });
    worker.onmessage = ({ data }) => { if (data.status) return say(data.status); drop = null; done(data); };
    worker.postMessage({ text });
  });
}
const pipe = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
export const pack = async s => btoa(String.fromCharCode(...await pipe(new TextEncoder().encode(s), new CompressionStream('deflate-raw')))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function unpack(s) { // stops early, so a hostile link cannot fill the memory
  const r = new Blob([Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > 100000) { r.cancel().catch(() => {}); throw new Error('too long'); } parts.push(value); }
  return new Blob(parts).text();
}
export function copyButtons(root = document) {
  for (const b of root.querySelectorAll('.copy button')) b.onclick = async () => {
    const p = b.parentElement.querySelector('pre');
    try { await navigator.clipboard.writeText(p.textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(p); b.textContent = 'Selected'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 2000);
  };
}
