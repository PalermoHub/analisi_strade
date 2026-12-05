// Residenti sulle vie oltre il limite di pendenza: classifiche dei territori (funzioni pure, testate con node --test).
// Dati: data/residenti_pendenza.json (scripts/residenti_pendenza.py). Ogni fascia è [entro, incerto, oltre] il limite.
export const POP_MIN = 200;   // sotto questa popolazione il territorio va in fondo e si segnala «pochi residenti»

const it = n => Math.round(n).toLocaleString('it-IT');
const pct = x => `${Math.round(x * 100)}%`;

function misure(t, { uso, gruppo }) {
  const pop = t.pop?.[gruppo], f = t[uso]?.[gruppo];
  if (!pop || !f) return null;
  const [entro, incerto, oltre] = f;
  return { pop, entro, incerto, oltre, senza: t.senza?.[gruppo] ?? 0, quota: oltre / pop, quota_incerta: incerto / pop };
}

export function etichetta(m) {
  return `${it(m.oltre)} residenti oltre il limite (${pct(m.quota)})${m.incerto ? ` · altri ${it(m.incerto)} nell’incertezza` : ''}`;
}

export function righe(dati, livello, opz) {
  const lista = dati?.livelli?.[livello];
  if (!lista?.length) return [];
  const out = lista.map(t => ({ id: t.id, nome: t.nome, vie: (t.top || []).map(([id]) => id), ...misure(t, opz) })).filter(r => r.pop);
  for (const r of out) { r.affidabile = r.pop >= POP_MIN; r.etichetta = etichetta(r);
    r.grande = pct(r.quota); r.riga = `${it(r.oltre)} residenti oltre il limite${r.incerto ? ` · altri ${it(r.incerto)} nell’incertezza` : ''}`; r.dettaglio = ''; r.pieno = Math.min(r.quota, 1); r.scala = 'scala 0–100% dei residenti'; }
  out.sort((a, b) => (b.affidabile - a.affidabile) || (b.oltre - a.oltre));
  const max = Math.max(0, ...out.filter(r => r.affidabile).map(r => r.oltre)) || Math.max(0, ...out.map(r => r.oltre));
  for (const r of out) r.barra = max ? Math.min(r.oltre / max, 1) : 0;
  return out;
}

export function sintesi(dati, opz) {
  if (!dati?.comune) return null;
  const m = misure(dati.comune, opz);
  return m && { ...m, etichetta: etichetta(m) };
}
