// Profilo altimetrico: logica pura (testata con node --test).
import { distanze } from './geo.js';

export function quotaA(p, m) {
  const { d, q } = p;
  if (!d.length || m < d[0] || m > d[d.length - 1]) return null;
  const esatto = d.indexOf(m);
  if (esatto >= 0) return q[esatto];
  for (let i = 0; i < d.length - 1; i++) {
    if (m >= d[i] && m <= d[i + 1]) {
      if (q[i] == null || q[i + 1] == null) return null;
      const t = d[i + 1] === d[i] ? 0 : (m - d[i]) / (d[i + 1] - d[i]);
      return q[i] + t * (q[i + 1] - q[i]);
    }
  }
  return null;
}

// Parametri dichiarati (gli stessi di scripts/dislivello.py): isteresi del dislivello e base della pendenza massima.
export const SOGLIA_M = 3;
export const BASE_PEND_M = 20;

// Salita e discesa con isteresi: le oscillazioni sotto `soglia` non contano. Vale sempre
// salita - discesa = q[ultimo] - q[0]. Stesso algoritmo di scripts/dislivello.py (salita_discesa).
export function salitaDiscesa(q, soglia = SOGLIA_M) {
  if (q.length < 2) return [0, 0];
  let sal = 0, des = 0, trend = 0, hi = q[0], lo = q[0], ref = q[0], ext = q[0];
  for (let k = 1; k < q.length; k++) {
    const v = q[k];
    if (trend === 0) {
      hi = Math.max(hi, v); lo = Math.min(lo, v);
      if (soglia > 0 && v - lo >= soglia) { des += q[0] - lo; trend = 1; ref = lo; ext = v; }
      else if (soglia > 0 && hi - v >= soglia) { sal += hi - q[0]; trend = -1; ref = hi; ext = v; }
      else if (soglia === 0 && v !== q[0]) { trend = v > q[0] ? 1 : -1; ref = q[0]; ext = v; }
    } else if (trend === 1) {
      if (v > ext) ext = v;
      else if (ext - v >= soglia) { sal += ext - ref; trend = -1; ref = ext; ext = v; }
    } else {
      if (v < ext) ext = v;
      else if (v - ext >= soglia) { des += ref - ext; trend = 1; ref = ext; ext = v; }
    }
  }
  const u = q[q.length - 1];
  if (trend === 0) { const dd = u - q[0]; if (dd >= 0) sal = dd; else des = -dd; }
  else if (trend === 1) { sal += ext - ref; des += ext - u; }
  else { des += ref - ext; sal += u - ext; }
  return [sal, des];
}

// Pendenza massima (%) su una base di almeno `base` m; sui tratti piu' corti, quella del tratto intero.
export function pendMaxRidotta(d, q, base = BASE_PEND_M) {
  const n = d.length;
  if (n < 2 || d[n - 1] <= d[0]) return null;
  if (d[n - 1] - d[0] < base) return Math.abs(q[n - 1] - q[0]) / (d[n - 1] - d[0]) * 100;
  let best = 0, j = 0;
  for (let i = 0; i < n; i++) {
    if (j < i) j = i;
    while (j < n && d[j] < d[i] + base) j++;
    if (j >= n) break;
    best = Math.max(best, Math.abs(q[j] - q[i]) / (d[j] - d[i]) * 100);
  }
  return best;
}

// Pendenze locali (%) sull'intera via, su basi di almeno `base` m, solo nei tratti con quota: una voce per intervallo
// di campionamento, {len, pend}. Alla base si arriva allargando la finestra attorno all'intervallo; ai margini si accorcia.
// Qui raggruppate per segmento con quota (un buco di quota interrompe la sequenza); `pendenzeLocali` le appiattisce.
export function pendenzeLocaliPerSegmento(p, base = BASE_PEND_M) {
  const out = [];
  for (const [i, j] of p.segmenti || []) {
    const ds = p.d.slice(i, j + 1), qs = p.q.slice(i, j + 1), n = ds.length, seg = [];
    for (let k = 0; k < n - 1; k++) {
      let a = k, b = k + 1;
      while (ds[b] - ds[a] < base && (a > 0 || b < n - 1)) { if (a > 0) a--; if (ds[b] - ds[a] < base && b < n - 1) b++; }
      const len = ds[k + 1] - ds[k];
      if (len > 0 && ds[b] > ds[a]) seg.push({ len, pend: Math.abs(qs[b] - qs[a]) / (ds[b] - ds[a]) * 100 });
    }
    out.push(seg);
  }
  return out;
}
export const pendenzeLocali = (p, base = BASE_PEND_M) => pendenzeLocaliPerSegmento(p, base).flat();

