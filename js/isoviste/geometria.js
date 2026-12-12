// Isoviste 2D: geometria pura su metri locali (x = est, y = nord). Testata con node --test.
import { creaPercorso, percorsoPuntoA } from '../geo.js';

const RAD = Math.PI / 180, R_TERRA = 6371008.8, CELLA = 50;

// Proiezione piana attorno a un punto: sulle poche centinaia di metri di una via l'errore è trascurabile.
export function proiezione([lon0, lat0]) {
  const ky = R_TERRA * RAD, kx = ky * Math.cos(lat0 * RAD);
  return {
    xy: ([lon, lat]) => [(lon - lon0) * kx, (lat - lat0) * ky],
    lonlat: ([x, y]) => [lon0 + x / kx, lat0 + y / ky],
  };
}

// Indice a griglia: ogni edificio ({anelli, h}, in metri) sta nelle celle toccate dal suo riquadro.
export function creaIndice(poligoni) {
  const celle = new Map();
  for (const p of poligoni) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const anello of p.anelli) for (const [x, y] of anello) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let i = Math.floor(x0 / CELLA); i <= Math.floor(x1 / CELLA); i++) {
      for (let j = Math.floor(y0 / CELLA); j <= Math.floor(y1 / CELLA); j++) {
        const k = `${i},${j}`;
        if (!celle.has(k)) celle.set(k, []);
        celle.get(k).push(p);
      }
    }
  }
  return {
    vicini([x, y], r) {
      const out = new Set();
      for (let i = Math.floor((x - r) / CELLA); i <= Math.floor((x + r) / CELLA); i++) {
        for (let j = Math.floor((y - r) / CELLA); j <= Math.floor((y + r) / CELLA); j++) for (const p of celle.get(`${i},${j}`) || []) out.add(p);
      }
      return out;
    },
  };
}

// Pari-dispari su tutti gli anelli: cortili e buchi risultano fuori.
export function inAnelli([x, y], anelli) {
  let dentro = false;
  for (const a of anelli) {
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i], [xj, yj] = a[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dentro = !dentro;
    }
  }
  return dentro;
}

// Il punto sta in una delle geometrie GeoJSON (Polygon o MultiPolygon).
export const inPoligoni = (p, geometrie) => geometrie.some(g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).some(anelli => inAnelli(p, anelli)));

export function dentroEdificio(punto, indice) {
  for (const p of indice.vicini(punto, 0)) if (inAnelli(punto, p.anelli)) return true;
  return false;
}

// Poligono visibile in lon/lat (anello chiuso), dalle distanze dei raggi: la sola geometria per area e alone.
export function poligonoVisto(origine, d) {
  const pr = proiezione(origine), passo = 2 * Math.PI / d.length;
  const anello = Array.from(d, (r, k) => pr.lonlat([r * Math.sin(k * passo), r * Math.cos(k * passo)]));
  anello.push(anello[0]);
  return anello;
}

// Azimut al centro della sequenza più lunga (anche a cavallo del nord) di raggi alla distanza massima.
function direzioneAperta(d) {
  const n = d.length;
  let max = 0;
  for (const v of d) max = Math.max(max, v);
  const libero = i => d[i % n] >= max - 0.01;
  let chiuso = 0;
  while (chiuso < n && libero(chiuso)) chiuso++;
  if (chiuso === n) return { azimut: null, d: max };
  let migliore = 0, inizio = 0, lung = 0;
  for (let i = chiuso + 1; i <= chiuso + n; i++) {
    if (!libero(i)) { lung = 0; continue; }
    lung++;
    if (lung > migliore) { migliore = lung; inizio = i - lung + 1; }
  }
  return { azimut: ((inizio + (migliore - 1) / 2) * 360 / n) % 360, d: max };
}

// Seni e coseni dei raggi, calcolati una volta per ogni numero di raggi.
const tavole = new Map();
function direzioni(raggi) {
  if (!tavole.has(raggi)) {
    const a = Array.from({ length: raggi }, (_, k) => k * 2 * Math.PI / raggi);
    tavole.set(raggi, { sin: a.map(Math.sin), cos: a.map(Math.cos) });
  }
  return tavole.get(raggi);
}

