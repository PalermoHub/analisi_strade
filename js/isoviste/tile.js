// Edifici dai tile PMTiles: quali servono, scaricamento e decodifica MVT (solo quelli attorno alla via).
import { PMTiles, VectorTile, PbfReader } from '../vendor/isoviste-libs.js';

const M_PER_GRADO = 111195;

const tileX = (lon, n) => Math.floor((lon + 180) / 360 * n);
const tileY = (lat, n) => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n);

// Tile [x, y] che coprono i punti dati allargati di `margine_m`. I punti vanno fitti (campioni, non solo vertici).
export function tileAttorno(punti, margine_m, z) {
  const n = 2 ** z, visti = new Map();
  for (const [lon, lat] of punti) {
    const dy = margine_m / M_PER_GRADO, dx = dy / Math.cos(lat * Math.PI / 180);
    for (let x = tileX(lon - dx, n); x <= tileX(lon + dx, n); x++) {
      for (let y = tileY(lat + dy, n); y <= tileY(lat - dy, n); y++) visti.set(`${x}/${y}`, [x, y]);
    }
  }
  return [...visti.values()];
}

// Edifici di un tile in lon/lat. I pezzi tagliati al bordo si tengono tutti: la loro unione è l'edificio.
function edificiDaMvt(dati, x, y, z, strato) {
  const layer = new VectorTile(new PbfReader(new Uint8Array(dati))).layers[strato];
  if (!layer) return [];
  const n = 2 ** z, lato = layer.extent * n;
  const lonlat = p => [(x * layer.extent + p.x) / lato * 360 - 180,
    Math.atan(Math.sinh(Math.PI * (1 - 2 * (y * layer.extent + p.y) / lato))) * 180 / Math.PI];
  const out = [];
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i);
    if (f.type !== 3) continue;
    const h = Number(f.properties.altezza);
    out.push({ anelli: f.loadGeometry().map(a => a.map(lonlat)), h: h > 0 ? h : null });   // altezza 0 = dato mancante
  }
  return out;
}

// Lettore con cache: (x, y) → edifici. Un tile assente è vuoto; un errore di rete resta un errore.
export function creaLettore(sorgente, { zoom, stratoEdifici }) {
  const archivio = new PMTiles(sorgente), cache = new Map();
  return (x, y) => {
    const k = `${x}/${y}`;
    if (!cache.has(k)) {
      const p = archivio.getZxy(zoom, x, y).then(r => (r ? edificiDaMvt(r.data, x, y, zoom, stratoEdifici) : []));
      p.catch(() => cache.delete(k));   // si potrà riprovare
      cache.set(k, p);
    }
    return cache.get(k);
  };
}
