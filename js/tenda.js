// "Tenda" verticale lungo il tracciato per la vista 3D (puro, testato con node --test).
import { creaPercorso, percorsoPuntoA } from './geo.js';

export function creaTenda(input, profilo, opz = {}) {
  const larg = opz.larghezza_m ?? 3, margine = opz.margine_m ?? 10, modo = opz.modo ?? 'quota';
  const { d, q } = profilo;
  const lung = d[d.length - 1];
  if (d.length < 2 || !(lung > 0)) return [];
  const P = Array.isArray(input) ? creaPercorso([input], [[0, lung]]) : input;
  const validi = q.filter(v => v != null);
  const qmin = validi.length ? Math.min(...validi) : 0, qmax = validi.length ? Math.max(...validi) : 0;
  // altezza_max_m: il dislivello della via viene riscalato a questa altezza (come la fascia 2D adatta il profilo al pannello)
  const scala = opz.altezza_max_m && qmax > qmin ? opz.altezza_max_m / (qmax - qmin) : 1;
  // passo_m: ricampiona il profilo a fette sottili con quota interpolata, cosi' la cima del muro sale e scende senza scalini
  let dd = d, qq = q;
  if (opz.passo_m > 0) {
    const N = Math.min(Math.max(Math.ceil(lung / opz.passo_m), 2), 3000);
    dd = []; qq = [];
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * lung;
      let k = 0; while (k < d.length - 2 && d[k + 1] < x) k++;
      const a = q[k], b = q[k + 1];
      dd.push(x);
      qq.push(a == null || b == null || d[k + 1] <= d[k] ? null : a + (b - a) * Math.min(Math.max((x - d[k]) / (d[k + 1] - d[k]), 0), 1));
    }
    if (opz.liscia !== false) {   // media mobile su 5 campioni: toglie i denti del DTM senza spostare i massimi in modo visibile
      const g = qq.slice();
      for (let i = 0; i < g.length; i++) {
        let somma = 0, n = 0;
        for (let j = Math.max(0, i - 2); j <= Math.min(g.length - 1, i + 2); j++) if (g[j] != null) { somma += g[j]; n++; }
        qq[i] = g[i] == null ? null : somma / n;
      }
    }
  }
  const out = [];
  for (let k = 0; k < dd.length - 1; k++) {
    if (qq[k] == null || qq[k + 1] == null || dd[k + 1] <= dd[k]) continue;
    const p0 = percorsoPuntoA(P, dd[k]), p1 = percorsoPuntoA(P, dd[k + 1]);
    const lat = (p0[1] + p1[1]) / 2, kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
    let dx = (p1[0] - p0[0]) * kx, dy = (p1[1] - p0[1]) * ky;
    const l = Math.hypot(dx, dy);
    if (l === 0) { dx = 1; dy = 0; } else { dx /= l; dy /= l; }
    const off = [-dy * larg / kx, dx * larg / ky];
    const qm = (qq[k] + qq[k + 1]) / 2;
    const h = modo === 'pendenza'
      ? Math.max(Math.abs(qq[k + 1] - qq[k]) / (dd[k + 1] - dd[k]) * 100 * 2, 1)
      : (qm - qmin) * scala + margine;
    const a = [p0, p1, [p1[0] + off[0], p1[1] + off[1]], [p0[0] + off[0], p0[1] + off[1]]];
    out.push({ type: 'Feature', properties: { h, q: qm, da: dd[k], a: dd[k + 1] },
      geometry: { type: 'Polygon', coordinates: [[...a, a[0]]] } });
  }
  return out;
}

// Etichette di quota minima e massima della via, nei punti in cui si trovano (per la vista 3D).
export function etichetteTenda(input, profilo) {
  const { d, q } = profilo, lung = d[d.length - 1];
  if (d.length < 2 || !(lung > 0)) return [];
  const P = Array.isArray(input) ? creaPercorso([input], [[0, lung]]) : input;
  let imin = -1, imax = -1;
  q.forEach((v, i) => { if (v == null) return; if (imin < 0 || v < q[imin]) imin = i; if (imax < 0 || v > q[imax]) imax = i; });
  if (imin < 0 || imin === imax) return [];
  const f = (i, testo) => ({ type: 'Feature', properties: { testo, m: d[i] }, geometry: { type: 'Point', coordinates: percorsoPuntoA(P, d[i]) } });
  return [f(imin, `min ${Math.round(q[imin])} m`), f(imax, `max ${Math.round(q[imax])} m`)];
}
