{const d=document.getElementById("leg-det");if(d&&matchMedia("(max-width:640px)").matches)d.open=false}
import { statisticheTratto, quotaA, sottoProfilo, indicatoriVia, ciclabilita, barrierePendenza } from './profilo.js';
import { creaPercorso, percorsoPuntoA, percorsoSotto, percorsoProietta, percorsoPunti } from './geo.js';
import { creaFascia } from './fascia.js?v=6';
import { iniziaTema, mappaBase, alterna, scuro, sulCambio, LUNA, SOLE } from './tema.js';
import { creaTenda, etichetteTenda } from './tenda.js';
import { creaFiltri, coloreVerso, vieConVerso } from './filtri.js?v=10';
import { creaRicerca } from './ricerca.js?v=10';
import { creaFonti } from './fonti.js?v=4';
import { creaMisura } from './misura.js?v=6';
import { schedaVia } from './accessibilita.js?v=5';
import { creaTabAccessibilita } from './tab_accessibilita.js?v=8';
import { creaTabIncidenti } from './tab_incidenti.js?v=4';
import { incidentiVia } from './incidenti.js?v=3';
import { creaTabIsocrone } from './tab_isocrone.js?v=15';
import { creaMappaIsocrone } from './mappa_isocrone.js?v=9';
import { creaTabPercorso } from './tab_percorso.js?v=5';
import { creaMappaPercorso } from './mappa_percorso.js?v=2';
import { creaTabRaggio } from './tab_raggio.js?v=36';
import { creaMappaRaggio } from './mappa_raggio.js?v=12';
import { creaScheda, righeFondo } from './scheda.js?v=20';
import { creaSensi } from './sensi_marcia.js?v=3';
import { creaIsoviste } from './isoviste/mappa.js?v=12';
import { creaTabVista } from './tab_vista.js?v=12';
import { creaSceltaRilievo } from './rilievo.js?v=1';
import { creaPannello } from './pannello.js?v=2';
import { creaCivici, leggiCivici, trovaCivici, separaCivico } from './civici.js';
import { linkCondivisione, statoDaIndirizzo, vista as vistaDa, TAB } from './condividi.js?v=5';

const $ = id => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
const COLORI = { agevole: '#2a9d8f', impegnativa: '#e9c46a', difficile: '#e76f51', 'non accessibile': '#9d0208', nd: '#9aa0ad' };
const TIPI = { residential: 'strada residenziale', service: 'strada di servizio', tertiary: 'strada terziaria',
  unclassified: 'strada', secondary: 'strada secondaria', primary: 'strada primaria', living_street: 'zona residenziale', pedestrian: 'via pedonale',
  motorway: 'autostrada', motorway_link: 'svincolo', primary_link: 'raccordo', tertiary_link: 'raccordo', secondary_link: 'raccordo',
  path: 'sentiero', footway: 'percorso pedonale', track: 'carrareccia', steps: 'scalinata', bridleway: 'percorso equestre', cycleway: 'pista ciclabile' };
const VUOTO = { type: 'FeatureCollection', features: [] };
const FC = f => ({ type: 'FeatureCollection', features: f });
const classe = p => (p <= 5 ? 'agevole' : p <= 8 ? 'impegnativa' : p <= 12 ? 'difficile' : 'non accessibile');

let daEvidenziare = null, resDati = null, accDati = null, isoDati = null, incDati = null, tabAcc, tabIso, tabInc, tabPerc, tabRag, mappaIso, mappaPerc, mappaRag, filtri, ricerca, scheda, pannello, misura, territoriDati = null, territoriGeo = null, modo3d = false, satellite = false, isoviste = null, tabVista, areeOn = false, areeDati = null, sensiDati = null, sensi = null, esagerazione = 5, vie = [], perId = new Map(), feat = new Map(), map, S = null, trascinando = null, correnteId = null;
iniziaTema();
const rilievo = creaSceltaRilievo();   // acceso di default solo in «Scheda», negli altri tab su richiesta

function imposta(nome, dati) { map.getSource(nome).setData(dati); }

const FONTI_FASCIA = ['f-dentro', 'f-fuori', 'f-linea', 'f-guide', 'f-guide-et', 'f-tacc', 'f-tacc-et', 'f-tacc-pt', 'f-tacc-guida', 'f-pannello', 'f-base', 'f-titolo', 'f-coll', 'f-pend', 'sonda-g', 'sonda-gl'];
const tuttiPunti = g => (g.type === 'LineString' ? [g.coordinates] : g.coordinates).flat();
const unaLinea = parti => (parti.length === 1 ? { type: 'LineString', coordinates: parti[0] } : { type: 'MultiLineString', coordinates: parti });
const margini = () => ({ top: 70, bottom: innerWidth <= 640 ? 150 : 70, left: 70, right: 70 });
// intervallo di percorso sul quale lavorano fascia, maniglie e cursori: tutta la via in 3D, il tratto visibile in 2D
const ambito = () => (modo3d || !S.fin ? [0, S.lung] : [S.fin.m0, S.fin.m1]);

// Costruisce fascia e grafico per il tratto [m0, m1] della via (distanze assolute del profilo).
// `vis` [v0, v1]: tratto in chiaro (quello a monitor); il resto della fascia, il margine, resta in tinta piu' tenue e compare con il pan.
function costruisciFascia(m0, m1, bearing = map.getBearing(), vis = null) {
  S.fin = { m0, m1 }; S.off = m0; S.visCostruita = vis ? vis[1] - vis[0] : m1 - m0;
  const sub = percorsoSotto(S.P, m0, m1), ps = sottoProfilo(S.p, m0, m1);
  S.fascia = creaFascia(sub, ps, esagerazione, bearing);
  const g = S.fascia.guide(), t = S.fascia.tacchetti();
  imposta('f-linea', FC(S.fascia.lineaQuota()));
  S.guideLin = g.linee; S.guideEt = g.etichette;
  imposta('f-tacc', FC(t.linee)); imposta('f-tacc-et', FC(t.etichette)); imposta('f-tacc-guida', FC(t.filetti)); imposta('f-tacc-pt', FC(t.punti || []));
  imposta('f-pannello', FC([S.fascia.pannello()])); imposta('f-base', FC([S.fascia.base()]));
  S.da = vis ? vis[0] : m0; S.a = vis ? vis[1] : m1;
  scalaFascia();
  aggiorna();
}

// Testi, maniglie e pallini della fascia in scala con il pannello: larghezza in pixel = metri della fascia / metri per pixel (a zoom z: 61680 / 2^z a Palermo).
// Ogni dimensione e' una frazione di quella larghezza, con un minimo perche' resti leggibile.
function scalaFascia() {
  if (!S || !S.fascia || modo3d || !map.getLayer('f-titolo')) return;
  const w = S.fascia.lunghezza_m * 2 ** map.getZoom() / 61680;
  const t = (id, v) => map.setLayoutProperty(id, 'text-size', v), c = (id, r, st) => { map.setPaintProperty(id, 'circle-radius', r); map.setPaintProperty(id, 'circle-stroke-width', st); };
  t('f-titolo', Math.max(10, 0.017 * w)); t('f-guide-et', Math.max(8, 0.0125 * w)); t('f-tacc-et', Math.max(8, 0.0135 * w));
  const r = Math.min(Math.max(3.5, 0.0065 * w), 9);
  c('maniglie', r, Math.max(1.5, r * 0.3)); const rp = Math.max(2, 0.0035 * w), sp = Math.max(1, 0.0035 * w * 0.45);   // tacche normali piccole; gli estremi della via grandi come le maniglie
  map.setPaintProperty('f-tacc-pt', 'circle-radius', ['case', ['==', ['get', 'estremo'], 1], r, rp]);
  map.setPaintProperty('f-tacc-pt', 'circle-stroke-width', ['case', ['==', ['get', 'estremo'], 1], Math.max(1.5, r * 0.3), sp]);
}

// Ridisegna tutto cio che dipende dal tratto scelto [da, a] (distanze assolute).
function aggiorna() {
  const { p, P, fascia, lung, off } = S;
  const lo = Math.min(S.da, S.a), hi = Math.max(S.da, S.a);
  const st = statisticheTratto(p, lo, hi);
  st.q_inizio = quotaA(p, lo); st.q_fine = quotaA(p, hi);
  scheda?.verso(fascia.invertita);
  scheda?.tratto(st, lo, hi);
  const { dentro, fuori } = fascia.aree(lo - off, hi - off);
  imposta('f-dentro', FC(dentro)); imposta('f-fuori', FC(fuori));
  imposta('f-coll', FC(fascia.collegamenti(S.da - off, S.a - off)));
  imposta('f-pend', FC(fascia.pendenze(lo - off, hi - off)));
  imposta('maniglie', FC([S.da, S.a].map((m, i) => ({ type: 'Feature', properties: { quale: i },
    geometry: { type: 'Point', coordinates: modo3d ? percorsoPuntoA(P, m) : fascia.punto(m - off, null) } }))));
  imposta('tratto', { type: 'Feature', properties: {}, geometry: unaLinea(percorsoSotto(P, lo, hi).parti) });
  const km = st.lunghezza_m >= 1000 ? `${fmt(st.lunghezza_m / 1000, 1)} km` : `${fmt(st.lunghezza_m)} m`;
  // Su un tratto breve la fascia è stretta: la riga resta corta (lunghezza, salita, discesa) per non sovrapporsi alle tacche; pendenza media e esagerazione sono nella scheda.
  const etQ = [[lo, st.q_inizio, 'Quota partenza'], [hi, st.q_fine, 'Quota arrivo']].filter(([m, q]) => q != null && m >= S.fin.m0 && m <= S.fin.m1)
    .map(([m, q, n]) => fascia.etichettaQuota(m - off, q, `${n}\n${fmt(q, 1)} m`));
  imposta('f-guide-et', FC([...(S.guideEt || []), ...etQ.map(e => e.punto)]));
  imposta('f-guide', FC([...(S.guideLin || []), ...etQ.map(e => e.filo)]));
  const qv0 = quotaA(p, 0), qv1 = quotaA(p, lung);   // quote dell'intera via (le etichette sul grafico sono quelle del tratto scelto)
  const qq = qv0 != null && qv1 != null ? `Quota partenza ${fmt(qv0, 1)} m  ·  Quota arrivo ${fmt(qv1, 1)} m  ·  ` : '';
  const sv = perId.get(S.id)?.sv, senso = sv && st.lunghezza_m >= 150 ? `Senso unico ${sv > 0 ? 'da partenza ad arrivo' : 'da arrivo a partenza'}  ·  ` : '';
  const stat = st.lunghezza_m < 150
    ? `${qq}${km}  ·  ▲ ${fmt(st.salita_m)} m  ·  ▼ ${fmt(st.discesa_m)} m`
    : `${senso}${qq}${km}  ·  ▲ ${fmt(st.salita_m)} m  ·  ▼ ${fmt(st.discesa_m)} m  ·  pend. media ${fmt(st.pend_media_pct, 1)}%  ·  altezze ×${fmt(fascia.esagerazione, 1)}${fascia.esagerazione === 1 ? ' (scala reale)' : ''}`;
  imposta('f-titolo', FC([fascia.titolo(`${S.nome}\n${stat}`, { nome: S.nome, stat })]));
  if (modo3d) aggiornaTenda(lo, hi);
}

