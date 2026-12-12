// Che cosa c'è attorno alla via (strade Walkably, luoghi, alberi, verde, costa), indicizzato in metri.
import { creaIndice, dentroEdificio, isovista } from './geometria.js?v=2';
import { SOGLIE, CATEGORIE } from './config.js?v=4';

const RAD = Math.PI / 180;
const angolo = a => ((a % 360) + 360) % 360;

function distanzaSegmento([px, py], [ax, ay], [bx, by]) {
  const ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / l)) : 0;
  return Math.hypot(px - ax - t * ex, py - ay - t * ey);
}

// Il tratto più vicino entro `entro` metri, o null.
export function trattoVicino(p, indice, entro) {
  let migliore = null, min = entro;
  for (const s of indice.vicini(p, entro)) {
    const l = s.anelli[0];
    for (let i = 1; i < l.length; i++) {
      const d = distanzaSegmento(p, l[i - 1], l[i]);
      if (d <= min) { min = d; migliore = s; }
    }
  }
  return migliore;
}

// Alberi entro il lato dalla via, per ogni campione: conteggio ogni 100 m nella finestra attorno al punto.
export function alberiLungo(campioni, xy, alberi, lung) {
  const indice = creaIndice(alberi.map(a => ({ anelli: [[a]], xy: a })));
  const vicini = new Map();   // albero → progressive dei campioni che lo hanno a tiro
  campioni.forEach((c, i) => {
    for (const a of indice.vicini(xy[i], SOGLIE.alberiLato)) {
      if (Math.hypot(a.xy[0] - xy[i][0], a.xy[1] - xy[i][1]) > SOGLIE.alberiLato) continue;
      if (!vicini.has(a)) vicini.set(a, []);
      vicini.get(a).push(c.m);
    }
  });
  const liste = [...vicini.values()];
  return m => {
    const n = liste.filter(ms => ms.some(x => Math.abs(x - m) <= SOGLIE.alberiLungo)).length;
    const finestra = Math.min(lung, m + SOGLIE.alberiLungo) - Math.max(0, m - SOGLIE.alberiLungo);
    return n / Math.max(finestra, SOGLIE.alberiLungo) * 100;
  };
}

// I raggi che incontrano il verde prima di una facciata (tutti, se il punto è nel verde).
export function toccaVerde(p, iso, indiceVerde, indiceAlberi, cfg) {
  const n = iso.d.length, prato = new Uint8Array(n), alberi = new Uint8Array(n);
  if (dentroEdificio(p, indiceVerde)) prato.fill(1);
  else {
    const g = isovista(p, indiceVerde, cfg).d;
    for (let k = 0; k < n; k++) prato[k] = g[k] < iso.d[k] ? 1 : 0;
  }
  // per la bussola contano anche gli alberi nel raggio (entro 5°)
  alberi.set(prato);
  for (const a of indiceAlberi.vicini(p, cfg.raggio)) {
    const dx = a.xy[0] - p[0], dy = a.xy[1] - p[1], dist = Math.hypot(dx, dy), az = angolo(Math.atan2(dx, dy) / RAD);
    for (let j = -2; j <= 2; j++) {
      const k = (Math.round(az * n / 360) + j + n) % n;
      if (dist <= iso.d[k]) alberi[k] = 1;
    }
  }
  return { prato, verso: alberi };
}

// Luoghi visibili: entro 60 m e dentro l'isovista, oppure a 5 m da un punto colpito dai raggi.
export function luoghiVisibili(p, iso, indiceLuoghi, raggio) {
  const n = iso.d.length;
  const colpi = [];
  iso.d.forEach((d, k) => { if (d < raggio && d <= SOGLIE.luoghi + SOGLIE.facciata) colpi.push([p[0] + d * Math.sin(k * 2 * Math.PI / n), p[1] + d * Math.cos(k * 2 * Math.PI / n)]); });
  const out = [];
  for (const l of indiceLuoghi.vicini(p, SOGLIE.luoghi)) {
    const dx = l.xy[0] - p[0], dy = l.xy[1] - p[1], dist = Math.hypot(dx, dy);
    if (dist > SOGLIE.luoghi) continue;
    const az = angolo(Math.atan2(dx, dy) / RAD);
    if (dist <= iso.d[Math.round(az * n / 360) % n] || colpi.some(c => Math.hypot(c[0] - l.xy[0], c[1] - l.xy[1]) <= SOGLIE.facciata)) out.push({ ...l, az });
  }
  return out;
}

export const categorie = bisogni => Object.keys(CATEGORIE).flatMap(k => (bisogni?.[k] || []).map(([lon, lat, nome, tipo]) => ({ lonlat: [lon, lat], nome, tipo, cat: +k })));
