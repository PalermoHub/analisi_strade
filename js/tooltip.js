// Tooltip su tutti i pulsanti, solo con mouse (desktop). Usa l'attributo title:
// niente markup in più, accessibile, e non compare mai al tocco.
// Un pulsante che ha già un title non viene toccato.
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const testo = (b) => (b.textContent || '').replace(/\s+/g, ' ').trim();
  const TAB = {
    'tab-scheda': 'Profilo altimetrico della strada scelta',
    'tab-vista': 'Che cosa si vede da ogni punto della via (isoviste)',
    'tab-accessibilita': 'Quante vie hanno pendenze difficili, per territorio',
    'tab-isocrone': 'Quanto si raggiunge a piedi, in carrozzina, in bici o in e-bike',
    'tab-percorso': 'Percorso in carrozzina tra due punti, con pendenza massima regolabile',
    'tab-raggio': 'Strade raggiungibili a piedi da un punto in un tempo scelto, per profilo di cammino',
    'tab-incidenti': 'Incidenti stradali in relazione alla pendenza',
    'tab-misura': 'Come sono stati calcolati i valori',
  };
  const INFO = { fonti: 'Fonti dei dati', guida: 'Guida all’uso', credits: 'Crediti' };
  const AZ = { mappa: 'Torna alla mappa', scheda: 'Profilo della strada scelta', vista: 'Che cosa si vede dalla via', accessibilita: 'Accessibilità per territorio', isocrone: 'Raggiungibilità a piedi, in carrozzina, in bici o in e-bike', percorso: 'Percorso in carrozzina', incidenti: 'Incidenti per pendenza' };

  function descrivi(b) {
    if (b.id && TAB[b.id]) return TAB[b.id];
    const d = b.dataset;
    if (d.classe) return `Mostra solo le vie ${testo(b).replace(/\s*\d[\d.]*$/, '')}`;
    if (d.tipo === 'sentiero') return 'Mostra solo i sentieri';
    if (d.info) return INFO[d.info];
    if (d.az) return AZ[d.az];
    if (b.classList.contains('acc-opz')) {
      const g = b.closest('[role=group]')?.getAttribute('aria-label');
      return g ? `${g}: ${testo(b)}` : testo(b);
    }
    if (b.classList.contains('acc-btn')) return 'Apri o chiudi i dettagli';
    if (b.classList.contains('acc-via')) return 'Mostra questa via sulla mappa';
    if (b.classList.contains('btn-mappa')) return testo(b) === 'Mappa' ? 'Mostra sulla mappa' : 'Come sono stati calcolati i valori';
    if (b.classList.contains('azz')) return 'Rimuovi tutti i filtri attivi';
    if (b.id === 'azzera') return 'Rimuovi i filtri per territorio';
    if (b.id === 'dx-misura-link') return 'Come sono stati calcolati i valori';
    return b.getAttribute('aria-label') || testo(b);
  }

  function applica(radice) {
    for (const b of radice.querySelectorAll('button:not([title])')) {
      const t = descrivi(b);
      if (t) b.title = t;
    }
  }

  let atteso = false;
  const rimanda = () => { if (atteso) return; atteso = true; requestAnimationFrame(() => { atteso = false; applica(document); }); };
  applica(document);
  new MutationObserver(rimanda).observe(document.body, { childList: true, subtree: true });
}