// La tenda e' un grafico appoggiato al terreno: altezza = quota sopra il punto piu' basso della via (+ margine), come la fascia 2D.
// (Non puo' arrivare alla quota assoluta: il profilo di una strada coincide col terreno e il muro sparirebbe.)
function aggiornaTenda(lo, hi) {
  if (!S) { imposta('tenda', VUOTO); imposta('tenda-et', VUOTO); return; }
  if (!S.tenda) S.tenda = creaTenda(S.P, S.p, { modo: 'quota', passo_m: 1 });
  imposta('tenda-et', FC(etichetteTenda(S.P, S.p)));
  imposta('tenda', FC(S.tenda.map(f => ({ ...f, properties: { ...f.properties, dentro: f.properties.a > lo && f.properties.da < hi ? 1 : 0 } }))));
}

// Tratto di via visibile nella mappa: la fascia lo segue quando si sposta o si zooma.
function finestraVisibile() {
  // Zona centrale dello schermo (70%): il tratto in chiaro sta li', il resto della fascia resta tenue e compare con il pan.
  // Si ragiona in pixel (map.project) e non sui bounds, che con la mappa ruotata sono il rettangolo nord-sud che contiene la vista.
  const cont = map.getContainer(), W = cont.clientWidth, H = cont.clientHeight;
  const dentro = c => { const q = map.project(c); return q.x >= 0.15 * W && q.x <= 0.85 * W && q.y >= 0.15 * H && q.y <= 0.85 * H; };
  const N = Math.min(Math.max(Math.ceil(S.lung / 10), 2), 4000), passo = S.lung / N;
  let corrente = null, migliore = null;
  for (let i = 0; i <= N; i++) {
    const m = i * passo;
    if (dentro(percorsoPuntoA(S.P, m))) { if (!corrente) corrente = { i0: i, i1: i }; else corrente.i1 = i; }
    else if (corrente) { if (!migliore || corrente.i1 - corrente.i0 > migliore.i1 - migliore.i0) migliore = corrente; corrente = null; }
  }
  if (corrente && (!migliore || corrente.i1 - corrente.i0 > migliore.i1 - migliore.i0)) migliore = corrente;
  if (!migliore) return null;
  let m0 = Math.max(0, (migliore.i0 - 1) * passo), m1 = Math.min(S.lung, (migliore.i1 + 1) * passo);   // fino al bordo della vista
  const minimo = Math.min(60, S.lung);
  if (m1 - m0 < minimo) { const c = (m0 + m1) / 2; m0 = Math.max(0, c - minimo / 2); m1 = Math.min(S.lung, m0 + minimo); m0 = Math.max(0, m1 - minimo); }
  return [m0, m1];
}
let attesaFinestra = 0;
function seguiLaMappa() {
  if (!S || !S.fascia || modo3d || trascinando !== null) return;
  const f = finestraVisibile();
  if (!f) return;
  const span = f[1] - f[0], { m0, m1 } = S.fin;
  // La fascia costruita ha ancora margine su entrambi i lati e lo zoom e' simile: basta spostare il tratto in chiaro, senza ridisegnare.
  const margineOk = (m0 <= 0 || f[0] - m0 >= 0.1 * span) && (m1 >= S.lung || m1 - f[1] >= 0.1 * span);
  const rapporto = span / (S.visCostruita || span);
  if (margineOk && rapporto > 0.6 && rapporto < 1.6) {
    if (Math.abs(f[0] - S.da) + Math.abs(f[1] - S.a) < Math.max(5, 0.01 * span)) return;
    S.da = f[0]; S.a = f[1]; aggiorna();
    return;
  }
  const mg = 0.4 * span;
  costruisciFascia(Math.max(0, f[0] - mg), Math.min(S.lung, f[1] + mg), map.getBearing(), f);
}

const LAYER_FASCIA = ['f-pannello', 'f-pannello-bordo', 'f-pend-alone', 'f-pend', 'f-base', 'f-tacc-guida', 'f-fuori', 'f-dentro', 'f-guide', 'f-linea', 'f-tacc', 'f-tacc-pt', 'f-coll', 'f-guide-et', 'f-tacc-et', 'f-titolo', 'sonda-gl', 'sonda-gp', 'sonda-gt'];
// Vista satellitare: l'ortofoto prende il posto del rilievo colorato (che, opaco al 85%, la coprirebbe).
function attivaSatellite(on) {
  satellite = on;
  $('bsat').setAttribute('aria-pressed', String(on));
  if (!map.getLayer('satellite')) return;
  map.setLayoutProperty('satellite', 'visibility', on ? 'visible' : 'none');
  aggiornaRilievo();
}
// Il rilievo colorato (DTM con ombre) si vede se acceso per il tab aperto (vedi rilievo.js) e se non c'è l'ortofoto sotto.
function aggiornaRilievo() {
  const on = rilievo.acceso(tabAttiva());
  $('brilievo')?.setAttribute('aria-pressed', String(on));
  if (map?.getLayer('dem')) map.setLayoutProperty('dem', 'visibility', on && !satellite ? 'visible' : 'none');
}
function attivaRilievoColorato(on) {
  rilievo.imposta(tabAttiva(), on);
  aggiornaRilievo();
}
// La fascia del profilo (e le sue maniglie) lascia il posto alle isoviste; in 3D la fascia è già spenta e le maniglie stanno sulla via.
function mostraFascia() {
  const isv = !!isoviste?.acceso;
  for (const id of LAYER_FASCIA) map.setLayoutProperty(id, 'visibility', modo3d || isv ? 'none' : 'visible');
  map.setLayoutProperty('maniglie', 'visibility', !modo3d && isv ? 'none' : 'visible');
}
function attivaIsoviste(on) { isoviste?.imposta(on); }
// Aree pedonali e piazze (poligoni OSM): sotto le strade; il pulsante in barra le accende e spegne.
const LAYER_AREE = ['aree-ped-fill', 'aree-ped-linea', 'aree-ped-et'];
function attivaAree(on) {
  areeOn = on;
  $('baree').setAttribute('aria-pressed', String(on));
  $('mostra-aree').checked = on;
  for (const id of LAYER_AREE) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
}
let versoAcceso = false, coloreClasse = null, versoCon = null;
const opacitaStrade = () => (versoCon ? ['case', ['in', ['get', 'id'], versoCon], 1, 0.5] : 0.85);   // con il colore per verso le vie senza verso fanno da sfondo
function attivaVerso(on) {
  if (!map?.getLayer('strade')) return;
  versoAcceso = on;
  coloreClasse ||= map.getPaintProperty('strade', 'line-color');
  const c = on ? coloreVerso(vie) : coloreClasse;
  for (const l of ['strade', 'sentieri']) map.setPaintProperty(l, 'line-color', c);
  // con il colore per verso le vie colorate si ingrossano e le altre (doppio senso o verso non noto) restano di sfondo
  const conVerso = ['literal', vieConVerso(vie)], largBase = ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 1.8, 18, 5];
  const larg = (a, b) => ['interpolate', ['linear'], ['zoom'], 10, ['case', ['in', ['get', 'id'], conVerso], a[0], b[0]], 14, ['case', ['in', ['get', 'id'], conVerso], a[1], b[1]], 18, ['case', ['in', ['get', 'id'], conVerso], a[2], b[2]]];
  map.setPaintProperty('strade', 'line-width', on ? larg([1.5, 3.6, 8], [0.5, 1.2, 3]) : largBase);
  versoCon = on ? conVerso : null;
  if (typeof filtri !== 'undefined' && filtri) applicaFiltri();
  else map.setPaintProperty('strade', 'line-opacity', opacitaStrade());
  $('mostra-verso').checked = on;
  $('leg-verso').hidden = !on || !$('leg-iso').hidden; $('leg-pend').hidden = on || !$('leg-iso').hidden;
}
function attivaSensi(on) {
  if (!sensi) return;
  sensi.imposta(on);
}
const mq = n => `${Math.round(n).toLocaleString('it-IT')} m²`;
function schedaArea(p, lngLat) {
  const box = document.createElement('div');
  const t = document.createElement('strong'); t.textContent = p.nome || (p.origine === 'pedonale' ? 'Area pedonale senza nome' : 'Piazza senza nome'); box.append(t);
  const riga = txt => { const d = document.createElement('div'); d.textContent = txt; box.append(d); };
  riga(`${p.origine === 'pedonale' ? 'Area pedonale' : 'Piazza'} · ${mq(p.mq_osm)} (misurata sulla mappa OSM)`);
  const anni = typeof p.anni === 'string' ? JSON.parse(p.anni) : p.anni;
  const atti = typeof p.atti === 'string' ? JSON.parse(p.atti) : p.atti;
  if (anni?.length) {
    riga(`Elenco comunale delle aree pedonali: istituita nel ${anni.join(' e ')}, ${mq(p.mq_comune)} dichiarati.`);
    if (atti?.length) riga(atti.join(' · '));
  } else riga('Non compare nell’elenco comunale delle aree pedonali (aggiornato al 2016).');
  popupArea?.remove();
  popupArea = new maplibregl.Popup({ maxWidth: '300px' }).setLngLat(lngLat).setDOMContent(box).addTo(map);
}
let popupArea = null;
function attiva3D(on) {
  modo3d = on;
  $('b3d').setAttribute('aria-pressed', String(on)); 
  mostraFascia();
  map.setLayoutProperty('tenda', 'visibility', on ? 'visible' : 'none');
  map.setLayoutProperty('tenda-et', 'visibility', on ? 'visible' : 'none');
  if (on) {
    map.setTerrain({ source: 'terreno', exaggeration: esagerazione });
    map.setMaxPitch(75);
    map.setPaintProperty('tenda', 'fill-extrusion-height', ['*', ['get', 'h'], esagerazione]);
    if (S && S.fascia) { S.da = 0; S.a = S.lung; aggiorna(); fitPercorso(); }   // in 3D tenda e tratto valgono per l'intera via
    map.easeTo({ pitch: 60, bearing: map.getBearing() || -20, duration: 1200 });
  } else {
    map.setTerrain(null);
    imposta('tenda', VUOTO); imposta('tenda-et', VUOTO);
    if (!S || !S.fascia) map.easeTo({ pitch: 0, bearing: 0, duration: 900 });
    if (S && S.fascia) {
      const b = orientaFascia();                   // la fascia riparte dalla via intera, ruotata per leggersi, poi segue la mappa
      setTimeout(() => { const [[x0, y0], [x1, y1]] = S.fascia.limiti(); map.fitBounds([[x0, y0], [x1, y1]], { padding: margini(), maxZoom: 17, pitch: 0, bearing: b }); }, 950);
    }
  }
}
// Costruisce la fascia dell'intera via e restituisce la rotazione della mappa che la rende orizzontale (grafico e testi leggibili).
function orientaFascia() {
  costruisciFascia(0, S.lung, 0);
  const b = S.fascia.bearing;
  costruisciFascia(0, S.lung, b);
  return b;
}
function fitPercorso() {
  const b = new maplibregl.LngLatBounds();
  percorsoPunti(S.P).forEach(c => b.extend(c));
  map.fitBounds(b, { padding: { ...margini(), top: 90 }, maxZoom: 16, pitch: 60 });
}

