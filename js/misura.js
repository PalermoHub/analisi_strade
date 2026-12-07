// Modale «Come è stato misurato»: legge data/misura.json (generato da scripts/build_misura.py) e costruisce testo e tabelle.
const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };

// Tab «Come è stato misurato» del pannello destro (due tab: Scheda e Come è stato misurato).
export function creaMisura(base = '', { onApri, onTab } = {}) {
  const corpo = document.getElementById('tp-misura');
  const tabs = [...document.querySelectorAll('.dx-testa [role=tab]')];
  let caricato = false;

  function tabella(t) {
    const tb = el('table', 'misura-tab'), th = el('thead'), tr = el('tr');
    for (const h of t.intestazioni) tr.append(el('th', '', h));
    th.append(tr); tb.append(th);
    const bd = el('tbody');
    for (const r of t.righe) { const x = el('tr'); r.forEach((c, i) => x.append(el(i ? 'td' : 'th', '', c))); bd.append(x); }
    tb.append(bd);
    const w = el('div', 'misura-scorri'); w.append(tb); return w;
  }

  async function carica() {
    if (caricato) return;
    try {
      const d = await (await fetch(`${base}data/misura.json?v=2`)).json();
      corpo.replaceChildren(...d.sezioni.map((s, i) => {
        const sez = el('section', i === 0 ? 'misura-stato' : 'misura-sez');
        sez.append(el('h3', '', s.titolo));
        for (const p of s.testo || []) sez.append(el('p', '', p));
        if (s.tabella) sez.append(tabella(s.tabella));
        for (const n of s.note || []) sez.append(el('p', 'misura-nota', n));
        return sez;
      }), el('p', 'misura-nota', `Dati aggiornati al ${d.aggiornato}.`));
      caricato = true;
    } catch (e) {
      corpo.replaceChildren(el('p', 'misura-nota', 'Pagina non disponibile.'));
    }
  }

  // porta il tab attivo in vista dentro la barra (scorre solo la barra, non la pagina)
  const centra = t => { const l = t.parentElement; if (l && l.scrollWidth > l.clientWidth) l.scrollTo({ left: t.offsetLeft - (l.clientWidth - t.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  function tab(id) {
    for (const t of tabs) { const sel = t.id === `tab-${id}`; t.setAttribute('aria-selected', String(sel)); t.tabIndex = sel ? 0 : -1; if (sel) centra(t); document.getElementById(t.getAttribute('aria-controls')).hidden = !sel; }
    if (id === 'misura') carica();
    onTab?.(id);
  }
  const apri = () => { onApri?.(); tab('misura'); };
  for (const t of tabs) {
    t.addEventListener('click', () => tab(t.id.replace('tab-', '')));
    t.addEventListener('keydown', e => {      // tablist da tastiera: frecce, Home, Fine
      const i = tabs.indexOf(t), n = tabs.length;
      const j = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault(); tabs[j].focus(); tab(tabs[j].id.replace('tab-', ''));
    });
  }
  // Frecce ‹ › della barra dei tab: compaiono solo se i tab non stanno tutti.
  const lista = document.querySelector('.dx-testa [role=tablist]'), frecce = [...document.querySelectorAll('.dx-freccia')];
  const aggFrecce = () => {
    const [prec, succ] = frecce; if (!lista || !prec) return;
    prec.hidden = lista.scrollLeft < 2;
    succ.hidden = lista.scrollLeft + lista.clientWidth >= lista.scrollWidth - 2;
    lista.classList.toggle('sfuma-sx', !prec.hidden); lista.classList.toggle('sfuma-dx', !succ.hidden);   // sfumatura ai bordi dove c'è altro da scorrere
  };
  for (const f of frecce) f.addEventListener('click', () => lista.scrollBy({ left: Number(f.dataset.dir) * lista.clientWidth * 0.7 }));
  lista?.addEventListener('scroll', aggFrecce, { passive: true });
  new ResizeObserver(aggFrecce).observe(lista);
  // Scorrimento orizzontale: rotella (verticale → orizzontale) e trascinamento col mouse; il tocco è già nativo.
  lista?.addEventListener('wheel', e => {
    if (lista.scrollWidth <= lista.clientWidth) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    e.preventDefault(); lista.scrollBy({ left: d, behavior: 'instant' });
  }, { passive: false });
  let trasc = null, mosso = false;
  lista?.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    trasc = { x: e.clientX, s: lista.scrollLeft }; mosso = false;
  });
  addEventListener('pointermove', e => {
    if (!trasc) return;
    const dx = e.clientX - trasc.x;
    if (!mosso && Math.abs(dx) < 5) return;
    mosso = true; lista.style.scrollBehavior = 'auto'; lista.style.scrollSnapType = 'none'; lista.style.cursor = 'grabbing';
    lista.scrollLeft = trasc.s - dx;
  });
  addEventListener('pointerup', () => {
    if (!trasc) return;
    trasc = null; lista.style.scrollBehavior = lista.style.scrollSnapType = lista.style.cursor = '';
  });
  lista?.addEventListener('click', e => { if (mosso) { e.stopPropagation(); e.preventDefault(); mosso = false; } }, true);
  aggFrecce(); addEventListener('load', () => { aggFrecce(); const a = tabs.find(t => t.getAttribute('aria-selected') === 'true'); if (a) centra(a); });
  for (const b of document.querySelectorAll('.testata [data-apri-misura]')) b.addEventListener('click', apri);
  return { apri, tab };
}
