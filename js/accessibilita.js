// Classifiche dell'indice di accessibilità universale (funzioni pure, testate con node --test).
// Dati: data/accessibilita.json (scripts/indice_accessibilita.py). Vista B = «quanto è inaccessibile»
// (quota di rete oltre il limite di pendenza), vista C = «dove intervenire prima» (priorità cumulata).
export const COLORI_LIVELLO = { buono: '#2f8f5b', discreto: '#c9a227', scarso: '#e07b39', critico: '#b3261e' };

const num = (x, d = 1) => x.toFixed(d).replace('.', ',');

export function righe(dati, livello, vista) {
  const lista = dati?.classifiche?.[livello];
  if (!lista?.length) return [];
  const valore = r => (vista === 'C' ? r.priorita : r.quota_oltre);
  const ord = [...lista].sort((a, b) => (b.affidabile - a.affidabile) || (valore(b) - valore(a)));
  const max = Math.max(0, ...lista.filter(r => r.affidabile).map(valore)) || Math.max(0, ...lista.map(valore));
  return ord.map(r => ({
    id: r.id, nome: r.nome, valore: valore(r), affidabile: r.affidabile,
    km_critici: r.km_critici, km_critici_prudente: r.km_critici_prudente, fondo_noto: r.fondo_noto, km_oltre: r.km_oltre, quota_critica: r.quota_critica, quota_oltre: r.quota_oltre,
    vie: (vista === 'C' ? r.top_vie : r.vie_oltre) || [],
    barra: max ? Math.min(valore(r) / max, 1) : 0,
    // presentazione a tre livelli: valore grande · riga secondaria · dettaglio nell'espansione; in B la barra è in scala vera 0–100%
    grande: vista === 'C' ? num(r.priorita) : `${num(r.quota_oltre * 100, 0)}%`,
    riga: vista === 'C' ? 'indice di priorità' : `${num(r.km_oltre)} km oltre il 5% · fondo noto ${Math.round(r.fondo_noto * 100)}%`,
    dettaglio: vista === 'C' ? '' : `Vie scarse o critiche: ${num(r.km_critici)} km (fino a ${num(r.km_critici_prudente ?? r.km_critici)} km nell’ipotesi prudente).`,
    pieno: vista === 'C' ? null : Math.min(r.quota_oltre, 1), scala: vista === 'C' ? 'scala relativa al massimo' : 'scala 0–100%',
    etichetta: vista === 'C'
      ? `priorità ${num(r.priorita)}`
      : `${num(r.quota_oltre * 100, 0)}% della rete oltre il 5% · ${num(r.km_oltre)} km (vie scarse o critiche: ${num(r.km_critici)} km, fino a ${num(r.km_critici_prudente ?? r.km_critici)} nell’ipotesi prudente) · fondo noto ${Math.round(r.fondo_noto * 100)}%`,
  }));
}

export function schedaVia(dati, id) {
  const v = dati?.vie?.[id];
  return v ? { b: v.b, b_lo: v.b_lo, b_hi: v.b_hi, livello: v.l, livello_lo: v.ll, fondo_noto: v.fn, c: v.c } : null;
}

// Testo per la card «Strada». Il fondo è solo una penalità: se non è noto lo diciamo, non lo diamo per buono.
export function testoAccessibilita(a) {
  if (!a) return null;
  const r = Math.round;
  return { valore: `${r(a.b)} su 100 · ${a.livello}`, margine: `margine ${r(a.b_lo)}–${r(a.b_hi)}${a.livello_lo && a.livello_lo !== a.livello ? ` · nell’ipotesi peggiore: ${a.livello_lo}` : ''}`,
    nota: a.fondo_noto < 0.5 ? `Fondo non rilevato su ${r((1 - a.fondo_noto) * 100)}% della via: il punteggio non lo conta come buono né come cattivo.` : null };
}
