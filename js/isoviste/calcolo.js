// Isoviste di una via: campiona, legge gli edifici attorno, calcola punto per punto. Il lettore dei tile arriva da fuori.
import { proiezione, creaIndice, dentroEdificio, isovista, campiona, inPoligoni } from './geometria.js?v=4';
import { SOGLIE, HW_PEDONE, HW_AUTO } from './config.js?v=7';
import { vociPunto } from './voci.js?v=7';
import { uscite } from './bussola.js?v=8';
import { trattoVicino, alberiLungo, toccaVerde, luoghiVisibili, categorie } from './attorno.js?v=6';
import { segnalatiDa, segnalatiInVista, civicoVicino } from './luoghi.js?v=4';
import { tileAttorno } from './tile.js?v=3';

const titolo = t => t.toLowerCase().replace(/(^|[\s'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const tipoStrada = hw => (HW_PEDONE.includes(hw) ? 'pedone' : HW_AUTO.includes(hw) ? 'auto' : null);

// Vie che la delibera di Giunta del 06/02/2026 rende pedonali ma che Walkably (OpenStreetMap) dà ancora carrabili.
// Stesso elenco e stesso riquadro di scripts/build_dati.py (PEDONALI_DELIBERA, BBOX_CENTRO), più il Vicolo Sant'Andrea col nome OSM.
export const PEDONALIZZATE = new Set(['Via Seminario Italo Albanese', 'Via Candelai', 'Via Venezia', 'Via Cassari', 'Vicolo San Carlo', 'Via Argenteria Nuova', 'Piazza Santi Quaranta Martiri alla Guilla', 'Piazza Rivoluzione', 'Discesa Vicerè Caracciolo', 'Piazza Ballarò', 'Via Giovanni Naso', 'Via Colleggio di Maria al Carmine', 'Via Divisi', "Via Maestri d'Acqua", 'Vicolo Mezzojuso', "Via Sant'Agostino", 'Vicolo mirabella', 'Via Coltellieri', 'Vicolo della Rosa Bianca', 'Piazza Caracciolo', 'Via Pannieri', 'Vicolo Mezzani', 'Via dei Frangiai', 'Piazzetta Garraffo', 'Cortile Sant Andrea']);
const nelCentro = ([lon, lat]) => lon >= 13.350 && lon <= 13.380 && lat >= 38.105 && lat <= 38.125;
export const pedonalizza = strade => strade.map(s => (PEDONALIZZATE.has(s.name) && HW_AUTO.includes(s.hw) && nelCentro(s.linea[0]) ? { ...s, hw: 'pedestrian' } : s));

// `comune` = geometrie GeoJSON dove gli edifici sono noti: fuori di lì il punto non si calcola (sembrerebbe tutto aperto).
// `attorno` = {osm, luoghi, leggiStrade, …}; quel che manca lascia «n.d.» le voci che ne dipendono.
// `attorno.leggiQuote(punti)` → (lonlat → quota del suolo in m | null); senza, «sopra i tetti» considera il terreno piatto.
export async function calcolaVia({ parti, pezzi }, leggiTile, cfg, avanzamento, comune, attorno = {}) {
  const campioni = campiona(parti, pezzi, cfg.passo), lonlat = campioni.map(c => c.lonlat);
  const pr = proiezione(campioni[0].lonlat), xy = lonlat.map(pr.xy);
  const { osm, luoghi, leggiStrade, segnalati, accessi, civici, leggiQuote } = attorno;

  // costa: dove è a tiro servono edifici fino a 300 m
  const indiceCosta = osm && creaIndice(osm.costa.map(l => ({ anelli: [l.map(pr.xy)] })));
  const lontano = { raggio: SOGLIE.costa, raggi: cfg.raggi };
  const costa = xy.map(p => {
    if (!indiceCosta) return null;
    const d = isovista(p, indiceCosta, lontano).d;
    return d.some(v => v < SOGLIE.costa) ? d : null;
  });
  const tile = new Map();
  for (const t of [...tileAttorno(lonlat, cfg.margine, cfg.zoom), ...tileAttorno(lonlat.filter((_, i) => costa[i]), SOGLIE.costa + 20, cfg.zoom)]) tile.set(t.join('/'), t);
  const [edifici, strade] = await Promise.all([
    Promise.all([...tile.values()].map(([x, y]) => leggiTile(x, y))).then(v => v.flat()),
    leggiStrade ? Promise.all(tileAttorno(lonlat, 80, cfg.zoomStrade).map(([x, y]) => leggiStrade(x, y))).then(v => v.flat()).catch(() => null) : null,
  ]);
  // quote del suolo: servono solo a monumenti e uffici «sopra i tetti»
  const quota = leggiQuote && segnalati ? await leggiQuote(lonlat).catch(() => null) : null;
  const suolo = ll => quota?.(ll) ?? null;   // null = ignota: non va confusa con il livello del mare
  // la quota di un edificio si legge al centro del riquadro: uno spigolo può stare metri più su o più giù
  const centro = a => [0, 1].map(k => (Math.min(...a.map(v => v[k])) + Math.max(...a.map(v => v[k]))) / 2);
  const indice = creaIndice(edifici.map(e => ({ h: e.h, z: suolo(centro(e.anelli[0])), anelli: e.anelli.map(a => a.map(pr.xy)) })));
  const indiceStrade = strade?.length ? creaIndice(pedonalizza(strade).map(s => ({ ...s, anelli: [s.linea.map(pr.xy)] }))) : null;
  const elencoLuoghi = luoghi ? categorie(luoghi.bisogni) : null;
  const indiceLuoghi = elencoLuoghi && creaIndice(elencoLuoghi.map((l, i) => { const q = pr.xy(l.lonlat); return { anelli: [[q]], xy: q, cat: l.cat, i }; }));
  const alberi = osm && osm.alberi.map(a => pr.xy(a));
  const indiceAlberi = alberi && creaIndice(alberi.map(a => ({ anelli: [[a]], xy: a })));
  const indiceVerde = osm && creaIndice(osm.verde.map(anelli => ({ anelli: anelli.map(a => a.map(pr.xy)) })));
  const contaAlberi = alberi && alberiLungo(campioni, xy, alberi, campioni.at(-1).m);

  // monumenti e uffici: solo da mostrare, fuori dal voto
  const elencoSegnalati = segnalati ? segnalatiDa(segnalati, accessi) : null;
  const indiceSegnalati = elencoSegnalati && creaIndice(elencoSegnalati.map((s, i) => { const q = pr.xy(s.lonlat); return { anelli: [[q]], xy: q, i, porte: s.porte?.map(pr.xy) }; }));

  const punti = [], usati = new Map(), usatiSegnalati = new Map();   // usati: luogo → posizione nell'elenco restituito
  let scartati = 0, fuori = 0;
  campioni.forEach((c, i) => {
    const p = xy[i];
    if (avanzamento && i % 50 === 49) avanzamento((i + 1) / campioni.length);
    if (comune && !inPoligoni(c.lonlat, comune)) { fuori++; return; }
    if (dentroEdificio(p, indice)) { scartati++; return; }   // portici e passaggi coperti
    const iso = isovista(p, indice, cfg), n = iso.d.length;
    const strada = indiceStrade && trattoVicino(p, indiceStrade, SOGLIE.trattoStrada);
    const verde = osm && toccaVerde(p, iso, indiceVerde, indiceAlberi, cfg);
    const visibili = indiceLuoghi && luoghiVisibili(p, iso, indiceLuoghi, cfg.raggio);
    let acqua = null;
    if (osm) {
      acqua = new Uint8Array(n);
      if (costa[i]) { const muri = isovista(p, indice, lontano).d; for (let k = 0; k < n; k++) acqua[k] = costa[i][k] < muri[k] ? 1 : 0; }
    }
    const versoNegozi = new Uint8Array(n);
    for (const l of visibili || []) for (let j = -5; j <= 5; j++) versoNegozi[(Math.round(l.az * n / 360) + j + n) % n] = 1;   // ±10°
    const { voci, voto } = vociPunto(iso, { raggio: cfg.raggio, alberiPer100: contaAlberi ? contaAlberi(c.m) : null,
      toccaVerde: verde ? verde.prato : null, strada, luoghi: visibili, acqua });
    const vie = indiceStrade ? uscite(p, iso.d, indiceStrade.vicini(p, 35), tipoStrada) : [];
    const indici = (visibili || []).map(l => { if (!usati.has(l.i)) usati.set(l.i, usati.size); return usati.get(l.i); });
    const notevoli = (indiceSegnalati ? segnalatiInVista(p, iso, indiceSegnalati, indice, cfg, suolo(c.lonlat)) : []);
    const posti = notevoli.map(({ i: j }) => { if (!usatiSegnalati.has(j)) usatiSegnalati.set(j, usatiSegnalati.size); return usatiSegnalati.get(j); });
    punti.push({ ...c, ...iso, voci, voto, luoghi: indici, segnalati: posti, comeSegnalati: notevoli.map(s => s.modo), uscite: vie, hw: strada?.hw ?? null,
      dir: { verde: verde ? verde.verso : null, acqua, negozi: versoNegozi } });
  });
  // civico più vicino, solo per ciò che si vede
  const lati = [0, 1].map(k => xy.reduce(([min, max], p) => [Math.min(min, p[k]), Math.max(max, p[k])], [Infinity, -Infinity]));
  const vicino = q => q.every((v, k) => v > lati[k][0] - 150 && v < lati[k][1] + 150);
  const indiceCivici = civici && creaIndice(civici.civici.flatMap(([lon, lat, n, v]) => {
    const q = pr.xy([lon, lat]);
    return vicino(q) ? [{ anelli: [[q]], xy: q, testo: `${titolo(civici.vie[v])} ${n}` }] : [];
  }));
  const conCivico = l => ({ ...l, civico: indiceCivici ? civicoVicino(pr.xy(l.lonlat), indiceCivici) : null });

  return { punti, scartati, fuori, luoghi: [...usati.keys()].map(i => conCivico(elencoLuoghi[i])),
    segnalati: [...usatiSegnalati.keys()].map(i => conCivico(elencoSegnalati[i])),
    mancanti: [!osm && 'alberi, verde e costa', !elencoLuoghi && 'luoghi', segnalati === null && 'monumenti e uffici', !indiceStrade && 'qualità delle strade', leggiQuote && segnalati && !quota && 'quota del suolo (sopra i tetti a terreno piatto)'].filter(Boolean) };
}
