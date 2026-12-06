// Pendenza × incidenti: funzioni pure (testate con node --test). Dati: data/incidenti.json (scripts/incidenti_vie.py).
// Gli incidenti non sono mai punti: solo conteggi per anno, per classe di pendenza e per via.
export const CLASSI = [['agevole', 'fino al 5%'], ['impegnativa', '5–8%'], ['difficile', '8–12%'], ['non accessibile', 'oltre il 12%']];
export const COLORI_CLASSE = { agevole: '#2a9d8f', impegnativa: '#e9c46a', difficile: '#e76f51', 'non accessibile': '#9d0208' };
export const GRUPPI = { tutte: 'classi', principali: 'classi_principali', locali: 'classi_locali' };

const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
const mig = n => Math.round(n).toLocaleString('it-IT');

// Una voce per ogni anno del periodo, anche per quelli che la fonte non ha: restano «mancante», non zero.
export function annate(dati) {
  const c = dati?.citta;
  if (!c) return [];
  const manc = new Set(dati.anni_mancanti || []);
  const righe = dati.anni.map((anno, i) => ({ anno, mancante: manc.has(anno), n: c.n[i], gravi: c.gravi[i], mortali: c.mortali[i] }));
  const max = Math.max(1, ...righe.filter(r => !r.mancante).map(r => r.n));
  return righe.map(r => ({ ...r, barra: r.mancante ? 0 : r.n / max }));
}

export function righeClassi(dati, gruppo = 'tutte') {
  const cl = dati?.[GRUPPI[gruppo]];
  if (!cl) return [];
  const max = Math.max(0, ...CLASSI.map(([id]) => cl[id]?.tasso || 0));
  return CLASSI.map(([id, nome]) => {
    const r = cl[id] || {};
    return { id, nome, km: r.km ?? 0, n: r.n ?? 0, gravi: r.gravi ?? 0, tasso: r.tasso, barra: max && r.tasso ? r.tasso / max : 0,
      etichetta: r.tasso == null ? 'nessuna via' : `${num(r.tasso, 2)} incidenti/km l’anno · ${mig(r.n)} incidenti su ${num(r.km)} km`,
      grande: r.tasso == null ? '—' : num(r.tasso, 2), riga: r.tasso == null ? 'nessuna via' : `incidenti/km l’anno · ${mig(r.n)} incidenti su ${num(r.km)} km` };
  });
}

// Frase di lettura: quante volte il tasso delle vie piane supera quello delle vie con pendenza oltre il 5%.
export function lettura(dati, gruppo = 'tutte') {
  const cl = dati?.[GRUPPI[gruppo]];
  if (!cl) return null;
  const ripide = ['impegnativa', 'difficile', 'non accessibile'].map(c => cl[c]);
  const km = ripide.reduce((s, r) => s + (r?.km || 0), 0), n = ripide.reduce((s, r) => s + (r?.n || 0), 0);
  const piane = cl.agevole;
  if (!km || !piane?.km || !n) return null;
  const tr = n / km / dati.n_anni, tp = piane.n / piane.km / dati.n_anni;
  const rapporto = tp / tr;
  return { tasso_piane: tp, tasso_ripide: tr, rapporto,
    testo: rapporto >= 1.2 ? `Sulle vie con pendenza oltre il 5% gli incidenti per km sono ${num(rapporto, 1)} volte meno frequenti che sulle vie piane (${num(tr, 2)} contro ${num(tp, 2)} l’anno).`
      : rapporto <= 1 / 1.2 ? `Sulle vie con pendenza oltre il 5% gli incidenti per km sono ${num(1 / rapporto, 1)} volte più frequenti che sulle vie piane (${num(tr, 2)} contro ${num(tp, 2)} l’anno).`
      : `Tasso simile fra vie piane e vie con pendenza oltre il 5% (${num(tp, 2)} contro ${num(tr, 2)} incidenti per km l’anno).` };
}

