// Livello mappa del tab «Raggio a piedi»: gli archi raggiunti colorati per tempo di arrivo e il marcatore dell'origine.
// Il clic sulla mappa vale solo quando il tab è aperto e aspetta un punto (`inAttesa`), come per il tab Percorso.
// Scale colore selezionabili, tutte dal vicino (chiaro) al limite del budget (scuro).
export const SCALE_RAGGIO = {
  blu: { nome: 'Blu', colori: ['#8fd3f4', '#66b3ea', '#3a90dc', '#1b6bc4', '#124a9c', '#0b2a6f'] },
  viridis: { nome: 'Viridis', colori: ['#bddf26', '#7ad151', '#22a884', '#2a788e', '#414487', '#440154'] },
  magma: { nome: 'Magma', colori: ['#fecf92', '#fd9567', '#f1605d', '#b73779', '#721f81', '#2d1160'] },
  verde: { nome: 'Verde', colori: ['#c6e86b', '#8ccf7f', '#52b36f', '#2a9460', '#17704f', '#0b4f3a'] },
  caldo: { nome: 'Caldo', colori: ['#f0b46a', '#ea9a45', '#e07a2f', '#c9502a', '#a6321f', '#7f1d1d'] },
};
export const SCALA_PREDEFINITA = 'blu';
// Confronto andata/ritorno: differenza (ritorno − andata) in minuti, divergente: blu = il ritorno è più rapido, rosso = più lento.
export const COLORI_ANDATA_RITORNO = ['#2c7fb8', '#7fb8d9', '#cfd8dc', '#fdcc8a', '#f07c4a', '#a6321f'];
export const SOGLIE_AR_MIN = [-3, -1, 1, 3, 6];
export const classeAR = d_min => { const i = SOGLIE_AR_MIN.findIndex(t => d_min < t); return i < 0 ? SOGLIE_AR_MIN.length : i; };
export const COLORI_RAGGIO = SCALE_RAGGIO[SCALA_PREDEFINITA].colori;
// Espressione MapLibre: classe `c` → colore della scala.
export const espressioneColore = col => ['step', ['get', 'c'], col[0], 1, col[1], 2, col[2], 3, col[3], 4, col[4], 5, col[5]];
const VUOTO = { type: 'FeatureCollection', features: [] };

// Classe 0..n-1 del tempo `t_s` rispetto al budget (funzione pura, testata).
export const classeMinuti = (t_s, budget_s, n = COLORI_RAGGIO.length) => Math.max(0, Math.min(n - 1, Math.floor(t_s / budget_s * n)));

// `classe(k, tu, tv)` sostituisce la classe dei minuti (serve al confronto andata/ritorno).
// Archi di `raggio()` → GeoJSON: una linea per arco, classe sul tempo medio dei due estremi (se uno solo è raggiunto, vale quello).
export function geoRaggio(g, archi, budget_s, classe = null) {
  const features = archi.map(([k, tu, tv]) => {
    const t = Number.isFinite(tu) && Number.isFinite(tv) ? (tu + tv) / 2 : Math.min(tu, tv), f = g.geom[k], coordinates = [];
    for (let i = 0; i < f.length; i += 2) coordinates.push([f[i], f[i + 1]]);
    return { type: 'Feature', properties: { c: classe ? classe(k, tu, tv) : classeMinuti(t, budget_s), k }, geometry: { type: 'LineString', coordinates } };
  });
  return { type: 'FeatureCollection', features };
}

