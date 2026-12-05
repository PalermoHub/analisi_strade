// Livello mappa del tab «Percorso»: la linea del percorso, i marcatori di partenza e arrivo e la sonda del profilo.
// Il clic sulla mappa vale solo quando il tab è aperto e sta aspettando un punto (`inAttesa`): altrimenti seleziona le strade come sempre.
export const COLORI_PERCORSO = { linea: '#6a1b9a', partenza: '#1b7837', arrivo: '#c0392b' };
const VUOTO = { type: 'FeatureCollection', features: [] };

// Dati GeoJSON del percorso (funzione pura, testata): linea + punti {tipo: 'partenza'|'arrivo', lon, lat}.
export function geoPercorso(linea, punti) {
  return {
    linea: { type: 'FeatureCollection', features: linea && linea.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: linea } }] : [] },
    punti: { type: 'FeatureCollection', features: punti.map(p => ({ type: 'Feature', properties: { tipo: p.tipo, et: p.tipo === 'partenza' ? 'A' : 'B' }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })) },
  };
}

export function creaMappaPercorso(map, { davanti, onClick } = {}) {
  let pronto = false, attivo = false, attesa = false;
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  const ID = ['perc-bordo', 'perc-linea', 'perc-punti', 'perc-et', 'perc-sonda'];

  function crea() {
    if (pronto) return;
    for (const s of ['perc-linea', 'perc-punti', 'perc-sonda']) map.addSource(s, { type: 'geojson', data: VUOTO });
    // «zoom» può stare solo in un interpolate di primo livello: bordo e linea hanno ciascuno la propria curva
    const larg = ['interpolate', ['linear'], ['zoom'], 11, 3, 15, 6, 18, 9];
    const bordo = ['interpolate', ['linear'], ['zoom'], 11, 6, 15, 9, 18, 12];
    map.addLayer({ id: 'perc-bordo', type: 'line', source: 'perc-linea', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' }, paint: { 'line-color': '#fff', 'line-width': bordo } }, davanti);
    map.addLayer({ id: 'perc-linea', type: 'line', source: 'perc-linea', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' }, paint: { 'line-color': COLORI_PERCORSO.linea, 'line-width': larg } }, davanti);
    map.addLayer({ id: 'perc-punti', type: 'circle', source: 'perc-punti', layout: { visibility: 'none' },
      paint: { 'circle-radius': 11, 'circle-color': ['match', ['get', 'tipo'], 'partenza', COLORI_PERCORSO.partenza, COLORI_PERCORSO.arrivo], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } }, davanti);
    map.addLayer({ id: 'perc-et', type: 'symbol', source: 'perc-punti', layout: { visibility: 'none', 'text-field': ['get', 'et'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-allow-overlap': true, 'text-ignore-placement': true },
      paint: { 'text-color': '#fff' } }, davanti);
    map.addLayer({ id: 'perc-sonda', type: 'circle', source: 'perc-sonda', layout: { visibility: 'none' },
      paint: { 'circle-radius': 6, 'circle-color': '#1f6f8b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } }, davanti);
    map.on('click', e => { if (attivo && attesa) onClick?.(e.lngLat); });
    pronto = true;
  }

  function cursore() { map.getCanvas().style.cursor = attivo && attesa ? 'crosshair' : ''; }

  return {
    mostra() { crea(); attivo = true; for (const id of ID) vis(id, true); cursore(); },
    nascondi() { attivo = false; attesa = false; if (pronto) for (const id of ID) vis(id, false); cursore(); },
    inAttesa(b) { attesa = !!b; cursore(); },
    cattura: () => attivo && attesa,        // l'app non seleziona le strade mentre il tab aspetta un punto
    imposta({ linea, punti }) { crea(); const g = geoPercorso(linea, punti); map.getSource('perc-linea').setData(g.linea); map.getSource('perc-punti').setData(g.punti); },
    sonda(p) { if (!pronto) return; map.getSource('perc-sonda').setData(p ? { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: p } } : VUOTO); },
    adatta(linea, margini) {
      if (!linea || linea.length < 2) return;
      const b = new maplibregl.LngLatBounds(); linea.forEach(c => b.extend(c));
      map.fitBounds(b, { padding: margini?.() ?? 60, maxZoom: 17 });
    },
  };
}
