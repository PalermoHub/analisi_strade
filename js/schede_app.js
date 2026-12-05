// Barra a schede per telefono: apre le linguette del pannello destro.
// Non duplica la logica: inoltra il clic ai controlli che già esistono.
const barra = document.getElementById('schede-app');
if (barra) {
  const area = document.getElementById('area'), linguetta = document.getElementById('linguetta');
  const aperto = () => area.classList.contains('dx-aperto');
  const tabs = [...barra.querySelectorAll('[data-tab]')].map(b => [b, document.getElementById(b.dataset.tab)]);

  barra.addEventListener('click', e => {
    const b = e.target.closest('button[data-az]');
    if (!b) return;
    if (!b.dataset.tab) { if (aperto()) linguetta.click(); return; }   // Mappa: chiude il pannello
    const tab = document.getElementById(b.dataset.tab);
    if (aperto() && tab.getAttribute('aria-selected') === 'true') { linguetta.click(); return; }   // stessa voce: spegne
    if (!aperto()) linguetta.click();
    tab.click();
  });

  function aggiorna() {
    let attiva = 'mappa';
    if (aperto()) for (const [b, t] of tabs) if (t.getAttribute('aria-selected') === 'true') attiva = b.dataset.az;
    for (const b of barra.querySelectorAll('button[data-az]')) {
      if (b.dataset.az === attiva) { b.setAttribute('aria-current', 'true'); b.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } else b.removeAttribute('aria-current');
    }
  }
  const oss = new MutationObserver(aggiorna);
  oss.observe(area, { attributes: true, attributeFilter: ['class'] });
  for (const [, t] of tabs) oss.observe(t, { attributes: true, attributeFilter: ['aria-selected'] });
  aggiorna();
}

// Foglio dal basso (telefono): titolo, chiusura col trattino o trascinando verso il basso.
{
  const dx = document.getElementById('dx'), testa = document.getElementById('dx-sheet-testa');
  const area = document.getElementById('area'), linguetta = document.getElementById('linguetta');
  const titolo = document.getElementById('dx-titolo');
  const chiudi = () => { if (area.classList.contains('dx-aperto')) linguetta.click(); };
  const sel = () => document.querySelector('.dx [role=tab][aria-selected=true]');
  const agg = () => { const t = sel(); if (t) titolo.textContent = t.textContent.trim(); };
  new MutationObserver(agg).observe(document.querySelector('.dx-testa'), { attributes: true, subtree: true, attributeFilter: ['aria-selected'] });
  agg();
  document.getElementById('dx-misura-link').addEventListener('click', () => document.getElementById('tab-misura').click());

  let y0 = null, dy = 0, t0 = 0, mosso = false, daManiglia = false;
  testa.addEventListener('pointerdown', e => {
    if (e.target.closest('.dx-misura-link')) return;
    y0 = e.clientY; dy = 0; mosso = false; daManiglia = !!e.target.closest('.dx-maniglia'); t0 = e.timeStamp; testa.setPointerCapture(e.pointerId); dx.style.transition = 'none';
  });
  testa.addEventListener('pointermove', e => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0); if (dy > 4) mosso = true;
    dx.style.transform = `translateY(${dy}px)`;
  });
  const fine = e => {
    if (y0 === null) return;
    const veloce = dy / Math.max(1, e.timeStamp - t0) > 0.6;
    y0 = null; dx.style.transition = 'transform .2s cubic-bezier(.16,1,.3,1)';
    dx.style.transform = '';
    if ((!mosso && daManiglia) || dy > 90 || veloce) chiudi();   // tocco sul trattino o trascinamento = chiude
    setTimeout(() => { dx.style.transition = ''; }, 220);
  };
  document.getElementById('dx-maniglia').addEventListener('click', e => { if (e.detail === 0) chiudi(); });   // tastiera
  testa.addEventListener('pointerup', fine);
  testa.addEventListener('pointercancel', () => { y0 = null; dx.style.transform = ''; dx.style.transition = ''; });
}

// Filtri per territorio (telefono): il trattino chiude il pannello, anche trascinando verso il basso.
{
  const pf = document.getElementById('pannello-filtri'), testa = pf?.querySelector('.pf-testa'), bt = document.getElementById('b-filtri');
  if (testa && bt) {
    const chiudi = () => { if (!pf.hidden) bt.click(); };
    let y0 = null, dy = 0, t0 = 0, mosso = false, daManiglia = false;
    testa.addEventListener('pointerdown', e => {
      if (e.target.closest('#azzera')) return;
      y0 = e.clientY; dy = 0; mosso = false; daManiglia = !!e.target.closest('.pf-maniglia'); t0 = e.timeStamp;
      testa.setPointerCapture(e.pointerId); pf.style.transition = 'none';
    });
    testa.addEventListener('pointermove', e => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0); if (dy > 4) mosso = true;
      pf.style.transform = `translateY(${dy}px)`;
    });
    const fine = e => {
      if (y0 === null) return;
      const veloce = dy / Math.max(1, e.timeStamp - t0) > 0.6;
      y0 = null; pf.style.transition = ''; pf.style.transform = '';
      if ((!mosso && daManiglia) || dy > 70 || veloce) chiudi();
    };
    testa.addEventListener('pointerup', fine);
    testa.addEventListener('pointercancel', fine);
  }
}
