// Isoviste di una via: campiona, legge gli edifici attorno, calcola punto per punto. Il lettore dei tile arriva da fuori.
import { proiezione, creaIndice, dentroEdificio, isovista, campiona, inPoligoni } from './geometria.js';
import { tileAttorno } from './tile.js';

// `comune` = geometrie GeoJSON dove gli edifici sono noti: fuori di lì il punto non si calcola (sembrerebbe tutto aperto).
export async function calcolaVia({ parti, pezzi }, leggiTile, cfg, avanzamento, comune) {
  const campioni = campiona(parti, pezzi, cfg.passo);
  const tile = tileAttorno(campioni.map(c => c.lonlat), cfg.margine, cfg.zoom);
  const edifici = (await Promise.all(tile.map(([x, y]) => leggiTile(x, y)))).flat();
  const pr = proiezione(campioni[0].lonlat);
  const indice = creaIndice(edifici.map(e => ({ h: e.h, anelli: e.anelli.map(a => a.map(pr.xy)) })));
  const punti = [];
  let scartati = 0, fuori = 0;
  campioni.forEach((c, i) => {
    const xy = pr.xy(c.lonlat);
    if (comune && !inPoligoni(c.lonlat, comune)) fuori++;
    else if (dentroEdificio(xy, indice)) scartati++;   // portici e passaggi coperti
    else punti.push({ ...c, ...isovista(xy, indice, cfg) });
    if (avanzamento && i % 50 === 49) avanzamento((i + 1) / campioni.length);
  });
  return { punti, scartati, fuori };
}