function sondaA(m) {
  scheda?.cursore(m);
  const svuota = () => { imposta('sonda', VUOTO); imposta('sonda-g', VUOTO); imposta('sonda-gl', VUOTO); };
  if (!S || m == null) { svuota(); return; }
  const q = quotaA(S.p, m);
  if (q == null) { svuota(); return; }
  const testo = `${fmt(q, 1)} m · ${fmt(m)} m`;
  imposta('sonda', { type: 'Feature', properties: { testo }, geometry: { type: 'Point', coordinates: percorsoPuntoA(S.P, m) } });
  // stessa lettura sul grafico: punto sulla curva, filo verticale fino all'asse, quota e distanza
  if (S.fascia && !modo3d && m >= S.off && m <= S.fin.m1) {
    const x = m - S.off, alto = S.fascia.punto(x, q), basso = S.fascia.punto(x, null);
    imposta('sonda-g', { type: 'Feature', properties: { testo }, geometry: { type: 'Point', coordinates: alto } });
    imposta('sonda-gl', { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [basso, alto] } });
  } else { imposta('sonda-g', VUOTO); imposta('sonda-gl', VUOTO); }
}

// Le vie cliccabili sotto il punto trascinato dalle isoviste (riquadro di 24 px), con la geometria intera.
function vieSotto({ x, y }) {
  const sotto = map.queryRenderedFeatures([[x - 12, y - 12], [x + 12, y + 12]], { layers: ['bersaglio'] });
  return [...new Set(sotto.map(s => s.properties.id))].filter(id => perId.has(id) && feat.has(id)).map(id => {
    const g = feat.get(id).geometry;
    return { id, parti: g.type === 'LineString' ? [g.coordinates] : g.coordinates };
  });
}

// `resta`: la mappa non si muove (cambio di via trascinando il punto delle isoviste).
async function seleziona(id, { resta = false } = {}) {
  const v = perId.get(id), f = feat.get(id);
  if (!f) return;
  correnteId = id; S = null;
  map.setFilter('selezione', ['==', ['get', 'id'], id]);
  const nome = v?.nome || v?.nome_odonimo || (f.properties.categoria === 'sentiero' ? 'Sentiero senza nome' : 'Strada senza nome');
  for (const n of [...FONTI_FASCIA, 'maniglie', 'tratto', 'sonda', 'tenda', 'tenda-et']) imposta(n, VUOTO);
  const g = f.geometry, parti = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
  const np = f.properties.np ?? parti.length;                 // le prime np parti formano il grafico, le altre sono solo disegnate
  if (!v) isoviste?.via(null);
  if (!v) { scheda.vuota('Tratto troppo corto per mostrare una scheda.'); return; }
  scheda.vuota('Carico la scheda…');
  let p;
  try { p = await (await fetch(`data/profili/${id}.json`)).json(); }
  catch { isoviste?.via({ id, nome, parti: parti.slice(0, np), pezzi: null }); scheda.mostra({ v, p: null, territorio: territoriDati.vie[id], acc: schedaVia(accDati, id), inc: incidentiVia(incDati, id) }); return; }
  if (correnteId !== id) return;
  isoviste?.via({ id, nome, parti: parti.slice(0, np), pezzi: p.pezzi, profilo: p });
  scheda.mostra({ v, p, ind: indicatoriVia(p, parti.slice(0, np)), cicl: ciclabilita(p), barr: barrierePendenza(p), acc: schedaVia(accDati, id), inc: incidentiVia(incDati, id), territorio: territoriDati.vie[id], ambito: () => (S ? ambito() : [0, 1]) });
  const lung = p.d[p.d.length - 1] || 1;
  S = { id, nome, p, P: creaPercorso(parti.slice(0, np), p.pezzi), lung, fin: null, off: 0, fascia: null, da: 0, a: lung };
  if (!p.segmenti.length) return;
  if (modo3d) { costruisciFascia(0, lung); if (!resta) fitPercorso(); return; }
  const b = orientaFascia();
  if (isoviste?.acceso) { if (!resta) inquadraVia(f); return; }   // senza fascia in vista si inquadra la via
  if (resta) return;
  const [[x0, y0], [x1, y1]] = S.fascia.limiti();
  map.fitBounds([[x0, y0], [x1, y1]], { padding: margini(), maxZoom: 17, bearing: b });
}
function inquadraVia(f) {
  const b = new maplibregl.LngLatBounds();
  tuttiPunti(f.geometry).forEach(c => b.extend(c));
  map.fitBounds(b, { padding: margini(), maxZoom: 17, bearing: map.getBearing() });
}

// Reset della ricerca: toglie la via scelta, il profilo, il civico e svuota la scheda.
function azzeraSelezione() {
  correnteId = null; S = null;
  isoviste?.via(null);
  popupCivico?.remove(); popupCivico = null;
  if (map?.getLayer('selezione')) map.setFilter('selezione', ['==', ['get', 'id'], '']);
  for (const n of [...FONTI_FASCIA, 'maniglie', 'tratto', 'sonda', 'tenda', 'tenda-et']) imposta(n, VUOTO);
  scheda.vuota();
}

function vaiA(id) {
  const f = feat.get(id); if (!f) return;
  const b = new maplibregl.LngLatBounds();
  tuttiPunti(f.geometry).forEach(c => b.extend(c));
  map.fitBounds(b, { padding: 60, maxZoom: 17 });
  seleziona(id);
}

// Il civico scelto nella ricerca: la mappa ci arriva da vicino e un cerchio lo segna.
let popupCivico = null;
function vaiAlCivico(c) {
  popupCivico?.remove();
  map.flyTo({ center: [c.lon, c.lat], zoom: Math.max(map.getZoom(), 18), essential: true });
  const box = document.createElement('div');
  const t = document.createElement('strong'); t.textContent = `${c.via} ${c.n}`; box.append(t);
  const d = document.createElement('div'); d.textContent = [c.quartiere, c.upl].filter(Boolean).join(' · ') || 'Posizione indicativa (ANNCSU)'; box.append(d);
  popupCivico = new maplibregl.Popup({ maxWidth: '260px' }).setLngLat([c.lon, c.lat]).setDOMContent(box).addTo(map);
}

function maniglie() {
  const inizia = e => { if (!S || !S.fascia) return; e.preventDefault(); trascinando = e.features[0].properties.quale; map.dragPan.disable(); map.getCanvas().style.cursor = 'grabbing'; };
  const muovi = e => {
    if (trascinando === null || !S) return;
    const pt = [e.lngLat.lng, e.lngLat.lat];
    const m = modo3d ? percorsoProietta(S.P, pt).m : S.off + S.fascia.distanzaDa(pt);
    if (trascinando === 0) S.da = m; else S.a = m;
    aggiorna();
  };
  const fine = () => { if (trascinando === null) return; trascinando = null; map.dragPan.enable(); map.getCanvas().style.cursor = ''; };
  map.on('zoom', scalaFascia);
  map.on('mousedown', 'maniglie', inizia); map.on('touchstart', 'maniglie', inizia);
  map.on('mousemove', muovi); map.on('touchmove', muovi);
  map.on('mouseup', fine); map.on('touchend', fine); map.on('touchcancel', fine);
  // Rilascio fuori dalla mappa (pannelli, bordo finestra) o perdita del focus: senza questi, dragPan restava spento e la fascia non seguiva più la vista.
  window.addEventListener('mouseup', fine); window.addEventListener('touchend', fine); window.addEventListener('touchcancel', fine); window.addEventListener('blur', fine);
  map.on('mouseenter', 'maniglie', () => { if (trascinando === null) map.getCanvas().style.cursor = 'grab'; });
  map.on('mouseleave', 'maniglie', () => { if (trascinando === null) map.getCanvas().style.cursor = ''; });
  // sonda: passando sulla fascia
  map.on('mousemove', ['f-pannello', 'f-dentro', 'f-fuori'], e => { if (S && S.fascia && trascinando === null) sondaA(S.off + S.fascia.distanzaDa([e.lngLat.lng, e.lngLat.lat])); });
  map.on('mouseleave', ['f-pannello', 'f-dentro', 'f-fuori'], () => sondaA(null));
  map.on('mousemove', 'tenda', e => { if (S && trascinando === null && e.features[0]) sondaA((e.features[0].properties.da + e.features[0].properties.a) / 2); });
  map.on('mouseleave', 'tenda', () => sondaA(null));
  $('esag-r').addEventListener('input', e => {
    esagerazione = +e.target.value; $('esag-v').textContent = `×${esagerazione}`;
    if (!modo3d && S && S.fin) { const { da, a } = S; costruisciFascia(S.fin.m0, S.fin.m1); S.da = da; S.a = a; aggiorna(); }
    if (modo3d) { map.setTerrain({ source: 'terreno', exaggeration: esagerazione }); map.setPaintProperty('tenda', 'fill-extrusion-height', ['*', ['get', 'h'], esagerazione]); }
  });
  // la fascia segue la mappa mentre la si sposta e al termine del movimento
  map.on('move', () => { const t = Date.now(); if (t - attesaFinestra > 200) { attesaFinestra = t; seguiLaMappa(); } });
  map.on('moveend', seguiLaMappa);
}

