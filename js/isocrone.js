// Isocrone a piedi con pendenza: classifiche dei territori (funzioni pure, testate con node --test).
// Dati: data/isocrone.json (scripts/isocrone.py). «Piatto» = tempo con pendenza zero; «corretto» = tempo di Tobler nel verso più lento tra andata e ritorno.
export const POP_MIN = 200;   // sotto questa popolazione (nella fascia scelta) il territorio va in fondo e si segnala «poco affidabile»

// Mezzo di trasporto: «piedi» sta al primo livello dei dati, gli altri in `dati.profili[mezzo]` (stessa forma: comune, livelli).
export const perMezzo = (dati, mezzo) => (!dati || !mezzo || mezzo === 'piedi' || !dati.profili?.[mezzo] ? dati : { ...dati, ...dati.profili[mezzo] });

const dec = (x, d = 1) => x.toFixed(d).replace('.', ',');

function misure(t, { cat, gruppo, soglia }, soglie) {
  const k = soglie.indexOf(soglia), pop = t.pop[gruppo], g = t[cat]?.[gruppo];
  if (k < 0 || !g || !pop) return null;
  const piatto = g.p.entro[k] / pop, corretto = g.c.entro[k] / pop;
  const dmin = g.p.media != null && g.c.media != null ? g.c.media - g.p.media : null;
  return { pop, piatto, corretto, perdita: Math.max(piatto - corretto, 0), senza: Math.max(1 - corretto, 0), senza_persone: Math.max(pop - g.c.entro[k], 0), persone: Math.max(g.p.entro[k] - g.c.entro[k], 0), dmin, nr: g.c.nr / pop, media_p: g.p.media, media_c: g.c.media };
}

export function etichetta(m, soglia, criterio) {
  const pt = x => `${Math.round(x * 100)}%`;
  const delta = m.dmin != null && Math.abs(m.dmin) >= 0.05 ? ` · ${m.dmin > 0 ? '+' : '−'}${dec(Math.abs(m.dmin))} min in media` : '';
  if (criterio === 'persone') return `${Math.round(m.persone).toLocaleString('it-IT')} residenti in meno entro ${soglia}′ (${pt(m.piatto)} → ${pt(m.corretto)})${delta}`;
  if (criterio === 'senza') return `${Math.round(m.senza_persone).toLocaleString('it-IT')} residenti (${pt(m.senza)}) senza il servizio entro ${soglia}′ con la pendenza · a piano ${pt(1 - m.piatto)}`;
  return `entro ${soglia}′: ${pt(m.piatto)} a piano → ${pt(m.corretto)} con la pendenza${delta}`;
}

// Presentazione a tre livelli (valore grande · scala · riga secondaria), uguale alle altre classifiche.
function presenta(m, opz) {
  const pt = x => `${Math.round(x * 100)}%`, sg = opz.soglia;
  const delta = m.dmin != null && Math.abs(m.dmin) >= 0.05 ? ` · ${m.dmin > 0 ? '+' : '−'}${dec(Math.abs(m.dmin))} min in media` : '';
  if (opz.criterio === 'persone') return { grande: Math.round(m.persone).toLocaleString('it-IT'), riga: `residenti in meno entro ${sg}′ (${pt(m.piatto)} → ${pt(m.corretto)})${delta}`, pieno: null, scala: 'scala relativa al massimo' };
  if (opz.criterio === 'senza') return { grande: pt(m.senza), riga: `${Math.round(m.senza_persone).toLocaleString('it-IT')} residenti senza il servizio entro ${sg}′ · a piano ${pt(1 - m.piatto)}`, pieno: m.senza, scala: 'scala 0–100%' };
  return { grande: pt(m.perdita), riga: `fuori soglia per la pendenza · entro ${sg}′: ${pt(m.piatto)} a piano → ${pt(m.corretto)}${delta}`, pieno: m.perdita, scala: 'scala 0–100%' };
}

// Criteri di ordinamento: «quota» = quota di residenti che la pendenza porta fuori soglia (predefinito);
// «persone» = quanti residenti in numero assoluto; «senza» = quota di residenti senza il servizio entro la soglia, comunque (i «deserti»).
export const CRITERI = { quota: r => r.perdita, persone: r => r.persone, senza: r => r.senza };

export function righe(dati, livello, opz) {
  const crit = CRITERI[opz.criterio] || CRITERI.quota;
  const lista = dati?.livelli?.[livello];
  if (!lista?.length) return [];
  const soglie = dati.parametri.soglie_min;
  const out = lista.map(t => ({ id: t.id, nome: t.nome, ...misure(t, opz, soglie) })).filter(r => r.pop);
  for (const r of out) { r.affidabile = r.pop >= POP_MIN; r.etichetta = etichetta(r, opz.soglia, opz.criterio); Object.assign(r, presenta(r, opz)); }
  out.sort((a, b) => (b.affidabile - a.affidabile) || (crit(b) - crit(a)));
  const max = Math.max(0, ...out.filter(r => r.affidabile).map(crit)) || Math.max(0, ...out.map(crit));
  for (const r of out) r.barra = max ? Math.min(crit(r) / max, 1) : 0;
  return out;
}

export function sintesi(dati, opz) {
  if (!dati?.comune) return null;
  const m = misure(dati.comune, opz, dati.parametri.soglie_min);
  return m && { ...m, etichetta: etichetta(m, opz.soglia) };
}