// Ogni incontro tra i raggi da (px, py) e i muri di un poligono: segna(raggio, distanza).
function incroci(px, py, anelli, sin, cos, segna) {
  const raggi = sin.length, passo = 360 / raggi;
  for (const a of anelli) {
    for (let i = 1; i < a.length; i++) {
      const ax = a[i - 1][0] - px, ay = a[i - 1][1] - py, bx = a[i][0] - px, by = a[i][1] - py;
      const ex = bx - ax, ey = by - ay, num = ax * ey - ay * ex;
      // si provano solo i raggi compresi nell'arco sotto cui il punto vede il muro
      const za = Math.atan2(ax, ay) / RAD, delta = ((Math.atan2(bx, by) / RAD - za + 540) % 360) - 180;
      const da = delta >= 0 ? za : za + delta;
      for (let j = Math.ceil((da - 1e-7) / passo); j <= Math.floor((da + Math.abs(delta) + 1e-7) / passo); j++) {
        const k = ((j % raggi) + raggi) % raggi;
        const den = sin[k] * ey - cos[k] * ex;
        if (Math.abs(den) < 1e-9) continue;
        const u = num / den;
        if (u > 0) segna(k, u);
      }
    }
  }
}

/* La sommità di `bersagli` (edifici {anelli, h}) spunta sopra gli ostacoli? Occhio a `occhio` m, devono sporgere almeno `margine` m.
   Le altezze partono dal suolo: `z` è la quota di ogni edificio, `zp` quella di chi guarda (se manca una delle due, tra loro il terreno è piatto).
   Contano solo le sommità più alte dell'occhio: un edificio visto dall'alto non è «sopra i tetti».
   Un ostacolo di altezza ignota copre; il terreno in mezzo e gli alberi non contano. */
export function sopraITetti(p, bersagli, indice, { raggio, raggi }, { occhio, margine }, zp = null) {
  // quota di un edificio rispetto a chi guarda
  const base = e => (zp == null || e.z == null ? 0 : e.z - zp);
  const { sin, cos } = direzioni(raggi);
  const vicino = new Map();   // raggio → {u, soglia}: primo muro del bersaglio e pendenza da superare
  for (const b of bersagli) {
    if (b.h == null) continue;
    incroci(p[0], p[1], b.anelli, sin, cos, (k, u) => {
      const soglia = (base(b) + b.h - occhio - margine) / u;
      if (u <= raggio && soglia > 0 && !(vicino.get(k)?.u <= u)) vicino.set(k, { u, soglia });
    });
  }
  if (!vicino.size) return false;
  const lontano = Math.max(...[...vicino.values()].map(v => v.u));
  for (const e of indice.vicini(p, lontano)) {
    if (bersagli.includes(e)) continue;
    incroci(p[0], p[1], e.anelli, sin, cos, (k, u) => {
      const v = vicino.get(k);
      if (v && u < v.u - 0.01 && (e.h == null || (base(e) + e.h - occhio) / u >= v.soglia)) vicino.delete(k);
    });
    if (!vicino.size) return false;
  }
  return true;
}

// Isovista di un punto: raggio i = azimut i·360/raggi da nord in senso orario.
// d = distanza vista; h = altezza della facciata colpita (NaN se libero o altezza ignota).
export function isovista([px, py], indice, { raggio, raggi }) {
  const passo = 360 / raggi;
  const d = new Float32Array(raggi).fill(raggio), h = new Float32Array(raggi).fill(NaN);
  const { sin, cos } = direzioni(raggi);
  for (const p of indice.vicini([px, py], raggio)) {
    incroci(px, py, p.anelli, sin, cos, (k, u) => { if (u < d[k]) { d[k] = u; h[k] = p.h ?? NaN; } });
  }
  let somma = 0;
  for (let k = 0; k < raggi; k++) somma += d[k] * d[(k + 1) % raggi];
  const mezzoSeno = Math.sin(passo * RAD) / 2;
  const area = mezzoSeno * somma;
  // apertura: area vista sul cerchio pieno (lo stesso poligono a `raggi` lati, così lo spazio vuoto dà 100%)
  return { d, h, area, apertura: area / (mezzoSeno * raggi * raggio * raggio) * 100, direzione: direzioneAperta(d) };
}

// Un punto ogni `passo` metri più l'arrivo, con le distanze del profilo altimetrico (stesse parti e pezzi).
export function campiona(parti, pezzi, passo) {
  const P = creaPercorso(parti, pezzi);
  const out = [];
  for (let m = 0; m < P.lung - 0.01; m += passo) out.push({ m, lonlat: percorsoPuntoA(P, m) });
  out.push({ m: P.lung, lonlat: percorsoPuntoA(P, P.lung) });
  return out;
}
