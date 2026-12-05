// Numeri civici ANNCSU in mappa dallo zoom 16 (data/civici.json, ~5,5 MB: si scarica solo da vicino).
// Formato del file, come nel simulatore_traffico: { vie: [nome], zone: [[circoscrizione, quartiere, UPL]], civici: [[lon, lat, numero, via, zona]] }.

export const ZOOM_CIVICI = 16;
const CHIAVE = 'analisi-strade-civici';

export const civiciInPunti = ({ vie, zone, civici }) => ({
  type: 'FeatureCollection',
  features: civici.map(([lon, lat, n, v, z]) => {
    const [circoscrizione, quartiere, upl] = zone[z];
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: { n, via: vie[v], circoscrizione, quartiere, upl } };
  }),
});

const norma = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const titolo = t => t.toLowerCase().replace(/(^|[\s'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/* «via roma 12» → { via: 'via roma', numero: '12' }; senza numero in fondo è solo una via («via 4 aprile» resta una via). */
export function separaCivico(testo) {
  const m = norma(testo).match(/^(.*\S)\s+(\d+(?:\/\w+)?)$/);
  return m && m[1].length >= 3 ? { via: m[1], numero: m[2] } : null;
}

/* Civici di `dati` il cui numero inizia per quello scritto, nelle vie il cui nome inizia per (o contiene, a parole intere) il testo. */
export function trovaCivici(dati, testo, limite = 6) {
  const q = separaCivico(testo); if (!q) return [];
  const parole = q.via.split(' ');
  const vie = new Map();
  dati.vie.forEach((nome, i) => {
    const n = norma(nome);
    if (n.startsWith(q.via) || parole.every(w => n.split(' ').some(x => x.startsWith(w)))) vie.set(i, n);
  });
  if (!vie.size) return [];
  const ordine = [...vie.entries()].sort((a, b) => (b[1].startsWith(q.via) - a[1].startsWith(q.via)) || a[1].length - b[1].length).map(e => e[0]);
  const rango = new Map(ordine.map((v, k) => [v, k]));
  const trovati = [];
  for (const c of dati.civici) {
    if (rango.has(c[3]) && norma(c[2]).startsWith(q.numero)) trovati.push(c);
  }
  trovati.sort((a, b) => rango.get(a[3]) - rango.get(b[3])
    || (norma(a[2]) === q.numero ? 0 : 1) - (norma(b[2]) === q.numero ? 0 : 1) || a[2].localeCompare(b[2], 'it', { numeric: true }));
  return trovati.slice(0, limite).map(([lon, lat, n, v, z]) => ({ lon, lat, n, via: titolo(dati.vie[v]),
    quartiere: dati.zone[z][1] || '', upl: dati.zone[z][2] || '' }));
}

let lettura = null;
/* Una sola lettura del file, condivisa fra mappa e ricerca; dopo un errore si può ritentare. */
export function leggiCivici() {
  lettura = lettura || fetch(new URL('data/civici.json', new URL('.', location.href)).href)
    .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .catch(e => { lettura = null; throw e; });
  return lettura;
}

export function creaCivici(map, { casella, prima }) {
  let accesi = true, chiesti = false, falliti = false;
  try { accesi = localStorage.getItem(CHIAVE) !== 'no'; } catch { /* memoria non disponibile */ }
  casella.checked = accesi;

  map.addSource('civici', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'civici', type: 'symbol', source: 'civici', minzoom: ZOOM_CIVICI,
    layout: {
      visibility: accesi ? 'visible' : 'none',
      'text-field': ['get', 'n'],
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], ZOOM_CIVICI, 10, 19, 13],
      'text-padding': 1,
    },
    paint: { 'text-color': '#5a4a3a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 } }, prima);

  // Si scarica un livello di zoom prima, così allo zoom 16 sono già pronti.
  // Se fallisce non si ritenta a ogni movimento: solo dopo essersi allontanati.
  async function carica() {
    if (map.getZoom() < ZOOM_CIVICI - 1) { if (falliti) { falliti = false; chiesti = false; } return; }
    if (!accesi || chiesti) return;
    chiesti = true;
    try {
      map.getSource('civici').setData(civiciInPunti(await leggiCivici()));
    } catch (e) {
      falliti = true;
      console.warn('Numeri civici non caricati:', e.message);
    }
  }

  casella.addEventListener('change', () => {
    accesi = casella.checked;
    map.setLayoutProperty('civici', 'visibility', accesi ? 'visible' : 'none');
    try { localStorage.setItem(CHIAVE, accesi ? 'si' : 'no'); } catch { /* memoria non disponibile */ }
    carica();
  });
  map.on('zoomend', carica);
  carica();  // l'indirizzo (#zoom/lat/lon) può aprire la pagina già da vicino
}