// Barriere di pendenza, screening sulle soglie del D.M. 236/1989 (attuato dal D.P.R. 503/1996) per i percorsi pedonali esterni:
// pendenza longitudinale di norma ≤ 5%; fino all'8% con un ripiano di sosta (almeno 1,50 m) ogni 15 m al 5%, ogni 10 m all'8% (intervallo
// ridotto in proporzione); oltre l'8% si esce dai limiti delle rampe (ammesso solo negli adeguamenti di edifici esistenti).
// Un «tratto» è una sequenza continua di intervalli oltre la soglia, dentro un segmento con quota; sotto MIN_TRATTO_M è un raccordo o un errore di quota.
export const SOGLIA_ORDINARIA_PCT = 5, SOGLIA_RAMPA_PCT = 8, MIN_TRATTO_M = 10;
export const intervalloRipianoM = pend => 15 - 5 * (Math.min(Math.max(pend, SOGLIA_ORDINARIA_PCT), SOGLIA_RAMPA_PCT) - SOGLIA_ORDINARIA_PCT) / 3;   // 15 m al 5%, 10 m all'8% e oltre
export const ESITI_NORMA = ['nessuna barriera di pendenza', 'ammessa con ripiani di sosta', 'oltre i limiti delle rampe'];

export function barrierePendenza(p) {
  const segs = pendenzeLocaliPerSegmento(p), lung = segs.flat().reduce((s, v) => s + v.len, 0);
  if (!lung) return null;
  const tratti = [];   // {len, max}: tratti continui oltre il 5%
  for (const seg of segs) {
    let cur = null;
    for (const v of seg) {
      if (v.pend > SOGLIA_ORDINARIA_PCT) { cur ??= { len: 0, max: 0, oltre8: 0 }; cur.len += v.len; cur.max = Math.max(cur.max, v.pend); if (v.pend > SOGLIA_RAMPA_PCT) cur.oltre8 += v.len; }
      else if (cur) { tratti.push(cur); cur = null; }
    }
    if (cur) tratti.push(cur);
  }
  const veri = tratti.filter(t => t.len >= MIN_TRATTO_M);
  const piu = (f, g) => veri.reduce((b, t) => (f(t) > b.m ? { m: f(t), pct: g(t) } : b), { m: 0, pct: null });
  const r5 = piu(t => t.len, t => t.max), r8 = piu(t => t.oltre8, t => t.max);
  const ripiani = veri.reduce((n, t) => n + Math.max(0, Math.ceil(t.len / intervalloRipianoM(t.max) - 1e-9) - 1), 0);
  return {
    esito: r8.m >= MIN_TRATTO_M ? 2 : veri.length ? 1 : 0,
    tratti5: veri.length, tratto5_m: r5.m, tratto5_pct: r5.pct, tratto8_m: r8.m >= MIN_TRATTO_M ? r8.m : 0, tratto8_pct: r8.m >= MIN_TRATTO_M ? r8.pct : null, ripiani, lung_valida_m: lung,
  };
}

export const SOGLIE_PCT = [5, 8, 12];

// Percentile (0-1) pesato sulla lunghezza: la pendenza sotto cui sta la quota `f` del percorso.
export function percentilePesato(voci, f) {
  const tot = voci.reduce((s, v) => s + v.len, 0);
  if (!tot) return null;
  let acc = 0;
  for (const v of [...voci].sort((x, y) => x.pend - y.pend)) { acc += v.len; if (acc >= f * tot) return v.pend; }
  return null;
}

// Sinuosita': lunghezza del tracciato / distanza in linea d'aria tra i due estremi (1 = rettilineo).
// Per gli anelli (estremi a meno di 10 m) il rapporto non ha senso: null.
export function sinuosita(parti) {
  const cum = parti.map(distanze), lung = cum.reduce((s, c) => s + (c.length ? c[c.length - 1] : 0), 0);
  const a = parti[0]?.[0], z = parti.at(-1)?.at(-1);
  if (!a || !z || lung <= 0) return null;
  const corda = distanze([a, z])[1];
  return corda < 10 ? null : lung / corda;
}

// Indicatori di scheda per la via intera. `parti` = le linee del tracciato in [lon, lat].
export function indicatoriVia(p, parti) {
  const loc = pendenzeLocali(p), lungValida = loc.reduce((s, v) => s + v.len, 0);
  if (!lungValida) return null;
  let salita = 0, discesa = 0;
  for (const [i, j] of p.segmenti) { const [s, e] = salitaDiscesa(p.q.slice(i, j + 1)); salita += s; discesa += e; }
  const pendMedia = (salita + discesa) / lungValida * 100, sin = parti?.length ? sinuosita(parti) : null;
  return {
    p90_pct: percentilePesato(loc, 0.9),
    ruvidita_m_km: salita / lungValida * 1000,
    oltre_m: Object.fromEntries(SOGLIE_PCT.map(t => [t, loc.filter(v => v.pend > t).reduce((s, v) => s + v.len, 0)])),
    lung_valida_m: lungValida,
    sinuosita: sin,
    sin_pend: sin == null ? null : sin * pendMedia,
  };
}

