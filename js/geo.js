// Geometria lineare su coordinate [lon, lat] (puro, testato con node --test).

const R = 6371008.8, RAD = Math.PI / 180;

export function distanze(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    const [x1, y1] = coords[i - 1], [x2, y2] = coords[i];
    const a = Math.sin((y2 - y1) * RAD / 2) ** 2
      + Math.cos(y1 * RAD) * Math.cos(y2 * RAD) * Math.sin((x2 - x1) * RAD / 2) ** 2;
    cum.push(cum[i - 1] + 2 * R * Math.asin(Math.sqrt(a)));
  }
  return cum;
}

export function puntoA(coords, cum, f) {
  const m = f * cum[cum.length - 1];
  for (let i = 1; i < cum.length; i++) {
    if (m <= cum[i]) {
      const t = cum[i] === cum[i - 1] ? 0 : (m - cum[i - 1]) / (cum[i] - cum[i - 1]);
      return [coords[i - 1][0] + t * (coords[i][0] - coords[i - 1][0]),
        coords[i - 1][1] + t * (coords[i][1] - coords[i - 1][1])];
    }
  }
  return coords[coords.length - 1];
}

export function sottolinea(coords, cum, f0, f1) {
  const tot = cum[cum.length - 1], m0 = f0 * tot, m1 = f1 * tot;
  const out = [puntoA(coords, cum, f0)];
  for (let i = 0; i < coords.length; i++) if (cum[i] > m0 && cum[i] < m1) out.push(coords[i]);
  out.push(puntoA(coords, cum, f1));
  return out;
}

// Punto piu vicino sulla linea: proiezione piana locale (equirettangolare attorno al punto).
export function proiettaSuLinea(coords, cum, punto) {
  const k = Math.cos(punto[1] * RAD) * R * RAD, h = R * RAD;
  const tot = cum[cum.length - 1];
  let migliore = { frac: 0, distanza_m: Infinity };
  for (let i = 1; i < coords.length; i++) {
    const ax = (coords[i - 1][0] - punto[0]) * k, ay = (coords[i - 1][1] - punto[1]) * h;
    const bx = (coords[i][0] - punto[0]) * k, by = (coords[i][1] - punto[1]) * h;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.min(Math.max(-(ax * dx + ay * dy) / l2, 0), 1);
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < migliore.distanza_m) {
      const m = cum[i - 1] + t * (cum[i] - cum[i - 1]);
      migliore = { frac: tot > 0 ? m / tot : 0, distanza_m: d };
    }
  }
  if (!Number.isFinite(migliore.distanza_m)) migliore.distanza_m = 0;
  return migliore;
}

// ── Percorso a parti ────────────────────────────────────────────────────────
// Una via e un insieme di parti (linee [lon,lat][]) in sequenza, senza ponti fra l'una e l'altra.
// `pezzi[i] = [d0, d1]` e l'intervallo di distanza (m, nell'unita del profilo) occupato dalla parte i.

export function creaPercorso(parti, pezzi) {
  const cum = parti.map(distanze);
  if (!pezzi) {
    pezzi = []; let cur = 0;
    cum.forEach((c, i) => { if (i) cur += 0.02; pezzi.push([cur, cur + c[c.length - 1]]); cur += c[c.length - 1]; });
  }
  return { parti, cum, pezzi, lung: pezzi.length ? pezzi[pezzi.length - 1][1] : 0 };
}

const frazione = (z, m) => (z[1] === z[0] ? 0 : Math.min(Math.max((m - z[0]) / (z[1] - z[0]), 0), 1));

export function percorsoPuntoA(P, m) {
  m = Math.min(Math.max(m, 0), P.lung);
  let i = P.pezzi.findIndex(z => m <= z[1]);
  if (i < 0) i = P.pezzi.length - 1;
  return puntoA(P.parti[i], P.cum[i], frazione(P.pezzi[i], m));
}

// Ritaglia [m0, m1]: nuovo percorso con le sole parti che lo toccano, distanze ripartite da 0.
export function percorsoSotto(P, m0, m1) {
  const lo = Math.min(m0, m1), hi = Math.max(m0, m1), parti = [], pezzi = [];
  P.pezzi.forEach((z, i) => {
    const a = Math.max(z[0], lo), b = Math.min(z[1], hi);
    if (b <= a || z[1] === z[0]) return;
    parti.push(sottolinea(P.parti[i], P.cum[i], frazione(z, a), frazione(z, b)));
    pezzi.push([a - lo, b - lo]);
  });
  return creaPercorso(parti, pezzi);
}

export function percorsoProietta(P, punto) {
  let migliore = { m: 0, distanza_m: Infinity };
  P.parti.forEach((parte, i) => {
    const r = proiettaSuLinea(parte, P.cum[i], punto);
    if (r.distanza_m < migliore.distanza_m) {
      const z = P.pezzi[i];
      migliore = { m: z[0] + r.frac * (z[1] - z[0]), distanza_m: r.distanza_m };
    }
  });
  if (!Number.isFinite(migliore.distanza_m)) migliore.distanza_m = 0;
  return migliore;
}

export const percorsoPunti = P => P.parti.flat();
