// Luce che segue il cursore sui contenitori a vetro (barra dei tab del pannello).
// Passa al CSS la posizione del mouse: --bx/--by sul contenitore, --mx/--my sul pulsante sotto il cursore.
function luce(host, selettore) {
  if (!host || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  host.addEventListener('pointermove', (ev) => {
    const r = host.getBoundingClientRect();
    host.style.setProperty('--bx', (ev.clientX - r.left) + 'px');
    host.style.setProperty('--by', (ev.clientY - r.top) + 'px');
    const bt = ev.target.closest && ev.target.closest(selettore);
    if (!bt || !host.contains(bt)) return;
    const q = bt.getBoundingClientRect();
    bt.style.setProperty('--mx', (ev.clientX - q.left) + 'px');
    bt.style.setProperty('--my', (ev.clientY - q.top) + 'px');
    // L'icona si sposta appena verso il cursore: scarto dal suo centro, normalizzato tra -1 e 1.
    const ic = bt.querySelector('svg');
    if (ic) {
      const c = ic.getBoundingClientRect(), n = (v) => Math.max(-1, Math.min(1, v / 18));
      bt.style.setProperty('--dx', n(ev.clientX - (c.left + c.width / 2)).toFixed(2));
      bt.style.setProperty('--dy', n(ev.clientY - (c.top + c.height / 2)).toFixed(2));
    }
  }, { passive: true });
}

luce(document.querySelector('.dx-tabs'), 'button');
// Filo di luce sul bordo di ricerca, filtri e schede (create anche dopo il caricamento: ascolto sul documento).
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  document.addEventListener('pointermove', (ev) => {
    const el = ev.target.closest && ev.target.closest('.pillola, .pf, .card');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--bx', (ev.clientX - r.left) + 'px');
    el.style.setProperty('--by', (ev.clientY - r.top) + 'px');
  }, { passive: true });
}
// Cursore «Esagerazione»: il riempimento del binario segue il valore (--p), anche se il valore cambia da codice.
const esag = document.getElementById('esag-r');
if (esag) {
  const mn = +esag.min, mx = +esag.max, ta = document.getElementById('esag-t');
  if (ta) for (const v of [1, 3, 5, 7, 10]) {
    const q = (v - mn) / (mx - mn), i = document.createElement('span');
    i.style.left = `calc(${q * 100}% + ${(0.5 - q).toFixed(3)} * var(--th))`; i.textContent = v; i.dataset.v = v;
    if (q < 0.04) i.className = 'ini'; else if (q > 0.96) i.className = 'fin';
    ta.append(i);
  }
  const p = () => {
    esag.style.setProperty('--p', ((esag.value - mn) / (mx - mn) * 100) + '%');
    if (ta) for (const i of ta.children) i.classList.toggle('on', +i.dataset.v === +esag.value);
  };
  esag.addEventListener('input', p);
  esag.addEventListener('change', p);
  p();
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  Object.defineProperty(esag, 'value', { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); p(); } });
}
// Legenda in mappa: la luce segue il cursore sul riquadro e sulla voce (filtro, interruttore, titolo) sotto il mouse.
luce(document.querySelector('.legenda'), 'button, summary, label.interr');
// Pannello filtri: stessa luce della legenda, sul riquadro e sul campo sotto il mouse.
luce(document.getElementById('pannello-filtri'), 'input, #azzera');
luce(document.querySelector('.linguetta'), 'button');
// Modale informazioni: la luce segue il cursore sul foglio.
luce(document.getElementById('fonti'), 'button');
