// Livello «Sensi di marcia»: i tratti a senso unico (way OpenStreetMap, non fusi in vie) con le frecce lungo la linea.
// Il file è data/sensi.geojson (scripts/sensi_marcia.py): ogni linea è già orientata nel verso di marcia.
// Il grafico altimetrico lavora sulla via fusa; il senso di marcia sta in un livello a parte perché è una proprietà del singolo way.

export const ZOOM_FRECCE = 14.5;
const COLORE = '#2b4a8c';
export const LAYER_SENSI = ['sensi-linea', 'sensi-freccia'];

/* Freccia verso destra: con symbol-placement «line» segue il verso della linea. Contorno chiaro: si legge su tema chiaro e scuro. */
export function disegnoFreccia() {
  const lato = 40, c = document.createElement('canvas');
  c.width = lato; c.height = lato;
  const x = c.getContext('2d');
  [[5, 15], [20, 15], [20, 8], [36, 20], [20, 32], [20, 25], [5, 25]].forEach(([a, b], n) => (n ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.closePath();
  x.lineJoin = 'round'; x.lineWidth = 3.5; x.strokeStyle = COLORE; x.stroke();
  x.fillStyle = '#fff'; x.fill();
  return x.getImageData(0, 0, lato, lato);
}

export const TIPI_SENSO = { motorway: 'Autostrada', motorway_link: 'Svincolo', trunk: 'Superstrada', trunk_link: 'Svincolo', primary: 'Strada primaria', primary_link: 'Svincolo',
  secondary: 'Strada secondaria', secondary_link: 'Svincolo', tertiary: 'Strada terziaria', tertiary_link: 'Svincolo', unclassified: 'Strada minore',
  residential: 'Strada residenziale', living_street: 'Zona residenziale', service: 'Strada di servizio', pedestrian: 'Via pedonale', track: 'Strada sterrata' };

/* Testo del popup: nome, tipo, motivo del senso unico, eventuale controsenso per le bici. */
export function descriviTratto(p) {
  const righe = [p.n || 'Strada senza nome', `${TIPI_SENSO[p.k] || p.k || 'Strada'} · senso unico`];
  if (p.r) righe.push('Senso unico implicito (rotatoria o svincolo)');
  if (p.b) righe.push('In bici si può andare anche contromano (OpenStreetMap)');
  righe.push('Dato OpenStreetMap, non verificato sul posto');
  return righe;
}

/* Aggiunge sorgente e livelli (spenti). `sotto` = livelli prima dei quali disegnare linea e frecce. */
export function creaSensi(map, { dati, lineaPrima, frecciaPrima, onCambio }) {
  let acceso = false;
  map.addSource('sensi', { type: 'geojson', data: dati });
  map.addImage('freccia-senso', disegnoFreccia(), { pixelRatio: 2 });
  const nasc = { visibility: 'none' };
  map.addLayer({ id: 'sensi-linea', type: 'line', source: 'sensi', minzoom: 12, layout: { ...nasc, 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': COLORE, 'line-opacity': 0.9, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 17, 1.8] } }, lineaPrima);
  map.addLayer({ id: 'sensi-freccia', type: 'symbol', source: 'sensi', minzoom: ZOOM_FRECCE,
    layout: { ...nasc, 'symbol-placement': 'line', 'symbol-spacing': 70, 'icon-image': 'freccia-senso', 'icon-rotation-alignment': 'map',
      'icon-size': ['interpolate', ['linear'], ['zoom'], ZOOM_FRECCE, 0.38, 18, 0.62], 'icon-allow-overlap': true, 'icon-ignore-placement': true } }, frecciaPrima);
  map.addLayer({ id: 'sensi-bers', type: 'line', source: 'sensi', minzoom: ZOOM_FRECCE, layout: nasc, paint: { 'line-width': 14, 'line-opacity': 0 } }, frecciaPrima);

  let popup = null;
  const chiudi = () => { popup?.remove(); popup = null; };
  function imposta(on) {
    acceso = on;
    for (const id of [...LAYER_SENSI, 'sensi-bers']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    if (!on) chiudi();
    onCambio?.(on);
  }
  /* Il clic sulla via sceglie la via (grafico); il popup dice se il punto toccato è a senso unico: si chiama dal gestore di quel clic. */
  function mostra(punto, lngLat) {
    if (!acceso) return false;
    const f = map.queryRenderedFeatures(punto, { layers: ['sensi-bers'] })[0];
    chiudi();
    if (!f) return false;
    const box = document.createElement('div');
    descriviTratto(f.properties).forEach((t, n) => { const d = document.createElement(n ? 'div' : 'strong'); d.textContent = t; box.append(d); });
    popup = new maplibregl.Popup({ maxWidth: '280px' }).setLngLat(lngLat).setDOMContent(box).addTo(map);
    return true;
  }
  return { imposta, mostra, get acceso() { return acceso; } };
}
