// Isoviste in mappa, parte pura: linea lungo la via, punto più vicino, riquadro della tela dell'alone.
const M_GRADO = 111195;

// Un tratto per ogni coppia di punti consecutivi; non si scavalcano i punti scartati né lo stacco tra due parti della via.
export function linea(punti, pezzi, passo) {
  const parte = m => pezzi.findIndex(z => m <= z[1] + 1e-6);
  const features = [];
  for (let i = 1; i < punti.length; i++) {
    const a = punti[i - 1], b = punti[i];
    if (b.m - a.m > passo + 0.01 || parte(a.m) !== parte(b.m)) continue;
    features.push({ type: 'Feature', properties: { apertura: a.apertura, voto: a.voto ?? -1 }, geometry: { type: 'LineString', coordinates: [a.lonlat, b.lonlat] } });
  }
  return { type: 'FeatureCollection', features };
}

export function piuVicino(punti, [lon, lat]) {
  const k = Math.cos(lat * Math.PI / 180);
  let i = -1, d = Infinity;
  punti.forEach((p, n) => {
    const x = Math.hypot((p.lonlat[0] - lon) * k, p.lonlat[1] - lat) * M_GRADO;
    if (x < d) { d = x; i = n; }
  });
  return { i, d };
}

// Il punto delle linee (parti di una via) più vicino a `lonlat`, anche a metà di un tratto, con la distanza in metri.
export function agganciaLinee(parti, [lon, lat]) {
  const k = Math.cos(lat * Math.PI / 180);
  let d = Infinity, lonlat = null;
  for (const parte of parti) {
    for (let i = 1; i < parte.length; i++) {
      const [ax, ay] = parte[i - 1], [bx, by] = parte[i];
      const vx = (bx - ax) * k, vy = by - ay, l2 = vx * vx + vy * vy;
      const t = l2 ? Math.max(0, Math.min(1, ((lon - ax) * k * vx + (lat - ay) * vy) / l2)) : 0;
      const q = [ax + (bx - ax) * t, ay + vy * t];
      const x = Math.hypot((q[0] - lon) * k, q[1] - lat) * M_GRADO;
      if (x < d) { d = x; lonlat = q; }
    }
  }
  return { d, lonlat };
}

// Trascinando il punto: la via tra `candidate` (quelle sotto il dito) nettamente più vicina di quella corrente, o null.
// Il margine evita di saltare sulla traversa agli incroci o per una sbandata di pochi metri.
export function altraVia(candidate, lonlat, corrente, margine) {
  let qui = agganciaLinee(corrente.parti, lonlat).d, scelta = null, d = Infinity;
  for (const c of candidate) {
    const x = agganciaLinee(c.parti, lonlat).d;
    if (c.id === corrente.id) qui = Math.min(qui, x);
    else if (x < d) { d = x; scelta = c; }
  }
  return scelta && d + margine < qui ? scelta : null;
}

const mercatore = lat => Math.asinh(Math.tan(lat * Math.PI / 180));

// Tela per gli anelli dati: circa un pixel al metro, con il lato lungo limitato. `angoli` nell'ordine voluto da MapLibre.
export function tela(anelli, latoMax = 2048) {
  let o = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const a of anelli) for (const [lon, lat] of a) { o = Math.min(o, lon); e = Math.max(e, lon); s = Math.min(s, lat); n = Math.max(n, lat); }
  const w = (e - o) * M_GRADO * Math.cos(s * Math.PI / 180), h = (n - s) * M_GRADO;
  const scala = Math.min(1, latoMax / Math.max(w, h));
  const larghezza = Math.max(1, Math.round(w * scala)), altezza = Math.max(1, Math.round(h * scala));
  const y0 = mercatore(n), y1 = mercatore(s);
  return {
    larghezza, altezza,
    angoli: [[o, n], [e, n], [e, s], [o, s]],
    px: ([lon, lat]) => [(lon - o) / (e - o) * larghezza, (y0 - mercatore(lat)) / (y0 - y1) * altezza],
  };
}

// Sigla a otto direzioni di un azimut (gradi da nord, in senso orario).
const SIGLE = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
export const sigla = azimut => (azimut == null ? null : SIGLE[Math.round(azimut / 45) % 8]);