// Ciclabilita': per ogni mezzo si legge il 90° percentile della pendenza locale (basi di 20 m) contro tre soglie.
// Livelli: 0 facile, 1 praticabile, 2 faticosa, 3 non adatta. Soglie di screening, non normative.
export const BANDE_CICLO_PCT = [3, 5, 8, 12];
export const LIVELLI_CICLO = ['facile', 'praticabile', 'faticosa', 'non adatta'];
export const MEZZI_CICLO = [
  { id: 'bici', nome: 'Bici muscolare', soglie: [3, 5, 8] },
  { id: 'ebike', nome: 'E-bike', soglie: [8, 12, 15] },
  { id: 'monopattino', nome: 'Monopattino elettrico', soglie: [5, 8, 12] },
];
const livelloCiclo = (pend, soglie) => { const k = soglie.findIndex(t => pend <= t); return k < 0 ? 3 : k; };

// Categoria per il filtro mappa, dal solo p90: stessa logica di `assistenza_utile` in ciclabilita().
export const CATEGORIE_CICLO = ['adatta alla bici', 'serve l’e-bike', 'difficile anche in e-bike'];
export function categoriaCiclo(p90) {
  if (p90 == null) return null;
  const [bici, ebike] = MEZZI_CICLO.map(m => livelloCiclo(p90, m.soglie));
  return bici <= 1 ? CATEGORIE_CICLO[0] : ebike <= 1 ? CATEGORIE_CICLO[1] : CATEGORIE_CICLO[2];
}

export function ciclabilita(p) {
  const loc = pendenzeLocali(p), lung = loc.reduce((s, v) => s + v.len, 0);
  if (!lung) return null;
  const bande_m = new Array(BANDE_CICLO_PCT.length + 1).fill(0);
  for (const v of loc) { const k = BANDE_CICLO_PCT.findIndex(t => v.pend <= t); bande_m[k < 0 ? BANDE_CICLO_PCT.length : k] += v.len; }
  const p90 = percentilePesato(loc, 0.9);
  const mezzi = MEZZI_CICLO.map(m => ({ id: m.id, nome: m.nome, livello: livelloCiclo(p90, m.soglie) }));
  const [bici, ebike] = mezzi;
  return { p90_pct: p90, lung_valida_m: lung, bande_m, mezzi, assistenza_utile: bici.livello >= 2 && ebike.livello <= 1 };
}

export function statisticheTratto(p, da, a) {
  const lo = Math.min(da, a), hi = Math.max(da, a);
  const sp = sottoProfilo(p, lo, hi);
  let salita = 0, discesa = 0, lungValida = 0, pmax = 0;
  for (const [i, j] of sp.segmenti) {
    const ds = sp.d.slice(i, j + 1), qs = sp.q.slice(i, j + 1);
    const [s, e] = salitaDiscesa(qs);
    salita += s; discesa += e; lungValida += ds[ds.length - 1] - ds[0];
    pmax = Math.max(pmax, pendMaxRidotta(ds, qs) ?? 0);
  }
  return {
    lunghezza_m: hi - lo,
    salita_m: salita,
    discesa_m: discesa,
    pend_media_pct: lungValida > 0 ? ((salita + discesa) / lungValida) * 100 : 0,
    pend_max_pct: pmax,
  };
}

// Ritaglia il profilo su [m0, m1]: estremi interpolati, distanze ripartite da 0, segmenti ricalcolati.
export function sottoProfilo(p, m0, m1) {
  const lo = Math.min(m0, m1), hi = Math.max(m0, m1);
  const d = [lo], q = [quotaA(p, lo)];
  for (let i = 0; i < p.d.length; i++) {
    if (p.d[i] > lo && p.d[i] < hi) { d.push(p.d[i]); q.push(p.q[i]); }
  }
  if (hi > lo) { d.push(hi); q.push(quotaA(p, hi)); }
  const segmenti = [];
  for (let i = 0; i < q.length;) {
    if (q[i] == null) { i++; continue; }
    let j = i;
    while (j + 1 < q.length && q[j + 1] != null) j++;
    if (j > i) segmenti.push([i, j]);
    i = j + 1;
  }
  return { d: d.map(x => x - lo), q, segmenti };
}