// Territorio scelto (il più specifico) in mappa; vie fuori filtro smorzate, mai nascoste.
const SMORZATA = 0.12;
let ultimoTerritorio = '', ultimaFirma = null;
// Live Zoom (come in terremoti-italia): a ogni cambio di filtro la mappa si adatta alle vie rimaste. Acceso se mai scelto.
const CHIAVE_LIVE_ZOOM = 'analisi-strade-live-zoom';
let liveZoom = (() => { try { return localStorage.getItem(CHIAVE_LIVE_ZOOM) !== '0'; } catch { return true; } })();
function riquadroVie(ids) {
  const b = new maplibregl.LngLatBounds();
  const visita = c => typeof c[0] === 'number' ? b.extend(c) : c.forEach(visita);
  for (const id of ids) { const g = feat.get(id)?.geometry; if (g?.coordinates) visita(g.coordinates); }
  return b.isEmpty() ? null : b;
}
function applicaFiltri() {
  if (!map || !map.getLayer('strade')) return;
  const attive = filtri.vieAttive(['via']);
  const dentro = attive ? ['in', ['get', 'id'], ['literal', [...attive]]] : null;
  map.setPaintProperty('strade', 'line-opacity', dentro ? ['case', dentro, opacitaStrade(), SMORZATA] : opacitaStrade());
  map.setPaintProperty('sentieri', 'line-opacity', dentro ? ['case', dentro, 1, SMORZATA] : 1);
  const liv = ['upl', 'quart', 'circ'].find(l => filtri.stato[l]), id = liv ? filtri.stato[liv] : '';
  const { via, ...senzaVia } = filtri.stato, firma = JSON.stringify(senzaVia);
  const f = ['all', ['==', ['get', 'livello'], liv || ''], ['==', ['get', 'id'], id]];
  map.setFilter('territorio-fill', f); map.setFilter('territorio-linea', f);
  if (liv && `${liv}/${id}` !== ultimoTerritorio) {
    const g = territoriGeo.features.find(t => t.properties.livello === liv && t.properties.id === id);
    const b = new maplibregl.LngLatBounds();
    g.geometry.coordinates.flat(g.geometry.type === 'MultiPolygon' ? 2 : 1).forEach(c => b.extend(c));
    map.fitBounds(b, { padding: margini(), maxZoom: 16 });
  } else if (liveZoom && attive && attive.size && ultimaFirma !== null && firma !== ultimaFirma) {
    const b = riquadroVie(attive);
    if (b) map.fitBounds(b, { padding: margini(), maxZoom: 16 });
  }
  ultimaFirma = firma;
  ultimoTerritorio = liv ? `${liv}/${id}` : '';
}

