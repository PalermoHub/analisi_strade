// Percorso in carrozzina o con il passeggino: Dijkstra sul grafo di data/router_rete.json (scripts/isocrone.py, scrivi_router).
// Funzioni pure, testate con node --test. Il costo è il tempo di percorrenza (stesso modello delle isocrone «In carrozzina»);
// un arco è chiuso se è una scala o se la sua pendenza locale (su 20 m) supera il limite scelto.
export const LIMITE_STANDARD = 8;      // % — il riferimento delle rampe; l'utente lo cambia
export const LIMITE_MAX = 15;          // oltre non si cerca: la carrozzina non ci arriva comunque
const S_MAX = 0.40;                    // come in scripts/isocrone_lib.py: pendenze oltre il 40% contano come 40%

export const vTobler = s => 6 * Math.exp(-3.5 * Math.abs(s + 0.05)) / 3.6;                    // m/s, s = frazione con segno
export const vCarrozzina = s => 0.8 * Math.min(vTobler(s), vTobler(0));                  // m/s: 0,8 Tobler, mai più veloce che sul piano

// Grafo in forma compatta: archi[k] = [u, v, lunghezza_m, quota_u, quota_v, pmax_%, scala]; da ogni nodo si esce nei due versi.
export function creaGrafo({ nodi, archi, geom }) {
  const n = nodi.length / 2, grado = new Int32Array(n + 1);
  for (const a of archi) { grado[a[0] + 1]++; grado[a[1] + 1]++; }
  for (let i = 0; i < n; i++) grado[i + 1] += grado[i];
  const inizio = grado, riempito = new Int32Array(n), voce = new Int32Array(inizio[n]);   // voce = arco*2 + (0: da u a v, 1: da v a u)
  archi.forEach((a, k) => { voce[inizio[a[0]] + riempito[a[0]]++] = k * 2; voce[inizio[a[1]] + riempito[a[1]]++] = k * 2 + 1; });
  return { n, nodi, archi, geom, inizio, voce };
}

// Pendenza media dell'arco percorso nel verso `verso` (+1 da u a v, -1 da v a u), frazione; quota sconosciuta = 0.
export function pendenzaArco(a, verso) {
  if (a[3] == null || a[4] == null || !(a[2] > 0)) return 0;
  return Math.max(-S_MAX, Math.min(S_MAX, (a[4] - a[3]) / a[2] * verso));
}
export const chiuso = (a, limite) => a[6] === 1 || (a[5] ?? 0) > limite;
export const costoArco = (a, verso) => a[2] / vCarrozzina(pendenzaArco(a, verso));

// Piccolo heap binario di [costo, nodo].
export class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(x) { const a = this.a; a.push(x); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
}

// Percorso più rapido da `da` a `a` (indici di nodo) con pendenza locale ≤ `limite` (%; Infinity = nessun limite, le scale restano chiuse).
// Restituisce { passi: [[arco, verso], ...], ...statistiche } oppure null se i due nodi non sono collegati.
export function percorso(g, da, a, limite = LIMITE_STANDARD) {
  if (da === a) return { passi: [], ...statistiche(g, []) };
  const dist = new Float64Array(g.n).fill(Infinity), prima = new Int32Array(g.n).fill(-1), h = new Heap();
  dist[da] = 0; h.push([0, da]);
  while (h.size) {
    const [d, u] = h.pop();
    if (d > dist[u]) continue;
    if (u === a) break;
    for (let i = g.inizio[u]; i < g.inizio[u + 1]; i++) {
      const k = g.voce[i] >> 1, verso = (g.voce[i] & 1) ? -1 : 1, arco = g.archi[k];
      if (chiuso(arco, limite)) continue;
      const v = verso === 1 ? arco[1] : arco[0], nd = d + costoArco(arco, verso);
      if (nd < dist[v]) { dist[v] = nd; prima[v] = g.voce[i]; h.push([nd, v]); }
    }
  }
  if (!Number.isFinite(dist[a])) return null;
  const passi = [];
  for (let v = a; v !== da;) { const x = prima[v], k = x >> 1, verso = (x & 1) ? -1 : 1; passi.push([k, verso]); v = verso === 1 ? g.archi[k][0] : g.archi[k][1]; }
  passi.reverse();
  return { passi, ...statistiche(g, passi) };
}

