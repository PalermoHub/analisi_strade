// Web Worker delle isoviste (type: module). Riceve {id, parti, pezzi}, risponde {id, punti, scartati, fuori} o {id, errore}.
import { CONFIG } from './config.js?v=7';
import { creaLettore, strada } from './tile.js?v=3';
import { calcolaVia } from './calcolo.js?v=9';
import { creaLettoreQuote } from './quote.js?v=2';

const leggi = creaLettore(CONFIG.edificato, { zoom: CONFIG.zoom, strato: CONFIG.stratoEdifici });
const leggiQuote = creaLettoreQuote(CONFIG.terreno, { zoom: CONFIG.zoomTerreno, margine: CONFIG.margine });
const leggiStrade = creaLettore(CONFIG.walkably, { zoom: CONFIG.zoomStrade, strato: CONFIG.stratoStrade, trasforma: strada });

// Scarica una volta sola; dopo un errore si riprova.
const unaVolta = url => { let p = null; return () => (p ||= fetch(new URL(url, import.meta.url))
  .then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); })
  .catch(e => { p = null; throw e; })); };
const leggiConfini = unaVolta('../../data/territori.geojson'), leggiOsm = unaVolta(CONFIG.osm), leggiLuoghi = unaVolta(CONFIG.luoghi);
const leggiSegnalati = unaVolta(CONFIG.segnalati), leggiAccessi = unaVolta(CONFIG.accessi), leggiCivici = unaVolta(CONFIG.civici);

self.onmessage = async ({ data: { id, parti, pezzi } }) => {
  try {
    // il comune è l'unione delle circoscrizioni: fuori non ci sono edifici nei tile
    const [t, osm, luoghi, segnalati, accessi, civici] = await Promise.all([leggiConfini(),
      ...[leggiOsm, leggiLuoghi, leggiSegnalati, leggiAccessi, leggiCivici].map(f => f().catch(() => null))]);
    const comune = t.features.filter(f => f.properties.livello === 'circ').map(f => f.geometry);
    const r = await calcolaVia({ parti, pezzi }, leggi, CONFIG, quota => self.postMessage({ id, quota }), comune, { osm, luoghi, leggiStrade, segnalati, accessi, civici, leggiQuote });
    self.postMessage({ id, ...r });
  } catch (e) {
    self.postMessage({ id, errore: String(e?.message || e) });
  }
};