export function creaMappaRaggio(map, { davanti, onClick, onSposta, descrivi } = {}) {
  let pop = null, coloriCorr = COLORI_RAGGIO, pronto = false, attivo = false, attesa = false, trascina = false, marcatore = null, ultimo = null, richiesta = 0;
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  const ID = ['rag-bordo', 'rag-linea'];

  function crea() {
    if (pronto) return;
    map.addSource('rag-linea', { type: 'geojson', data: VUOTO });
    const larg = ['interpolate', ['linear'], ['zoom'], 11, 1.5, 15, 3.5, 18, 6];
    const bordo = ['interpolate', ['linear'], ['zoom'], 11, 3, 15, 5.5, 18, 8.5];
    const colore = espressioneColore(coloriCorr);
    map.addLayer({ id: 'rag-bordo', type: 'line', source: 'rag-linea', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' }, paint: { 'line-color': '#fff', 'line-opacity': 0.8, 'line-width': bordo } }, davanti);
    map.addLayer({ id: 'rag-linea', type: 'line', source: 'rag-linea', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' }, paint: { 'line-color': colore, 'line-width': larg } }, davanti);
    // Il punto di partenza è un marcatore trascinabile: durante il trascinamento il tab ricalcola (al massimo una volta per fotogramma).
    const e = document.createElement('div');
    e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'Punto di partenza: trascinalo per spostarlo'); e.title = 'Trascinami';
    e.style.cssText = 'width:26px;height:40px;cursor:grab;touch-action:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))';
    // Omino stile Pegman di Google Earth: testa tonda, busto con braccia, gambe; i piedi stanno sul punto.
    e.innerHTML = '<svg viewBox="0 0 26 40" width="26" height="40" aria-hidden="true" style="pointer-events:none;display:block"><g fill="#f4a21c" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"><circle cx="13" cy="6.5" r="5"/><path d="M13 13c-3 0-5.6 1.3-6.6 3.6L4.6 22.4a1.7 1.7 0 0 0 3.2 1l1.5-4.4.4 5.4-1.9 11.8a1.9 1.9 0 0 0 3.7.5L13 28.2l2.5 8.5a1.9 1.9 0 0 0 3.7-.5l-1.9-11.8.4-5.4 1.5 4.4a1.7 1.7 0 0 0 3.2-1l-1.8-5.8C18.600 14.300 16 13 13 13z"/></g></svg>';
    marcatore = new maplibregl.Marker({ element: e, draggable: true, anchor: 'bottom' });
    marcatore.on('dragstart', () => { trascina = true; pop?.remove(); e.style.cursor = 'grabbing'; });
    marcatore.on('drag', () => { ultimo = marcatore.getLngLat(); if (!richiesta) richiesta = requestAnimationFrame(() => { richiesta = 0; onSposta?.(ultimo, false); }); });
    marcatore.on('dragend', () => { trascina = false; e.style.cursor = 'grab'; cancelAnimationFrame(richiesta); richiesta = 0; onSposta?.(marcatore.getLngLat(), true); });
    map.on('click', e => { if (attivo && attesa) onClick?.(e.lngLat); });
    // Tooltip sulle strade raggiunte: solo con l'omino fermo (mai durante il trascinamento). Testo con nodi, mai HTML.
    pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, maxWidth: '260px', className: 'iso-tip' });
    const chiudi = () => { pop.remove(); cursore(); };
    map.on('mousemove', 'rag-linea', e => {
      if (!attivo || trascina || !descrivi) return chiudi();
      const k = e.features?.[0]?.properties?.k, r = k == null ? null : descrivi(+k, e.lngLat);
      if (!r) return chiudi();
      const box = document.createElement('div'), t = document.createElement('strong'); t.textContent = r.titolo; box.append(t);
      for (const riga of r.righe) { const d = document.createElement('div'); d.textContent = riga; box.append(d); }
      pop.setLngLat(e.lngLat).setDOMContent(box).addTo(map);
    });
    map.on('mouseleave', 'rag-linea', chiudi);
    pronto = true;
  }
  function cursore() { map.getCanvas().style.cursor = attivo && attesa ? 'crosshair' : ''; }

  return {
    mostra() { crea(); attivo = true; for (const id of ID) vis(id, true); if (ultimo) marcatore.setLngLat(ultimo).addTo(map); cursore(); },
    nascondi() { attivo = false; attesa = false; if (pronto) { pop.remove(); for (const id of ID) vis(id, false); marcatore.remove(); } cursore(); },
    colori(col) { coloriCorr = col; if (pronto) map.setPaintProperty('rag-linea', 'line-color', espressioneColore(col)); },
    inAttesa(b) { attesa = !!b; cursore(); },
    cattura: () => attivo && attesa,
    imposta({ fc, origine }) {
      crea();
      map.getSource('rag-linea').setData(fc || VUOTO);
      if (trascina) return;       // durante il trascinamento il marcatore segue il dito, non il nodo agganciato
      if (origine && attivo) { ultimo = origine; marcatore.setLngLat(origine).addTo(map); } else if (!origine) { ultimo = null; marcatore.remove(); }
    },
  };
}