export function statistiche(g, passi) {
  const r = { lunghezza_m: 0, tempo_s: 0, salita_m: 0, discesa_m: 0, pmax_pct: 0, senza_quota_m: 0, oltre5_m: 0 };
  for (const [k, verso] of passi) {
    const a = g.archi[k];
    r.lunghezza_m += a[2]; r.tempo_s += costoArco(a, verso); r.pmax_pct = Math.max(r.pmax_pct, a[5] ?? 0);
    if (a[5] > 5) r.oltre5_m += a[2];
    if (a[3] == null || a[4] == null) r.senza_quota_m += a[2];
    else { const dq = (a[4] - a[3]) * verso; if (dq > 0) r.salita_m += dq; else r.discesa_m -= dq; }
  }
  return r;
}

// Il limite intero più basso (da 1 a LIMITE_MAX) con cui i due nodi si collegano; null se nemmeno col massimo.
export function limiteMinimo(g, da, a, max = LIMITE_MAX) {
  for (let l = 1; l <= max; l++) if (percorso(g, da, a, l)) return l;
  return null;
}

// Nodo più vicino a un punto, entro `maxM` metri (distanza equirettangolare: basta a questa scala).
export function nodoVicino(g, lon, lat, maxM = 300) {
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
  let best = -1, bd = Infinity;
  for (let i = 0; i < g.n; i++) {
    const dx = (g.nodi[2 * i] - lon) * kx, dy = (g.nodi[2 * i + 1] - lat) * ky, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return best >= 0 && Math.sqrt(bd) <= maxM ? { nodo: best, dist_m: Math.sqrt(bd) } : null;
}

// Linea del percorso in [lon, lat]: ogni arco nel suo verso, senza ripetere i punti di giunzione.
export function lineaPercorso(g, passi) {
  const out = [];
  for (const [k, verso] of passi) {
    const f = g.geom[k], pts = [];
    for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1]]);
    if (verso < 0) pts.reverse();
    out.push(...(out.length ? pts.slice(1) : pts));
  }
  return out;
}

// Profilo altimetrico del percorso nella forma di js/grafico.js: {d, q, segmenti}; i tratti senza quota restano buchi (null).
export function profiloPercorso(g, passi) {
  const d = [0], q = [], seg = [];
  passi.forEach(([k, verso], i) => {
    const a = g.archi[k], qa = verso > 0 ? a[3] : a[4], qb = verso > 0 ? a[4] : a[3];
    if (i === 0) q.push(qa ?? null);
    d.push(d[d.length - 1] + a[2]); q.push(qb ?? null);
  });
  for (let i = 0; i < q.length;) {
    if (q[i] == null) { i++; continue; }
    let j = i; while (j + 1 < q.length && q[j + 1] != null) j++;
    if (j > i) seg.push([i, j]);
    i = j + 1;
  }
  return { d, q, segmenti: seg };
}

// Punto a distanza `m` lungo la linea (in proporzione alla sua lunghezza): per la sonda in mappa.
export function puntoLungoLinea(coords, m, lunghezza) {
  if (coords.length < 2 || !(lunghezza > 0)) return coords[0] || null;
  const kx = Math.cos(coords[0][1] * Math.PI / 180), cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + Math.hypot((coords[i][0] - coords[i - 1][0]) * kx, coords[i][1] - coords[i - 1][1]));
  const t = Math.max(0, Math.min(1, m / lunghezza)) * cum[cum.length - 1];
  let i = 1; while (i < cum.length - 1 && cum[i] < t) i++;
  const f = cum[i] === cum[i - 1] ? 0 : (t - cum[i - 1]) / (cum[i] - cum[i - 1]);
  return [coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * f, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * f];
}