let iniziale = null, saltaAdatta = false;   // iniziale: vista ricevuta da un link di condivisione (?v=)
async function avvio() {
  iniziale = statoDaIndirizzo(location.search);
  const [elenco, rete, territori, geo] = await Promise.all(['data/vie.json', 'data/rete.geojson', 'data/territori.json', 'data/territori.geojson'].map(u => fetch(u).then(r => r.json())));
  territoriGeo = geo; territoriDati = territori;
  accDati = await fetch('data/accessibilita.json').then(r => r.json()).catch(() => null);   // senza questo file la tab dice «non disponibili»
  incDati = await fetch('data/incidenti.json').then(r => r.json()).catch(() => null);
  resDati = await fetch('data/residenti_pendenza.json').then(r => r.json()).catch(() => null);
  areeDati = await fetch('data/aree_pedonali.geojson').then(r => r.json()).catch(() => null);   // livello facoltativo
  sensiDati = await fetch('data/sensi.geojson').then(r => r.json()).catch(() => null);          // livello facoltativo
  isoDati = await fetch('data/isocrone.json').then(r => r.json()).catch(() => null);
  vie = elenco; vie.forEach(v => perId.set(v.id, v)); rete.features.forEach(f => feat.set(f.properties.id, f));
  filtri = creaFiltri(territori, vie, TIPI);
  ricerca = creaRicerca(filtri, { onCambio: applicaFiltri, vaiA, onReset: azzeraSelezione, civici: {
    valido: t => !!separaCivico(t),
    cerca: async t => trovaCivici(await leggiCivici(), t),
    vaiA: vaiAlCivico } });
  scheda = creaScheda($('tp-scheda'), { fmt, tipi: TIPI, onSonda: m => sondaA(m),
    onCursore: (chiave, val) => { if (!S || !S.fascia) return; const [a0, a1] = ambito(); S[chiave] = a0 + (val / 1000) * (a1 - a0); aggiorna(); },
    onMisura: () => misura.apri(), onMappa: m => {
    if (m.territorio) { filtri.imposta(...m.territorio); ricerca.aggiorna(); } else if (m.via) vaiA(m.via);
  } });
  scheda.vuota();
  pannello = creaPannello({ area: $('area'), mappaWrap: $('mappa-wrap'), linguetta: $('linguetta'), grip: $('dx-grip'), chiudi: $('dx-chiudi'),
    onCambio: () => map?.resize() });
  const info = creaFonti();
  tabAcc = creaTabAccessibilita($('tp-accessibilita'), { dati: accDati, residenti: resDati, nomeVia: id => perId.get(id)?.nome,
    onTerritorio: (liv, id) => { filtri.imposta(liv, id); ricerca.aggiorna(); }, onVia: id => { vaiA(id); misura.tab('scheda'); } });
  tabIso = creaTabIsocrone($('tp-isocrone'), { dati: isoDati, onTerritorio: (liv, id) => { filtri.imposta(liv, id); ricerca.aggiorna(); }, onMappa: o => mappaIso?.mostra(o), onLegenda: n => { const b = $('leg-iso'); b.replaceChildren(...(n ? [n] : [])); b.hidden = !n; $('leg-pend').hidden = !!n || versoAcceso; $('leg-verso').hidden = !!n || !versoAcceso; } });
  // Le vie più pericolose si evidenziano in mappa solo mentre la tab «Incidenti» è aperta; gli incidenti non sono mai disegnati.
  tabInc = creaTabIncidenti($('tp-incidenti'), { dati: incDati, vie: () => vie, onVia: id => { vaiA(id); },
    onMappa: ids => { if (map?.getLayer('pericolose')) { map.setFilter('pericolose', ['in', ['get', 'id'], ['literal', ids || []]]); map.setLayoutProperty('pericolose', 'visibility', ids ? 'visible' : 'none'); } else daEvidenziare = ids; } });
  tabPerc = creaTabPercorso($('tp-percorso'), { onMappa: o => mappaPerc?.imposta(o), onSonda: p => mappaPerc?.sonda(p), onAttesa: b => mappaPerc?.inAttesa(b), onAdatta: l => saltaAdatta ? (saltaAdatta = false) : mappaPerc?.adatta(l, () => ({ ...margini(), left: innerWidth > 640 ? 340 : 70 })) });   // a sinistra c'è la legenda: il percorso non ci finisce sotto
  tabRag = creaTabRaggio($('tp-raggio'), { tabella: $('rag-tabella'), infoVia: id => { const v = perId.get(id); if (!v) return null; const f = righeFondo(v, TIPI, fmt).righe; return { nome: v.nome, categoria: v.categoria, tipo: f[0][1], fondo: [f[1][1], f[2][1]].filter(x => x !== 'non rilevata').join(' · ') || 'non rilevato' }; }, onElenco: c => { const bt = $('b-tabella'); if (bt) bt.hidden = !c; map?.resize?.(); }, territori: () => geo.features, iniziale: iniziale?.rag && { lon: iniziale.rag.c?.[0], lat: iniziale.rag.c?.[1], budget: iniziale.rag.t ?? 15, v: iniziale.rag.v ?? 1.4, scale: iniziale.rag.s !== 0, profilo: iniziale.rag.p ?? 'medio', ar: iniziale.rag.ar === 1 }, onColori: c => mappaRag?.colori(c), onRilascia: (x, y) => { const r = map.getCanvas().getBoundingClientRect(), t = document.elementFromPoint(x, y); if (t === map.getCanvas() || t?.closest('.maplibregl-marker')) tabRag.clic(map.unproject([x - r.left, y - r.top])); }, onMappa: o => mappaRag?.imposta(o), onAttesa: b => mappaRag?.inAttesa(b), onAdatta: fc => { if (saltaAdatta) { saltaAdatta = false; return; } const b = new maplibregl.LngLatBounds(); fc.features.forEach(f => f.geometry.coordinates.forEach(c => b.extend(c))); map.fitBounds(b, { padding: { ...margini(), left: innerWidth > 640 ? 340 : 70 }, maxZoom: 17 }); } });
  tabVista = creaTabVista($('tp-vista'), { onPunto: i => isoviste?.vai(i), territori: () => territoriGeo?.features });
  misura = creaMisura('', { onApri: () => pannello.imposta(true), onTab: id => { aggiornaRilievo(); attivaIsoviste(id === 'vista'); if (id === 'accessibilita') tabAcc.mostra(); if (id === 'incidenti') tabInc.mostra(); else tabInc.nascondi(); if (id === 'isocrone') tabIso.mostra(); else { tabIso.nascondi(); mappaIso?.nascondi(); } if (id === 'percorso') { mappaPerc?.mostra(); tabPerc.mostra(); } else { tabPerc.nascondi(); mappaPerc?.nascondi(); } if (id === 'raggio') { mappaRag?.mostra(); tabRag.mostra(); } else { tabRag.nascondi(); mappaRag?.nascondi(); } } });
  map = new maplibregl.Map({
    container: 'mappa', hash: !iniziale?.c, ...(iniziale?.c ? { center: iniziale.c, zoom: iniziale.z ?? 14, bearing: iniziale.b ?? 0, pitch: iniziale.p ?? 0 } : { bounds: VISTA_BASE.bbox, fitBoundsOptions: { padding: paddingHome() } }), maxBounds: LIMITE, maxZoom: 19, attributionControl: { compact: true },
    style: 'https://tiles.openfreemap.org/styles/positron',
  });
  map.addControl(creaBarraMappa(map, VISTA_BASE, info), 'top-right');
  // Tasto destro sulla mappa = reset, ma solo se non è un trascinamento (col destro si ruota la mappa).
  let giu = null;
  map.getCanvas().addEventListener('mousedown', e => { if (e.button === 2) giu = [e.clientX, e.clientY]; });
  map.on('contextmenu', e => {
    const o = e.originalEvent; o.preventDefault();
    if (giu && Math.hypot(o.clientX - giu[0], o.clientY - giu[1]) > 4) return;
    ricerca?.azzera();
  });
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-right');
  const posMouse = document.createElement('div');
  posMouse.className = 'pos-mouse maplibregl-ctrl';
  posMouse.textContent = 'Lat — · Lon —';
  map.addControl({ onAdd: () => posMouse, onRemove: () => posMouse.remove() }, 'bottom-right');
  // Da tablet in su le coordinate stanno a destra della legenda (stesso fondo); su telefono restano nel gruppo in basso a destra.
  const legenda = document.querySelector('.legenda'), ctrlDx = posMouse.parentElement, largo = matchMedia('(min-width:641px)');
  const sistemaCoord = () => {
    if (largo.matches) { legenda.after(posMouse); posMouse.classList.add('pos-legenda'); }
    else { posMouse.classList.remove('pos-legenda'); ctrlDx.prepend(posMouse); }
    posMouse.style.removeProperty('left');
    if (largo.matches) { posMouse.style.left = `${legenda.offsetLeft + legenda.offsetWidth + 8}px`; posMouse.style.bottom = getComputedStyle(legenda).bottom; }
  };
  sistemaCoord(); largo.addEventListener('change', sistemaCoord);
  new ResizeObserver(() => { if (largo.matches) sistemaCoord(); }).observe(legenda);
  const logo = document.createElement('a');
  logo.className = 'logo-ods maplibregl-ctrl';
  logo.href = 'https://opendatasicilia.it/'; logo.target = '_blank'; logo.rel = 'noopener'; logo.title = 'OpenDataSicilia';
  logo.innerHTML = '<img src="img/opendatasicilia.png" alt="OpenDataSicilia" height="80">';
  map.addControl({ onAdd: () => logo, onRemove: () => logo.remove() }, 'bottom-right');
  // La barra strumenti (in alto) finisce dove comincia il gruppo in basso a destra: logo, scala e crediti restano liberi.
  const altoDx = map.getContainer().querySelector('.maplibregl-ctrl-top-right'), bassoDx = map.getContainer().querySelector('.maplibregl-ctrl-bottom-right');
  const limiteBarra = () => { altoDx.style.bottom = `${map.getContainer().clientHeight - bassoDx.offsetTop}px`; };
  const osservaBarra = new ResizeObserver(limiteBarra);
  for (const e of [map.getContainer(), bassoDx]) osservaBarra.observe(e);
  map.on('mousemove', e => { posMouse.textContent = `Lat ${e.lngLat.lat.toFixed(5)} · Lon ${e.lngLat.lng.toFixed(5)}`; });
  map.on('mouseout', () => { posMouse.textContent = 'Lat — · Lon —'; });
  map.on('load', async () => {
    mappaBase(map);
    // Crediti della mappa chiusi di default (si aprono dal pulsante «i»).
    const attr = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
    attr?.removeAttribute('open'); attr?.classList.remove('maplibregl-compact-show');
    const prima = map.getStyle().layers.find(l => l.type === 'symbol')?.id;
    map.addSource('rete', { type: 'geojson', data: rete });
    for (const n of ['f-dentro', 'f-fuori', 'f-linea', 'f-guide', 'f-guide-et', 'f-tacc', 'f-tacc-et', 'f-tacc-pt', 'f-titolo', 'f-coll', 'maniglie', 'tratto', 'sonda', 'sonda-g', 'sonda-gl', 'tenda', 'tenda-et', 'f-pannello', 'f-base', 'f-tacc-guida', 'f-pend'])
      map.addSource(n, { type: 'geojson', data: VUOTO });
    const base = new URL('.', location.href).href;
    const BB = [13.2424, 38.0502, 13.4527, 38.2247];
    map.addSource('terreno', { type: 'raster-dem', tiles: [`${base}tiles/terrain/{z}/{x}/{y}.png`], encoding: 'terrarium', tileSize: 256,
      minzoom: 8, maxzoom: 15, bounds: BB });
    // rilievo colorato con le ombre: gli stessi tile dell'app dtm_v13_app (schema TMS)
    map.addSource('dem', { type: 'raster', tiles: [`${base}tiles/dem/{z}/{x}/{y}.png`], tileSize: 256, scheme: 'tms',
      minzoom: 8, maxzoom: 15, bounds: BB, attribution: 'DTM: HR-DTM-5m, Panza et al. 2026 (CC BY 4.0)' });
    map.addSource('ortofoto', { type: 'raster', tileSize: 256, maxzoom: 19,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      attribution: 'Immagini © Esri, Maxar, Earthstar Geographics' });
    const colore = ['match', ['get', 'classe'], 'agevole', COLORI.agevole, 'impegnativa', COLORI.impegnativa,
      'difficile', COLORI.difficile, 'non accessibile', COLORI['non accessibile'], COLORI.nd];
    const larg = ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 1.8, 18, 5];
    map.addLayer({ id: 'dem', type: 'raster', source: 'dem', paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0 } }, prima);
    map.addLayer({ id: 'satellite', type: 'raster', source: 'ortofoto', layout: { visibility: satellite ? 'visible' : 'none' }, paint: { 'raster-fade-duration': 0 } }, 'dem');
    aggiornaRilievo();
    map.addSource('territori', { type: 'geojson', data: territoriGeo });
    map.addLayer({ id: 'territorio-fill', type: 'fill', source: 'territori', filter: ['==', ['get', 'id'], ''],
      paint: { 'fill-color': '#1f6f8b', 'fill-opacity': 0.07 } }, prima);
    map.addLayer({ id: 'territorio-linea', type: 'line', source: 'territori', filter: ['==', ['get', 'id'], ''],
      paint: { 'line-color': '#1f6f8b', 'line-width': 2.4, 'line-dasharray': [3, 2] } }, prima);
    map.addSource('aree-ped', { type: 'geojson', data: areeDati || VUOTO });
    map.addLayer({ id: 'aree-ped-fill', type: 'fill', source: 'aree-ped', layout: { visibility: 'none' }, paint: { 'fill-color': '#d9a441', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.35, 17, 0.5] } }, prima);
    map.addLayer({ id: 'aree-ped-linea', type: 'line', source: 'aree-ped', layout: { visibility: 'none' }, paint: { 'line-color': '#a8741a', 'line-width': 1, 'line-opacity': 0.8 } }, prima);
    map.addLayer({ id: 'aree-ped-et', type: 'symbol', source: 'aree-ped', minzoom: 16, layout: { visibility: 'none', 'text-field': ['get', 'nome'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8 },
      paint: { 'text-color': '#6b4a0e', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
    map.addLayer({ id: 'strade', type: 'line', source: 'rete', filter: ['==', ['get', 'categoria'], 'strada'],
      paint: { 'line-color': colore, 'line-width': larg, 'line-opacity': 0.85 } }, prima);
    map.addLayer({ id: 'sentieri', type: 'line', source: 'rete', filter: ['==', ['get', 'categoria'], 'sentiero'],
      paint: { 'line-color': colore, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 14, 2.4, 18, 5], 'line-dasharray': [2, 1.5], 'line-opacity': 0.95 } }, prima);
    map.addLayer({ id: 'selezione', type: 'line', source: 'rete', filter: ['==', ['get', 'id'], ''],
      paint: { 'line-color': '#1d2330', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 18, 9], 'line-opacity': 0.35 } }, 'strade');
    map.addLayer({ id: 'f-pannello', type: 'fill', source: 'f-pannello', paint: { 'fill-color': '#f6f8fc', 'fill-opacity': 0.94 } }, prima);
    map.addLayer({ id: 'f-pannello-bordo', type: 'line', source: 'f-pannello', layout: { 'line-join': 'round' }, paint: { 'line-color': '#7a1f94', 'line-width': 1.2, 'line-opacity': 0.35 } }, prima);
    map.addLayer({ id: 'f-guide', type: 'line', source: 'f-guide', paint: { 'line-color': '#8a90a3', 'line-width': 0.8, 'line-opacity': 0.55, 'line-dasharray': [3, 3] } }, prima);
    map.addLayer({ id: 'f-fuori', type: 'fill', source: 'f-fuori', paint: { 'fill-color': '#c9a3d8', 'fill-opacity': 0.4 } }, prima);
    map.addLayer({ id: 'f-dentro', type: 'fill', source: 'f-dentro', paint: { 'fill-color': '#9a2fb0', 'fill-opacity': 0.55 } }, prima);
    map.addLayer({ id: 'f-linea', type: 'line', source: 'f-linea', layout: { 'line-join': 'round' }, paint: { 'line-color': '#5b1673', 'line-width': 1, 'line-opacity': 0.6 } }, prima);
    // cresta colorata per pendenza (stesse classi e colori delle strade in mappa), con alone bianco per staccarla dal riempimento
    map.addLayer({ id: 'f-pend-alone', type: 'line', source: 'f-pend', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 6.5, 'line-opacity': ['case', ['==', ['get', 'dentro'], 1], 0.95, 0.5] } }, prima);
    map.addLayer({ id: 'f-pend', type: 'line', source: 'f-pend', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
      'line-color': ['step', ['get', 'pend'], COLORI.agevole, 5.0001, COLORI.impegnativa, 8.0001, COLORI.difficile, 12.0001, COLORI['non accessibile']],
      'line-width': 4, 'line-opacity': ['case', ['==', ['get', 'dentro'], 1], 1, 0.55] } }, prima);
    map.addLayer({ id: 'f-base', type: 'line', source: 'f-base', paint: { 'line-color': '#b8955a', 'line-width': 2.2 } }, prima);
    map.addLayer({ id: 'f-tacc-guida', type: 'line', source: 'f-tacc-guida', paint: { 'line-color': '#6b7080', 'line-width': 0.8, 'line-opacity': 0.75 } }, prima);
    map.addLayer({ id: 'f-tacc-pt', type: 'circle', source: 'f-tacc-pt', paint: { 'circle-radius': 3.5, 'circle-color': '#fff', 'circle-stroke-color': '#5b1673', 'circle-stroke-width': 1.6 } }, prima);
    map.addLayer({ id: 'f-tacc', type: 'line', source: 'f-tacc', paint: { 'line-color': '#1d2330', 'line-width': 1.4 } }, prima);
    map.addLayer({ id: 'f-coll', type: 'line', source: 'f-coll', layout: { 'line-cap': 'round' },
      paint: { 'line-color': '#1d2330', 'line-width': 1.8, 'line-dasharray': [0.1, 2] } }, prima);
    map.addLayer({ id: 'tratto', type: 'line', source: 'tratto',
      paint: { 'line-color': '#1f6f8b', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 18, 8] } }, prima);
    map.addLayer({ id: 'pericolose', type: 'line', source: 'rete', filter: ['in', ['get', 'id'], ['literal', daEvidenziare || []]], layout: { visibility: daEvidenziare ? 'visible' : 'none' },
      paint: { 'line-color': '#b3261e', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 5, 18, 12], 'line-opacity': 0.9 } }, prima);
    map.addLayer({ id: 'bersaglio', type: 'line', source: 'rete', paint: { 'line-width': 16, 'line-opacity': 0 } }, prima);
    const testo = (id, src, extra = {}, paint = {}) => map.addLayer({ id, type: 'symbol', source: src,
      layout: { 'text-field': ['get', 'testo'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-allow-overlap': true, ...extra },
      paint: { 'text-color': '#1d2330', 'text-halo-color': '#fff', 'text-halo-width': 1.6, ...paint } });
    testo('f-guide-et', 'f-guide-et', { 'text-anchor': ['get', 'ancora'], 'text-offset': [0, 0], 'text-rotate': ['get', 'ang'], 'text-rotation-alignment': 'map', 'text-pitch-alignment': 'viewport', 'text-size': 12 });
    testo('f-tacc-et', 'f-tacc-et', { 'text-anchor': 'top', 'text-offset': [0, 0.25], 'text-size': 12, 'text-rotate': ['get', 'ang'], 'text-rotation-alignment': 'map', 'text-pitch-alignment': 'viewport' });
    testo('f-titolo', 'f-titolo', { 'text-field': ['format', ['get', 'nome'], { 'font-scale': 1.15, 'text-font': ['literal', ['Noto Sans Bold']], 'text-color': '#2a1236' }, '\n', {}, ['get', 'stat'], { 'font-scale': 0.78, 'text-color': '#5a6275' }],
      'text-size': 12, 'text-font': ['Noto Sans Regular'], 'text-max-width': 40, 'text-justify': 'center', 'text-line-height': 1.45, 'text-rotate': ['get', 'ang'], 'text-rotation-alignment': 'map', 'text-pitch-alignment': 'viewport' });
    // la fascia sta sopra anche ai nomi delle vie della mappa base, che altrimenti si leggono attraverso il pannello
    for (const id of ['f-pannello', 'f-pannello-bordo', 'f-guide', 'f-fuori', 'f-dentro', 'f-linea', 'f-pend-alone', 'f-pend', 'f-base', 'f-tacc-guida', 'f-tacc', 'f-tacc-pt', 'f-coll']) map.moveLayer(id, 'f-guide-et');
    map.addLayer({ id: 'tenda', type: 'fill-extrusion', source: 'tenda', layout: { visibility: 'none' }, paint: {
      'fill-extrusion-color': ['case', ['==', ['get', 'dentro'], 1], '#6a3d9a', '#c3a6dc'],
      'fill-extrusion-height': ['*', ['get', 'h'], esagerazione], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.85 } }, prima);
    testo('tenda-et', 'tenda-et', { 'text-anchor': 'bottom', 'text-offset': [0, -1.8], 'text-size': 13, 'text-font': ['Noto Sans Bold'], visibility: 'none', 'text-pitch-alignment': 'viewport' });
    map.addLayer({ id: 'maniglie', type: 'circle', source: 'maniglie',
      paint: { 'circle-radius': 8, 'circle-color': '#d62828', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });
    map.addLayer({ id: 'sonda', type: 'circle', source: 'sonda',
      paint: { 'circle-radius': 6, 'circle-color': '#1f6f8b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });
    map.addLayer({ id: 'sonda-gl', type: 'line', source: 'sonda-gl', paint: { 'line-color': '#1d2330', 'line-width': 1.2, 'line-dasharray': [2, 2] } });
    map.addLayer({ id: 'sonda-gp', type: 'circle', source: 'sonda-g',
      paint: { 'circle-radius': 4.5, 'circle-color': '#1f6f8b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    testo('sonda-gt', 'sonda-g', { 'text-anchor': 'bottom', 'text-offset': [0, -0.9], 'text-size': 12, 'text-font': ['Noto Sans Bold'], 'text-pitch-alignment': 'viewport' });
    testo('sonda-et', 'sonda', { 'text-anchor': 'bottom', 'text-offset': [0, -1], 'text-size': 12, 'text-font': ['Noto Sans Bold'] });
    if (sensiDati) sensi = creaSensi(map, { dati: sensiDati, lineaPrima: 'f-pannello', frecciaPrima: 'f-pannello',
      onCambio: on => { const b = $('bsensi'); if (b) b.setAttribute('aria-pressed', String(on)); $('mostra-sensi').checked = on; } });
    map.on('click', 'aree-ped-fill', e => {
      if (trascinando !== null || mappaPerc?.cattura() || mappaRag?.cattura() || !areeOn || map.queryRenderedFeatures(e.point, { layers: ['bersaglio'] }).length) return;   // una strada sotto il dito vince
      if (e.features[0]) schedaArea(e.features[0].properties, e.lngLat);
    });
    map.on('mouseenter', 'aree-ped-fill', () => { if (trascinando === null) map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'aree-ped-fill', () => { if (trascinando === null) map.getCanvas().style.cursor = ''; });
    map.on('click', 'bersaglio', e => { if (!isoviste?.sopraSimbolo(e.point) && trascinando === null && !mappaPerc?.cattura() && !mappaRag?.cattura()) { if (e.features[0].properties.id === correnteId && isoviste?.sposta(e.lngLat, 40)) return; seleziona(e.features[0].properties.id); sensi?.mostra(e.point, e.lngLat); } });
    map.on('mouseenter', 'bersaglio', () => { if (trascinando === null && !isoviste?.trascina) map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'bersaglio', () => { if (trascinando === null && !isoviste?.trascina) map.getCanvas().style.cursor = ''; });
    isoviste = creaIsoviste(map, { legenda: $('leg-vista'), sotto: 'selezione', onStato: s => tabVista.aggiorna(s), vieSotto, onCambiaVia: id => seleziona(id, { resta: true }), onCambio: on => {
      $('mostra-isoviste').checked = on;
      mostraFascia();
      // le isoviste sono un'analisi a sé: accenderle apre il loro tab, lasciarlo le spegne
      if (on && tabAttiva() !== 'vista') { if (!matchMedia('(max-width:640px)').matches) pannello.imposta(true); misura.tab('vista'); }
      else if (!on && tabAttiva() === 'vista') misura.tab('scheda');
    } });
    if (tabAttiva() === 'vista') attivaIsoviste(true);      // tab aperto prima della fine del caricamento della mappa
    mappaIso = creaMappaIsocrone(map, { prima, davanti: 'f-pannello' });
    mappaPerc = creaMappaPercorso(map, { davanti: 'f-pannello', onClick: ll => tabPerc.clic(ll) });
    mappaRag = creaMappaRaggio(map, { descrivi: (k, ll) => tabRag.descrivi(k, ll), davanti: 'f-pannello', onClick: ll => tabRag.clic(ll), onSposta: (ll, fin) => tabRag.sposta(ll, fin) });
    if (!$('tp-raggio').hidden) { mappaRag.mostra(); tabRag.mostra(); }
    else if (!iniziale && new URLSearchParams(location.search).has('raggio')) { pannello.imposta(true); $('tab-raggio').click(); }      // link condiviso: apre il tab e ricalcola
    if (!$('tp-percorso').hidden) { mappaPerc.mostra(); tabPerc.mostra(); }      // tab aperta prima della fine del caricamento della mappa
    if (!$('tp-isocrone').hidden) tabIso.mostra();      // tab aperta prima della fine del caricamento della mappa
    const lz = $('live-zoom');
    lz.checked = liveZoom;
    lz.addEventListener('change', () => { liveZoom = lz.checked; try { localStorage.setItem(CHIAVE_LIVE_ZOOM, liveZoom ? '1' : '0'); } catch { /* storage bloccato: vale la sessione */ } });
    $('mostra-aree').addEventListener('change', e => attivaAree(e.target.checked));
    $('mostra-sensi').addEventListener('change', e => attivaSensi(e.target.checked));
    $('mostra-isoviste').addEventListener('change', e => attivaIsoviste(e.target.checked));
    $('mostra-verso').addEventListener('change', e => attivaVerso(e.target.checked));
    if (!sensiDati) { $('sensi-l').hidden = true; $('bsensi').hidden = true; $('verso-l').hidden = true; }
    creaCivici(map, { casella: $('mostra-civici'), prima: 'f-pannello' });  // i civici stanno sotto la fascia, che resta leggibile
    maniglie();
    applicaFiltri();
    if (iniziale) await applicaStato(iniziale).catch(e => console.warn('Vista condivisa applicata in parte:', e.message));
    window.__pronto = true;
  });
  window.__app = { get S() { return S; }, get map() { return map; }, raccogliStato };
}
avvio();

// Vista iniziale e area massima visibile, le stesse del simulatore del traffico.
// Vista iniziale = un riquadro (non un centro e uno zoom fissi): su schermo stretto lo zoom si adatta e la città ci sta tutta.
const VISTA_BASE = { bbox: [[13.265, 38.075], [13.44, 38.195]] };
// Area massima visibile: a ovest Terrasini, a est Casteldaccia, a sud Santa Cristina Gela, a nord un po' di mare. [ovest, sud] [est, nord]
const LIMITE = [[13.04, 37.85], [13.58, 38.30]];
const paddingHome = () => innerWidth <= 640 ? { top: 70, bottom: 150, left: 12, right: 12 } : { top: 40, bottom: 40, left: 40, right: 40 };

// ---- Condividi quello che vedi: stato della vista ⇄ link ----
const tabAttiva = () => document.querySelector('.dx-testa [role=tab][aria-selected=true]')?.id.replace('tab-', '') || 'scheda';
function raccogliStato() {
  const st = { ...vistaDa({ ...map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }) };
  const f = Object.fromEntries(Object.entries(filtri.stato).filter(([, v]) => v));
  if (Object.keys(f).length) st.f = f;
  if (correnteId) st.via = correnteId;
  if (modo3d) { st.d3 = 1; st.es = esagerazione; if (S) st.tr = [Math.round(S.da), Math.round(S.a)]; }
  if (satellite) st.sat = 1;
  const ril = rilievo.perLink(tabAttiva()); if (ril !== undefined) st.ril = ril;
  if (areeOn) st.ar = 1;
  if (sensi?.acceso) st.sm = 1;
  if (versoAcceso) st.vs = 1;
  if ($('mostra-civici').checked) st.ci = 1;
  st.pa = pannello.aperto ? 1 : 0;
  const t = tabAttiva(); st.t = t;
  // solo lo stato del tab aperto: gli altri non sono visibili a chi riceve
  const tabelle = { raggio: ['rag', tabRag], percorso: ['per', tabPerc], isocrone: ['iso', tabIso], accessibilita: ['acc', tabAcc], incidenti: ['inc', tabInc] };
  if (tabelle[t]) { const x = tabelle[t][1].stato(); if (x) st[tabelle[t][0]] = x; }
  return st;
}

// Riapplica la vista ricevuta. La camera si rimette per ultima: filtri, via e tab la spostano da sé.
async function applicaStato(st) {
  saltaAdatta = true; setTimeout(() => { saltaAdatta = false; }, 8000);   // il tab Raggio/Percorso non deve riadattare la mappa
  if (st.sat) attivaSatellite(true);
  if (st.ar) attivaAree(true);
  if (st.sm) attivaSensi(true);
  if (st.vs) attivaVerso(true);
  if (st.ci !== undefined && $('mostra-civici').checked !== !!st.ci) { $('mostra-civici').checked = !!st.ci; $('mostra-civici').dispatchEvent(new Event('change')); }
  if (st.f) {
    for (const k of ['circ', 'quart', 'upl', 'classe', 'tipo', 'strada', 'ciclo', 'barr', 'senso', 'verso', 'via']) if (st.f[k]) { try { filtri.imposta(k, st.f[k]); } catch { /* territorio che non esiste più */ } }
    ricerca.aggiorna();
  }
  if (st.via && perId.has(st.via)) {
    if (st.d3) { esagerazione = st.es ?? esagerazione; $('esag-r').value = esagerazione; $('esag-v').textContent = `×${esagerazione}`; }
    await seleziona(st.via);
    if (st.d3) { attiva3D(true); if (S && st.tr) { S.da = Math.min(st.tr[0], S.lung); S.a = Math.min(st.tr[1], S.lung); aggiorna(); } }
  }
  pannello.imposta(st.pa !== 0);
  const tab = st.t && TAB.includes(st.t) ? st.t : 'scheda';
  const tabelle = { raggio: null, percorso: tabPerc, isocrone: tabIso, accessibilita: tabAcc, incidenti: tabInc };
  if (st[{ percorso: 'per', isocrone: 'iso', accessibilita: 'acc', incidenti: 'inc' }[tab]] && tabelle[tab]) {
    const dati = st[{ percorso: 'per', isocrone: 'iso', accessibilita: 'acc', incidenti: 'inc' }[tab]];
    if (tab !== 'percorso') tabelle[tab].imposta(dati);
  }
  misura.tab(tab);
  if (st.ril !== undefined) attivaRilievoColorato(!!st.ril);   // vale per il tab del link
  if (tab === 'percorso' && st.per) { await tabPerc.mostra(); await tabPerc.imposta(st.per); }
  if (st.c) map.jumpTo({ center: st.c, zoom: st.z ?? map.getZoom(), bearing: st.b ?? 0, pitch: st.p ?? 0 });
}

// Copia negata (iframe senza permesso): finestra con il link da copiare a mano. prompt() è bloccato negli iframe di altri siti.
function mostraLink(url) {
  let d = document.getElementById('dlg-link');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'dlg-link'; d.className = 'dlg-link';
    d.innerHTML = '<form method="dialog"><p><strong>Link a questa vista</strong></p><input type="text" readonly aria-label="Link da copiare"><p class="misura-nota">Seleziona e copia (Ctrl+C), poi incollalo dove vuoi.</p><button class="acc-opz">Chiudi</button></form>';
    document.body.append(d);
  }
  const i = d.querySelector('input'); i.value = url;
  if (!d.open) d.showModal();
  i.select();
}
function avvisa(testo) {
  let t = document.getElementById('avviso-link');
  if (!t) { t = document.createElement('div'); t.id = 'avviso-link'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = testo; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2500);
}
async function condividiVista() {
  const url = linkCondivisione(raccogliStato(), location);
  if (navigator.share && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({ title: document.title, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); avvisa('Link copiato'); return; } catch { /* negata: provo il metodo vecchio */ }
  try {
    const a = document.createElement('textarea'); a.value = url; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove();
    if (ok) { avvisa('Link copiato'); return; }
  } catch { /* resta la copia a mano */ }
  mostraLink(url);
}

// Barra strumenti della mappa: una colonna di icone (vetro) che si espande con le etichette.
// Sezioni: navigazione e zoom · livelli (interruttori) · strumenti. Lo stato aperto/chiuso resta in localStorage.
function creaBarraMappa(mappa, home, info) {
  const ico = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    gps: '<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
    piu: '<path d="M12 5v14M5 12h14"/>', meno: '<path d="M5 12h14"/>',
    cond: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
    tabella: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 10v10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    livelli: '<path d="M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5"/>',
    sat: '<path d="M13 7L9 3 5 7l4 4M17 11l4 4-4 4-4-4M8 12l4 4 6-6-4-4zM16 8l3-3M9 21a6 6 0 0 0-6-6"/>',
    aree: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM8 12h8"/>',
    sensi: '<path d="M4 12h14M13 6l6 6-6 6"/>',
    analisi: '<path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-6"/>',
    rilievo: '<path d="M2 20l6-11 4 6 3-4 7 9zM8 9l2 3"/>',
    cubo: '<path d="M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7"/>',
    bussola: '<g class="ago"><path d="M12 2.5l6.5 18-6.5-4.5-6.5 4.5z" fill="currentColor"/></g>',
    schermo: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    freccia: '<path d="M15 6l-6 6 6 6"/>',
    tema: LUNA,
  };
  const el = document.createElement('div');
  el.className = 'maplibregl-ctrl barra-mappa';
  el.setAttribute('role', 'toolbar'); el.setAttribute('aria-orientation', 'vertical'); el.setAttribute('aria-label', 'Strumenti della mappa');
  // Riflesso di vetro: la posizione del cursore (sulla barra e dentro la voce) arriva al CSS come --bx/--by e --mx/--my.
  el.addEventListener('pointermove', (ev) => {
    const rb = el.getBoundingClientRect();
    el.style.setProperty('--bx', (ev.clientX - rb.left) + 'px');
    el.style.setProperty('--by', (ev.clientY - rb.top) + 'px');
    const bt = ev.target.closest && ev.target.closest('button');
    if (!bt || !el.contains(bt)) return;
    const r = bt.getBoundingClientRect();
    bt.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
    bt.style.setProperty('--my', (ev.clientY - r.top) + 'px');
    // L'icona si sposta appena verso il cursore: scarto dal suo centro, normalizzato tra -1 e 1.
    const ic = bt.querySelector('svg');
    if (ic) {
      const q = ic.getBoundingClientRect(), n = (v) => Math.max(-1, Math.min(1, v / 18));
      bt.style.setProperty('--dx', n(ev.clientX - (q.left + q.width / 2)).toFixed(2));
      bt.style.setProperty('--dy', n(ev.clientY - (q.top + q.height / 2)).toFixed(2));
    }
  });
  const b = {};
  // Una voce: icona + etichetta (visibile a barra estesa; a barra chiusa è il suggerimento al passaggio del mouse).
  const voce = (k, testo, f, { id, cl = '', interr = false, premuto } = {}) => {
    const bt = document.createElement('button');
    bt.type = 'button'; bt.className = 'bm-voce ' + cl; bt.dataset.tip = testo; bt.setAttribute('title', '');   // title vuoto: tooltip.js non ne aggiunge uno nativo (la barra ha il suo) bt.setAttribute('aria-label', testo);
    if (id) bt.id = id;
    if (premuto !== undefined) bt.setAttribute('aria-pressed', premuto);
    bt.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ico[k]}</svg><span class="bm-et">${testo}</span>` + (interr ? '<i class="sw" aria-hidden="true"></i>' : '');
    bt.addEventListener('click', f); b[k] = bt; return bt;
  };
  const sezione = (nome, voci, cl = '') => {
    const g = document.createElement('div');
    g.className = 'bm-sez ' + cl; g.setAttribute('role', 'group'); g.setAttribute('aria-label', nome);
    const t = document.createElement('p'); t.className = 'bm-sez-t'; t.setAttribute('aria-hidden', 'true'); t.textContent = nome;
    g.append(t, ...voci); return g;
  };

  // Testata: la favicon del sito (al centro a barra chiusa) e titolo. La freccia a cavallo del bordo sinistro apre/chiude la barra.
  el.id = 'barra-mappa';
  const testa = document.createElement('div'); testa.className = 'bm-testa';
  testa.innerHTML = '<span class="bm-logo" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 19l6-9 4 5 5-9 5 13z" fill="currentColor" stroke="none"/></svg></span>'
    + '<span class="bm-et bm-tit"><strong>Salite e discese</strong></span>';
  const esp = document.createElement('button');
  esp.type = 'button'; esp.className = 'bm-lato'; esp.setAttribute('title', ''); esp.setAttribute('aria-controls', 'barra-mappa');
  esp.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ico.freccia}</svg>`;
  const imposta = on => {
    el.classList.toggle('esteso', on); esp.setAttribute('aria-expanded', String(on));
    esp.setAttribute('aria-label', on ? 'Comprimi la barra degli strumenti' : 'Espandi la barra degli strumenti'); esp.dataset.tip = on ? 'Comprimi' : 'Espandi';
    try { localStorage.setItem('analisi-strade-barra', on ? '1' : '0'); } catch { /* storage non disponibile */ }
  };
  let aperta = false; try { aperta = localStorage.getItem('analisi-strade-barra') === '1'; } catch { /* nessuna preferenza */ }
  esp.addEventListener('click', () => imposta(!el.classList.contains('esteso')));
  imposta(aperta);

  const nav = sezione('Navigazione', [
    voce('bussola', 'Nord in alto', () => mappa.easeTo({ bearing: 0, pitch: modo3d ? mappa.getPitch() : 0 }), { cl: 'bm-bussola' }),
    voce('home', 'Vista iniziale', () => mappa.fitBounds(home.bbox, { padding: paddingHome(), bearing: 0, pitch: 0 })),
    voce('gps', 'La mia posizione', () => navigator.geolocation?.getCurrentPosition(
      p => mappa.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: Math.max(mappa.getZoom(), 15) }),
      () => { b.gps.dataset.tip = 'Posizione non disponibile'; b.gps.querySelector('.bm-et').textContent = 'Posizione non disponibile'; })),
    voce('piu', 'Ingrandisci', () => mappa.zoomIn(), { cl: 'bm-zoom' }),
    voce('meno', 'Riduci', () => mappa.zoomOut(), { cl: 'bm-zoom' }),
  ], 'bm-nav');
  // Livelli annidati: «Livelli» è la voce madre (freccia + numero dei livelli accesi), i quattro livelli sono figli con pallino.
  const figlio = (k, testo, f, id, premuto) => {
    const bt = voce(k, testo, f, { id, cl: 'bm-figlio', premuto });
    bt.prepend(Object.assign(document.createElement('i'), { className: 'pt' }));   // pallino (desktop); l'icona resta per il telefono
    return bt;
  };
  const figli = document.createElement('div');
  figli.className = 'bm-figli'; figli.id = 'bm-figli'; figli.hidden = true;
  figli.append(
    figlio('sat', 'Satellite', () => attivaSatellite(!satellite), 'bsat', 'false'),
    figlio('rilievo', 'Rilievo colorato', () => attivaRilievoColorato(!rilievo.acceso(tabAttiva())), 'brilievo', String(rilievo.acceso(tabAttiva()))),
    figlio('aree', 'Aree pedonali', () => attivaAree(!areeOn), 'baree', 'false'),
    figlio('sensi', 'Sensi di marcia', () => attivaSensi(!sensi?.acceso), 'bsensi', 'false'),
    figlio('cubo', 'Vista 3D', () => attiva3D(!modo3d), 'b3d', 'false'));
  const madre = voce('livelli', 'Livelli', () => {
    if (!matchMedia('(max-width:640px)').matches && !el.classList.contains('esteso')) { imposta(true); figli.hidden = false; }   // a barra chiusa: apre la barra e i livelli
    else figli.hidden = !figli.hidden;
    madre.setAttribute('aria-expanded', String(!figli.hidden));
  }, { id: 'bliv', cl: 'bm-madre' });
  madre.setAttribute('aria-expanded', 'false'); madre.setAttribute('aria-controls', 'bm-figli');
  madre.insertAdjacentHTML('beforeend', '<em class="bm-n" aria-hidden="true"></em><svg class="bm-fr" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>');
  const contaAttivi = () => {
    const n = figli.querySelectorAll('[aria-pressed=true]').length;
    madre.querySelector('.bm-n').textContent = n || ''; madre.classList.toggle('conattivi', n > 0);
  };
  new MutationObserver(contaAttivi).observe(figli, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] }); contaAttivi();
  const livelli = sezione('Livelli', [madre, figli], 'bm-liv');
  // «Analisi»: le schede del pannello destro annidate, con le stesse etichette e icone dei tab.
  const area = $('area'), linguetta = $('linguetta');
  const schede = [...document.querySelectorAll('.dx-testa [role=tab]')];
  const figliAn = document.createElement('div');
  figliAn.className = 'bm-figli'; figliAn.id = 'bm-figli-an'; figliAn.hidden = true;
  const vociTab = schede.map(t => {
    const bt = document.createElement('button'), nome = t.id === 'tab-vista' ? 'Isoviste' : t.textContent.trim();   // nella barra l'analisi si chiama come il suo livello
    bt.type = 'button'; bt.className = 'bm-voce bm-figlio bm-scheda'; bt.dataset.tip = nome; bt.setAttribute('title', '');
    bt.setAttribute('aria-label', nome); bt.setAttribute('aria-pressed', 'false');
    bt.append(t.querySelector('svg').cloneNode(true), Object.assign(document.createElement('span'), { className: 'bm-et', textContent: nome }));
    bt.addEventListener('click', () => {
      const aperto = area.classList.contains('dx-aperto');
      if (aperto && t.getAttribute('aria-selected') === 'true') { linguetta.click(); return; }   // stessa voce: chiude il pannello
      if (!aperto) linguetta.click();
      t.click();
    });
    return bt;
  });
  figliAn.append(...vociTab);
  const madreAn = voce('analisi', 'Analisi', () => {
    if (!matchMedia('(max-width:640px)').matches && !el.classList.contains('esteso')) { imposta(true); figliAn.hidden = false; }
    else figliAn.hidden = !figliAn.hidden;
    madreAn.setAttribute('aria-expanded', String(!figliAn.hidden));
    if (!figliAn.hidden) chiudiGruppo(madre, figli);   // un gruppo aperto per volta: la barra non esce dallo schermo
  }, { id: 'banalisi', cl: 'bm-madre' });
  const chiudiGruppo = (m, f) => { f.hidden = true; m.setAttribute('aria-expanded', 'false'); };
  madreAn.setAttribute('aria-expanded', 'false'); madreAn.setAttribute('aria-controls', 'bm-figli-an');
  madreAn.insertAdjacentHTML('beforeend', '<svg class="bm-fr" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>');
  madre.addEventListener('click', () => { if (!figli.hidden) chiudiGruppo(madreAn, figliAn); });
  const segnaScheda = () => {
    const aperto = area.classList.contains('dx-aperto');
    schede.forEach((t, i) => vociTab[i].setAttribute('aria-pressed', String(aperto && t.getAttribute('aria-selected') === 'true')));
  };
  const oss = new MutationObserver(segnaScheda);
  oss.observe(area, { attributes: true, attributeFilter: ['class'] });
  for (const t of schede) oss.observe(t, { attributes: true, attributeFilter: ['aria-selected'] });
  segnaScheda();
  const analisi = sezione('Analisi', [madreAn, figliAn], 'bm-liv');
  const strumenti = sezione('Strumenti', [
    voce('tabella', 'Tabella strade raggiunte', () => { const t = $('rag-tabella'), c = t.classList.toggle('chiusa'); b.tabella.setAttribute('aria-pressed', String(!c)); mappa.resize(); }, { id: 'b-tabella', premuto: 'true' }),
    voce('cond', 'Condividi la vista', condividiVista),
    voce('schermo', 'Schermo intero', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(), { cl: 'bm-schermo' }),
    voce('tema', 'Tema scuro', alterna, { id: 'b-tema', premuto: String(scuro()) }),
    voce('info', 'Guida e fonti', () => info.apri('guida')),
  ], 'bm-str');
  b.tabella.hidden = true;
  sulCambio(sc => {   // icona e testo seguono il tema
    b.tema.querySelector('svg').innerHTML = sc ? SOLE : LUNA;
    b.tema.querySelector('.bm-et').textContent = b.tema.dataset.tip = sc ? 'Tema chiaro' : 'Tema scuro';
    b.tema.setAttribute('aria-pressed', String(sc));
  });
  b.tema.querySelector('svg').innerHTML = scuro() ? SOLE : LUNA;
  b.tema.querySelector('.bm-et').textContent = b.tema.dataset.tip = scuro() ? 'Tema chiaro' : 'Tema scuro';
  if (matchMedia('(max-width:640px)').matches) { $('rag-tabella').classList.add('chiusa'); b.tabella.setAttribute('aria-pressed', 'false'); }   // telefono: il foglio parte chiuso
  testa.append(esp);
  el.append(testa, nav, livelli, analisi, strumenti);
  const mostraBussola = () => nav.classList.toggle('ruotata', Math.abs(mappa.getBearing()) > 1 || mappa.getPitch() > 1);
  mappa.on('rotate', mostraBussola); mappa.on('pitch', mostraBussola); mostraBussola();
  const ago = b.bussola.querySelector('.ago');
  const ruota = () => { ago.style.transformOrigin = '12px 12px'; ago.style.transform = `rotate(${-mappa.getBearing()}deg)`; };
  mappa.on('rotate', ruota); ruota();
  return { onAdd: () => el, onRemove: () => el.remove() };
}
