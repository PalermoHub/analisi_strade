// Quota del suolo dai tile del terreno (PNG Terrarium, DTM) già usati dall'app per il rilievo.
import { tileAttorno } from './tile.js?v=3';

const LATO = 256;

// Metri da un pixel Terrarium; sotto −100 è «senza dato».
export const terrarium = (r, g, b) => { const q = r * 256 + g + b / 256 - 32768; return q > -100 ? q : null; };

// `dati` = Map «x/y» → RGBA del tile (assente = senza dato): quota del pixel che contiene il punto.
export function campionatore(dati, z) {
  const n = 2 ** z;
  return ([lon, lat]) => {
    const fx = (lon + 180) / 360 * n, fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
    const x = Math.floor(fx), y = Math.floor(fy), px = dati.get(`${x}/${y}`);
    if (!px) return null;
    const i = 4 * (Math.floor((fy - y) * LATO) * LATO + Math.floor((fx - x) * LATO));
    return terrarium(px[i], px[i + 1], px[i + 2]);
  };
}

// Solo nel browser. `modello` = URL con {z}/{x}/{y}; scarica i tile attorno ai punti, con cache.
export function creaLettoreQuote(modello, { zoom, margine }) {
  const cache = new Map();
  const scarica = async (x, y) => {
    const r = await fetch(new URL(modello.replace('{z}', zoom).replace('{x}', x).replace('{y}', y), import.meta.url));
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`terreno ${x}/${y}: ${r.status}`);
    // senza conversione di colore: un RGB ritoccato sposterebbe la quota di metri
    const img = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const tela = new OffscreenCanvas(LATO, LATO).getContext('2d', { willReadFrequently: true });
    tela.drawImage(img, 0, 0);
    return tela.getImageData(0, 0, LATO, LATO).data;
  };
  return async punti => {
    const dati = new Map(await Promise.all(tileAttorno(punti, margine, zoom).map(async ([x, y]) => {
      const k = `${x}/${y}`;
      if (!cache.has(k)) { const p = scarica(x, y); p.catch(() => cache.delete(k)); cache.set(k, p); }
      return [k, await cache.get(k)];
    })));
    return campionatore(dati, zoom);
  };
}
