// Web Worker delle isoviste (type: module). Riceve {id, parti, pezzi}, risponde {id, punti, scartati, fuori} o {id, errore}.
import { CONFIG } from './config.js';
import { creaLettore } from './tile.js';
import { calcolaVia } from './calcolo.js';

const leggi = creaLettore(CONFIG.edificato, CONFIG);

// Il comune è l'unione delle circoscrizioni: fuori non ci sono edifici nei tile.
let comune = null;
const leggiComune = () => (comune ||= fetch(new URL('../../data/territori.geojson', import.meta.url))
  .then(r => { if (!r.ok) throw new Error('confini non disponibili'); return r.json(); })
  .then(t => t.features.filter(f => f.properties.livello === 'circ').map(f => f.geometry))
  .catch(e => { comune = null; throw e; }));

self.onmessage = async ({ data: { id, parti, pezzi } }) => {
  try {
    const r = await calcolaVia({ parti, pezzi }, leggi, CONFIG, quota => self.postMessage({ id, quota }), await leggiComune());
    self.postMessage({ id, ...r });
  } catch (e) {
    self.postMessage({ id, errore: String(e?.message || e) });
  }
};