// Le vie più pericolose: per km (gravità pesata) oppure in totale. `serie` = incidenti per anno, con «mancante» sull'anno che la fonte non ha.
export function classificaVie(dati, per = 'km') {
  const lista = per === 'totale' ? dati?.classifica_totale : dati?.classifica_km;
  if (!lista?.length) return [];
  const val = r => (per === 'totale' ? r.pesata : r.gravita_km);
  const max = Math.max(...lista.map(val)) || 1;
  const manc = new Set(dati.anni_mancanti || []);
  return lista.map((r, i) => ({ ...r, rango: i + 1, barra: val(r) / max,
    serie: r.anni.map((n, k) => ({ anno: dati.anni[k], n, mancante: manc.has(dati.anni[k]) })),
    etichetta: `${mig(r.n)} incidenti · ${r.gravi} gravi${r.mortali ? ` · ${r.mortali} mortali` : ''} · ${num(r.tasso, 1)} per km l’anno`,
    grande: mig(r.n), riga: `incidenti · ${r.gravi} gravi${r.mortali ? ` · ${r.mortali} mortali` : ''} · ${num(r.tasso, 1)} per km l’anno` }));
}

// Per la scheda della via: incidenti totali e per anno (o null se la via non ne ha).
export function incidentiVia(dati, id) {
  const v = dati?.vie?.[id];
  if (!v) return null;
  const manc = dati.anni_mancanti || [];
  return { n: v.n, gravi: v.g, mortali: v.m, anni: v.a.map((n, k) => ({ anno: dati.anni[k], n, mancante: manc.includes(dati.anni[k]) })) };
}

// Incidenti per senso di marcia (senso unico, misto, doppio senso, dal campo `su` di data/vie.json) e fascia di pendenza (fino al 5% / oltre).
// Stessa regola di scripts/incidenti_lib.py `aggrega_classi`: solo strade con classe di pendenza, tasso = incidenti per km di via per anno.
// Il verso di marcia degli incidenti non è nella fonte: si confronta il tipo di strada, non salita contro discesa.
const PRINCIPALI = new Set(['motorway', 'motorway_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link']);
const LOCALI = new Set(['residential', 'unclassified', 'living_street']);
export const FILTRO_GRUPPO = { tutte: () => true, principali: v => PRINCIPALI.has(v.tipo), locali: v => LOCALI.has(v.tipo) };
export function righeSenso(dati, vie, gruppo = 'tutte', sensoDi) {
  if (!dati?.vie || !vie?.length) return [];
  const ok = FILTRO_GRUPPO[gruppo] || FILTRO_GRUPPO.tutte, nomi = ['senso unico', 'misto', 'doppio senso'];
  const acc = Object.fromEntries(nomi.map(n => [n, { piane: { km: 0, n: 0 }, ripide: { km: 0, n: 0 } }]));
  for (const v of vie) {
    if (v.categoria !== 'strada' || !CLASSI.some(([id]) => id === v.classe) || !ok(v)) continue;
    const a = acc[sensoDi(v)]?.[v.classe === 'agevole' ? 'piane' : 'ripide'];
    if (!a) continue;
    a.km += v.lunghezza_m / 1000; a.n += dati.vie[v.id]?.n || 0;
  }
  const tasso = a => (a.km ? a.n / a.km / dati.n_anni : null);
  const sorgenti = Object.values(acc).map(x => Math.max(tasso(x.piane) || 0, tasso(x.ripide) || 0, 0));
  const max = Math.max(...sorgenti, 0);
  return nomi.map(nome => {
    const { piane, ripide } = acc[nome], km = piane.km + ripide.km, n = piane.n + ripide.n, t = km ? n / km / dati.n_anni : null;
    const f = a => (tasso(a) == null ? '—' : num(tasso(a), 2));
    return { nome, km, n, tasso: t, tasso_piane: tasso(piane), tasso_ripide: tasso(ripide), barra: max && t ? t / max : 0,
      grande: t == null ? '—' : num(t, 2),
      riga: t == null ? 'nessuna via' : `incidenti/km l’anno · ${mig(n)} su ${num(km)} km · fino al 5%: ${f(piane)} · oltre il 5%: ${f(ripide)}` };
  });
}
