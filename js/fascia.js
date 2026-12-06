// Fascia-profilo disegnata in mappa, accanto al percorso (puro, testato con node --test).
// Calcolo in un piano metrico locale; l'output e GeoJSON in lon/lat.
import { quotaA } from './profilo.js';
import { creaPercorso, percorsoPuntoA, percorsoPunti } from './geo.js';

const KX = 111320, KY = 110540;

function passoBello(range, n) {
  const g = range / n, pot = 10 ** Math.floor(Math.log10(g || 1)), f = g / pot;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pot;
}
const linea = (coords, props = {}) => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } });
const poligono = (anello, props = {}) => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [anello.concat([anello[0]])] } });
const punto = (c, props = {}) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: c } });

// `input`: un percorso a parti (geo.creaPercorso) oppure, per comodita, una sola linea [lon,lat][].
// `bearing`: rotazione attuale della mappa (gradi); serve a scegliere il lato che sullo schermo sta in alto.
export function creaFascia(input, profilo, esag = null, bearing = 0) {
  const lungP = profilo.d[profilo.d.length - 1] || 1;
  const P = Array.isArray(input) ? creaPercorso([input], [[0, lungP]]) : input;
  const coords = percorsoPunti(P);
  const lon0 = coords.reduce((s, c) => s + c[0], 0) / coords.length;
  const lat0 = coords.reduce((s, c) => s + c[1], 0) / coords.length;
  const kx = KX * Math.cos(lat0 * Math.PI / 180);
  const aXY = c => [(c[0] - lon0) * kx, (c[1] - lat0) * KY];
  const aLL = (x, y) => [lon0 + x / kx, lat0 + y / KY];
  const pts = coords.map(aXY);

  // Asse principale (autovettore della covarianza), orientato inizio -> fine.
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  let u = [Math.cos(th), Math.sin(th)];
  const fine = pts[pts.length - 1], ini = pts[0];
  if (u[0] * (fine[0] - ini[0]) + u[1] * (fine[1] - ini[1]) < 0) u = [-u[0], -u[1]];
  const n = [-u[1], u[0]];
  const us = pts.map(p => p[0] * u[0] + p[1] * u[1]), ns = pts.map(p => p[0] * n[0] + p[1] * n[1]);
  let umin = Math.min(...us), umax = Math.max(...us);
  const nmin = Math.min(...ns), nmax = Math.max(...ns);
  const Lr = Math.max(umax - umin, 50);
  if (umax - umin < 50) { const c = (umin + umax) / 2; umin = c - Lr / 2; umax = c + Lr / 2; }

  // Angolo (gradi orari rispetto a est, nel piano della mappa) con cui scrivere i testi lungo l'asse; mai capovolto.
  const angAsse = -Math.atan2(u[1], u[0]) * 180 / Math.PI;
  let angTesto = angAsse, capovolto = false;
  if (angTesto > 90) { angTesto -= 180; capovolto = true; } else if (angTesto < -90) { angTesto += 180; capovolto = true; }
  // Rotazione della mappa con cui l'asse diventa orizzontale e leggibile da sinistra a destra (entro +-90 gradi, mai a testa in giu).
  const bearingLeggibile = angTesto;
  const gap = 0.08 * Lr;
  // Le quote crescono verso l'alto dello schermo (con la rotazione `bearing` della mappa), come nel grafico della scheda;
  // se "alto" non distingue i due lati (via ortogonale alla vista) si sceglie il lato meno ingombrato dal percorso.
  const su = [Math.sin(bearing * Math.PI / 180), Math.cos(bearing * Math.PI / 180)];
  const dSu = n[0] * su[0] + n[1] * su[1];
  const lato = Math.abs(dSu) > 0.3 ? (dSu > 0 ? 1 : -1) : (Math.abs(nmax) <= Math.abs(nmin) ? 1 : -1);
  const nBase = lato === 1 ? nmax + gap : nmin - gap;
  const H0 = 0.35 * Lr;
  const banda = 0.14 * Lr;          // fascia bianca sopra il profilo, per il titolo
  const validi = profilo.q.filter(v => v != null);
  const qmin = validi.length ? Math.min(...validi) : 0, qmax = validi.length ? Math.max(...validi) : 0;
  // Scala verticale: `esag` (numero) la sceglie l'utente (1 = scala reale); senza, il pannello si adatta al dislivello.
  // (il minimo di 10 m serve solo alla scala automatica: con l'esagerazione scelta darebbe un pannello altissimo sopra una via quasi piana)
  const r = Math.max(qmax - qmin, typeof esag === 'number' ? 1 : 10), qbase = qmin - 0.05 * r;
  const k = typeof esag === 'number' ? esag : H0 / (1.1 * r), H = k * 1.1 * r;
  const lung = profilo.d[profilo.d.length - 1] || 1;

  const xu = m => umin + (m / lung) * Lr;
  const nOf = q => nBase + lato * ((q == null ? qbase : q) - qbase) * k;
  const dalPiano = (xuv, nn) => aLL(xuv * u[0] + nn * n[0], xuv * u[1] + nn * n[1]);
  const pf = (m, q) => dalPiano(xu(m), nOf(q));

  function anelloArea(x0, x1) {
    const m = [x0, ...profilo.d.filter(d => d > x0 && d < x1), x1];
    return [...m.map(t => pf(t, quotaA(profilo, t))), ...m.slice().reverse().map(t => pf(t, null))];
  }
  function intervalli(da, a) {
    const lo = Math.min(da, a), hi = Math.max(da, a), dentro = [], fuori = [];
    for (const [i, j] of profilo.segmenti) {
      const s = profilo.d[i], e = profilo.d[j];
      const aggiungi = (arr, x0, x1, tipo) => { if (x1 - x0 > 1e-9) arr.push(poligono(anelloArea(x0, x1), { tipo })); };
      aggiungi(dentro, Math.max(s, lo), Math.min(e, hi), 'dentro');
      aggiungi(fuori, s, Math.min(e, lo), 'fuori');
      aggiungi(fuori, Math.max(s, hi), e, 'fuori');
    }
    return { dentro, fuori };
  }

  const f = {
    lato, invertita: u[0] < 0, bearing: bearingLeggibile, lunghezza_m: Lr, altezza_m: H, esagerazione: k,
    punto: pf,
    distanzaDa(c) {
      const [x, y] = aXY(c);
      const m = ((x * u[0] + y * u[1] - umin) / Lr) * lung;
      return Math.min(Math.max(m, 0), lung);
    },
    aree: intervalli,
    // Cresta del profilo a pezzi, ognuno con la pendenza reale (%) del suo tratto: serve a colorare la linea per classe.
    // `dentro` = 1 se il pezzo cade nel tratto scelto [da, a].
    pendenze(da, a) {
      const lo = Math.min(da, a), hi = Math.max(da, a), passo = Math.max(8, lung / 70), out = [];
      for (const [i, j] of profilo.segmenti) {
        const s0 = profilo.d[i], e0 = profilo.d[j];
        if (e0 - s0 < 1e-9) continue;
        const nP = Math.max(1, Math.round((e0 - s0) / passo));
        for (let c = 0; c < nP; c++) {
          const t0 = s0 + (e0 - s0) * c / nP, t1 = s0 + (e0 - s0) * (c + 1) / nP;
          const mezzo = (t1 - t0) / 2, w0 = Math.max(s0, t0 - mezzo), w1 = Math.min(e0, t1 + mezzo);
          const qa = quotaA(profilo, w0), qb = quotaA(profilo, w1);
          if (qa == null || qb == null || w1 - w0 < 1e-9) continue;
          const m = [t0, ...profilo.d.filter(d => d > t0 && d < t1), t1];
          const medio = (t0 + t1) / 2;
          out.push(linea(m.map(t => pf(t, quotaA(profilo, t))), { pend: Math.abs(qb - qa) / (w1 - w0) * 100, dentro: medio >= lo && medio <= hi ? 1 : 0 }));
        }
      }
      return out;
    },
    banda_m: banda,
    pannello: () => poligono([pf(0, null), pf(lung, null),
      dalPiano(xu(lung), nBase + lato * (H + banda)), dalPiano(xu(0), nBase + lato * (H + banda))]),
    base: () => linea([pf(0, null), pf(lung, null)]),
    lineaQuota: () => profilo.segmenti.map(([i, j]) => {
      const c = []; for (let t = i; t <= j; t++) c.push(pf(profilo.d[t], profilo.q[t]));
      return linea(c);
    }),
    guide() {
      if (!validi.length) return { linee: [], etichette: [] };
      const sq = passoBello(r, 4), linee = [], etichette = [];
      for (let v = Math.ceil(qmin / sq) * sq; v <= qmax + 1e-9; v += sq) {
        linee.push(linea([pf(0, v), pf(lung, v)], { testo: `${Math.round(v)} m` }));
        etichette.push(punto(pf(lung * 1.012, v), { testo: `${Math.round(v)} m`, ang: angTesto, ancora: capovolto ? 'right' : 'left' }));
      }
      return { linee, etichette };
    },
    // Etichetta con la quota (m = distanza nella fascia): sta nello spazio libero sopra la curva, collegata al suo punto da un filo.
    // Vicino ai bordi del pannello il testo si apre verso l'interno, altrimenti esce dal grafico.
    etichettaQuota(m, q, testo) {
      const x = xu(m), t = m / lung, alto = nBase + lato * (H + banda * 0.2);
      const verso = t < 0.15 ? 1 : t > 0.85 ? -1 : 0;
      const ancora = verso === 0 ? 'center' : (verso > 0) !== capovolto ? 'left' : 'right';
      return { punto: punto(dalPiano(x, alto), { testo, ang: angTesto, ancora }), filo: linea([pf(m, q), dalPiano(x, alto - lato * banda * 0.02)]) };
    },
    tacchetti() {
      const sd = passoBello(lung, 5), linee = [], etichette = [], filetti = [], punti = [];
      const km = lung >= 2000;
      for (let m = 0; m <= lung + 1e-9; m += sd) {
        const x = xu(m);
        linee.push(linea([dalPiano(x, nBase), dalPiano(x, nBase - lato * 0.012 * Lr)]));
        filetti.push(linea([dalPiano(x, nBase), percorsoPuntoA(P, m)]));
        punti.push(punto(dalPiano(x, nBase), { estremo: m === 0 ? 1 : 0 }));
        etichette.push(punto(dalPiano(x, nBase - lato * 0.012 * Lr), {
          testo: km ? `${+(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`, ang: angTesto }));
      }
      if (lung - (Math.floor(lung / sd + 1e-9) * sd) > 1e-6) punti.push(punto(dalPiano(xu(lung), nBase), { estremo: 1 }));   // anche la fine della via ha il suo punto
      return { linee, etichette, filetti, punti };
    },
    titolo: (testo, extra = {}) => punto(dalPiano((umin + umax) / 2, nBase + lato * (H + banda * 0.62)), { testo, ang: angTesto, ...extra }),
    collegamenti(da, a) {
      return [da, a].map(m => linea([percorsoPuntoA(P, m), pf(m, null)]));
    },
    limiti() {
      const tutti = [...coords];
      const raccogli = g => { const c = g.geometry.coordinates; (typeof c[0] === 'number' ? [c] : typeof c[0][0] === 'number' ? c : c.flat()).forEach(p => tutti.push(p)); };
      [f.pannello(), ...intervalli(0, lung).dentro, ...f.lineaQuota(), ...f.guide().linee, ...f.tacchetti().linee, ...f.tacchetti().etichette, f.titolo('')].forEach(raccogli);
      const xs = tutti.map(p => p[0]), ys = tutti.map(p => p[1]);
      return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
    },
  };
  return f;
}
