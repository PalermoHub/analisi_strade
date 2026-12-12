// Isoviste in mappa: alone dell'area vista lungo la via, linea per apertura, punto trascinabile con la sua isovista.
import { CONFIG, VOCI, NEUTRO, GIUDIZI, CATEGORIE, COLORE_ALONE } from './config.js?v=7';
import { bussola, spicchi, ICONE, DISEGNI } from './bussola.js?v=8';
import { poligonoVisto, proiezione } from './geometria.js?v=4';
import { linea, piuVicino, tela, agganciaLinee, altraVia } from './strati.js?v=5';
import { creaPercorso, percorsoPuntoA } from '../geo.js';
import { TIPI_IT, verso, rotta, breve } from './luoghi.js?v=4';
import { comeArrivare } from './arrivare.js?v=1';
import { conIcona } from '../icone.js?v=1';
import { disegnaIcona, COLORI_SERVIZIO } from '../mappa_isocrone.js?v=9';

const FOTO = 'https://palermodigitaltwin.opendatasicilia.it/dati/monumenti/';
const VUOTO = { type: 'FeatureCollection', features: [] };
const LAYER = ['isv-alone', 'isv-linea-bordo', 'isv-linea', 'isv-vista', 'isv-vista-bordo', 'isv-bussola', 'isv-guide', 'isv-testi', 'isv-icone', 'isv-luoghi', 'isv-segnalati', 'isv-punto', 'isv-presa'];
const SORGENTI = ['isv-linea', 'isv-vista', 'isv-bussola', 'isv-guide', 'isv-testi', 'isv-icone', 'isv-luoghi', 'isv-segnalati', 'isv-punto'];
// Un glifo per categoria di negozio o servizio (riquadro 24×24), uguale in mappa e in legenda.
const GLIFI = { 0: 'M4 8h16l-1.5 11h-13zM9 8V6a3 3 0 0 1 6 0v2', 1: 'M5 8h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 9h2a2.5 2.5 0 0 1 0 5h-2',
  2: 'M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01', 3: 'M12 5v14M5 12h14' };
const ROMBO = 'M12 3l9 9-9 9-9-9z', TRIANGOLO = 'M12 4l9 16H3z';
const POI = ['isv-luoghi', 'isv-segnalati'];
const FONTI = { turismo: 'Portale del Turismo del Comune di Palermo', petrucci: '«Mappa monumentale di Palermo» di M. Petrucci, non verificata' };
const MARGINE_VIA = 12;    // m: quanto un'altra via deve essere più vicina per prenderla
const SOSTA_VIA = 250;     // ms sopra un'altra via prima di calcolarla (attraversandole non si accodano calcoli)
const fmt = n => Math.round(n).toLocaleString('it-IT');

export function creaIsoviste(map, { legenda, sotto, onCambio, onStato, vieSotto, onCambiaVia }) {
  let acceso = false, via = null, ris = null, scelto = -1, richiesta = 0, worker = null, trascina = false, messaggio = '';
  const memoria = new Map();   // ultime vie calcolate
  // trascinamento tra vie: la via chiesta e non ancora arrivata, quella in sosta, l'ultimo punto del dito
  let chiesta = null, sosta = null, cursore = null, attesa = false, inCalcolo = null;

  for (const id of SORGENTI) map.addSource(id, { type: 'geojson', data: VUOTO });
  // le icone delle aperture, disegnate una volta su tela
  for (const [tipo, d] of Object.entries(ICONE)) {
    const c = document.createElement('canvas'); c.width = c.height = 56;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.strokeStyle = '#555'; x.lineWidth = 2.5; x.beginPath(); x.arc(28, 28, 25, 0, 7); x.fill(); x.stroke();
    x.translate(10, 10); x.scale(1.5, 1.5); x.strokeStyle = '#222'; x.lineWidth = 1.8; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(d));
    if (!map.hasImage(`isv-${tipo}`)) map.addImage(`isv-${tipo}`, x.getImageData(0, 0, 56, 56), { pixelRatio: 2 });
  }
  // negozi e servizi: tondo del colore della categoria con il glifo bianco
  for (const [cat, c] of Object.entries(CATEGORIE)) {
    const tl = document.createElement('canvas'); tl.width = tl.height = 48;
    const x = tl.getContext('2d');
    x.fillStyle = c.colore; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(24, 24, 21, 0, 7); x.fill(); x.stroke();
    x.translate(9, 9); x.scale(1.25, 1.25); x.lineWidth = 2.2; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(GLIFI[cat]));
    if (!map.hasImage(`isv-poi-${cat}`)) map.addImage(`isv-poi-${cat}`, x.getImageData(0, 0, 48, 48), { pixelRatio: 2 });
  }
  // monumenti e uffici: le stesse forme delle Isocrone
  for (const classe of ['monumenti', 'uffici']) {
    if (!map.hasImage(`isv-poi-${classe}`)) map.addImage(`isv-poi-${classe}`, disegnaIcona(classe, COLORI_SERVIZIO[classe]), { pixelRatio: 2 });
  }
  // stesso carattere delle etichette già in mappa: un font assente farebbe sparire il testo
  const font = map.getStyle().layers.find(l => l.type === 'symbol' && Array.isArray(l.layout?.['text-font']) && typeof l.layout['text-font'][0] === 'string')?.layout['text-font'];
  const nasc = { visibility: 'none' };
  map.addLayer({ id: 'isv-linea-bordo', type: 'line', source: 'isv-linea', layout: { ...nasc, 'line-cap': 'round' },
    paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 18, 12] } });
  map.addLayer({ id: 'isv-linea', type: 'line', source: 'isv-linea', layout: { ...nasc, 'line-cap': 'round' },
    paint: { 'line-color': ['step', ['get', 'voto'], NEUTRO, ...GIUDIZI.flatMap(c => [c.da, c.colore])],
      'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2.5, 18, 8] } });
  map.addLayer({ id: 'isv-vista', type: 'fill', source: 'isv-vista', layout: nasc, paint: { 'fill-color': '#fff', 'fill-opacity': 0.62 } });   // fondo chiaro: la bussola stacca da alone e strade
  map.addLayer({ id: 'isv-vista-bordo', type: 'line', source: 'isv-vista', layout: nasc, paint: { 'line-color': '#8a6a00', 'line-width': 1.4 } });
  map.addLayer({ id: 'isv-bussola', type: 'fill', source: 'isv-bussola', layout: nasc,
    paint: { 'fill-color': ['match', ['get', 'voce'], ...VOCI.flatMap(v => [v.id, v.colore]), NEUTRO], 'fill-opacity': 0.9 } });
  map.addLayer({ id: 'isv-guide', type: 'line', source: 'isv-guide', layout: nasc, paint: { 'line-color': '#333', 'line-width': 0.8, 'line-opacity': 0.55 } });
  const testo = { 'text-field': ['get', 't'], 'text-allow-overlap': true, 'text-ignore-placement': true, ...(font && { 'text-font': font }) };
  map.addLayer({ id: 'isv-testi', type: 'symbol', source: 'isv-testi', minzoom: 15, layout: { ...nasc, ...testo, 'text-size': ['get', 's'] },
    paint: { 'text-color': '#222', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } });
  map.addLayer({ id: 'isv-icone', type: 'symbol', source: 'isv-icone', minzoom: 15, layout: { ...nasc, 'icon-image': ['concat', 'isv-', ['get', 'tipo']],
    'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.85, 18, 1.15] } });
  // il nome compare solo da molto vicino, e solo se non si sovrappone ad altro
  for (const id of POI) {
    map.addLayer({ id, type: 'symbol', source: id, layout: { ...nasc, 'icon-image': ['concat', 'isv-poi-', ['get', 'icona']],
      'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.45, 18, 1],
      'text-field': ['step', ['zoom'], '', 17.5, ['get', 'nome']], 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-optional': true, ...(font && { 'text-font': font }) },
      paint: { 'text-color': '#1d2330', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } });
  }
  map.addLayer({ id: 'isv-punto', type: 'circle', source: 'isv-punto', layout: nasc,
    paint: { 'circle-radius': 7, 'circle-color': '#111', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });

  // presa più larga del punto nero, invisibile: il dito la trova
  map.addLayer({ id: 'isv-presa', type: 'circle', source: 'isv-punto', layout: nasc, paint: { 'circle-radius': 20, 'circle-opacity': 0 } });

  // ---- legenda: titolo, stato del calcolo, punto scelto, classi ----
  const el = (tag, testo, cl) => { const e = document.createElement(tag); if (cl) e.className = cl; if (testo) e.textContent = testo; return e; };
  const stato = el('p', '', 'isv-stato'), punto = el('p', '', 'isv-stato');
  const elenco = el('details');   // chiuso sugli schermi bassi, per non spingere la legenda fuori dallo schermo
  elenco.open = window.innerHeight >= 900;
  elenco.append(el('summary', 'Come si legge', 'isv-stato'));
  stato.setAttribute('role', 'status');
  // voto: una scala a cinque fasce, con le soglie scritte sotto
  const scalaVoto = el('div', '', 'isv-scala');
  for (const g of GIUDIZI) { const f = el('i'); f.style.background = g.colore; f.title = g.testo; scalaVoto.append(f); }
  const soglie = el('div', '', 'isv-soglie');
  soglie.append(...[...GIUDIZI.map(g => g.da), 100].map(n => el('span', String(n))));
  const estremi = el('div', '', 'isv-soglie');
  estremi.append(el('span', GIUDIZI[0].testo), el('span', GIUDIZI.at(-1).testo));
  // voci della bussola e direzioni: un'icona per riga
  const SVG = 'http://www.w3.org/2000/svg';
  const riga = (disegno, colore, t) => {
    const li = el('li'), s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.style.color = colore;
    p.setAttribute('d', disegno); s.append(p); li.append(s, t);
    return li;
  };
  const voci = el('ul', '', 'isv-voci');
  voci.append(...VOCI.filter(v => v.peso).map(v => riga(DISEGNI[v.id], v.colore, v.nome)),
    riga(ICONE.auto, 'currentColor', 'Si prosegue in auto'), riga(ICONE.pedone, 'currentColor', 'Si prosegue a piedi'));
  const simboli = el('ul', '', 'isv-voci');
  simboli.append(...Object.entries(CATEGORIE).map(([k, c]) => riga(GLIFI[k], c.colore, c.nome[0].toUpperCase() + c.nome.slice(1))),
    riga(ROMBO, COLORI_SERVIZIO.monumenti, 'Monumenti e luoghi'), riga(TRIANGOLO, COLORI_SERVIZIO.uffici, 'Uffici comunali'));
  elenco.append(el('p', 'Voto della via (0–100)', 'isv-tit'), scalaVoto, soglie, estremi,
    el('p', 'Colori della bussola', 'isv-tit'), voci, el('p', 'Più lungo il raggio, più lontano si vede.', 'isv-stato'),
    el('p', 'Che cosa è in vista', 'isv-tit'), simboli, el('p', 'Passa sopra un simbolo o toccalo per sapere che cos’è. Monumenti e uffici non entrano nel voto.', 'isv-stato'));
  legenda.replaceChildren(el('strong', 'Isoviste'), stato, punto, elenco);
  // lo stesso stato alimenta la legenda e il tab «Vista»
  const annuncia = () => {
    const r = attesa ? null : ris;   // in attesa i numeri vecchi non vanno sotto il nome della via nuova
    onStato?.({ acceso, nome: via?.nome, messaggio, lung: r?.lung, n: r?.punti.length || 0, i: r ? scelto : -1, punto: r?.punti[scelto],
      punti: r?.punti, profilo: via?.profilo, luoghi: r?.luoghi, segnalati: r?.segnalati });
  };
  const di = t => { messaggio = t; stato.textContent = t; stato.hidden = !t; annuncia(); };

  const visibile = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  const dati = (id, d) => map.getSource(id).setData(d);

  function pulisci() {
    for (const id of SORGENTI) dati(id, VUOTO);
    chiudiSchede();
    visibile('isv-alone', false);
    scelto = -1;
    punto.textContent = ''; punto.hidden = true; elenco.hidden = true;
  }

  // Unione di tutte le isoviste: opache sulla tela, poi un'unica trasparenza in mappa (le sovrapposizioni non si scuriscono).
  function disegnaAlone() {
    const anelli = ris.punti.map(p => poligonoVisto(p.lonlat, p.d));
    const t = tela(anelli), c = document.createElement('canvas');
    c.width = t.larghezza; c.height = t.altezza;
    const x = c.getContext('2d');
    x.fillStyle = COLORE_ALONE;
    for (const a of anelli) {
      x.beginPath();
      a.forEach((v, i) => { const [px, py] = t.px(v); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
      x.fill();
    }
    const img = { url: c.toDataURL(), coordinates: t.angoli };
    if (map.getSource('isv-alone')) map.getSource('isv-alone').updateImage(img);
    else {
      map.addSource('isv-alone', { type: 'image', ...img });
      map.addLayer({ id: 'isv-alone', type: 'raster', source: 'isv-alone', paint: { 'raster-opacity': 0.6, 'raster-fade-duration': 0 } }, sotto);
    }
  }

  // La stessa geometria del pannello, portata in lon/lat alla scala reale.
  function disegnaBussola(p) {
    const b = bussola(p, CONFIG), pr = proiezione(p.lonlat);
    const F = (tipo, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type: tipo, coordinates } });
    const C = features => ({ type: 'FeatureCollection', features });
    dati('isv-bussola', C(spicchi(b).map(s => F('Polygon', [s.anello.map(pr.lonlat)], { voce: s.voce ?? '' }))));
    dati('isv-guide', C([...b.anelli.map(a => a.punti), ...b.tacche].map(l => F('LineString', l.map(pr.lonlat)))));
    dati('isv-testi', C([...b.cardinali.map(c => F('Point', pr.lonlat(c.xy), { t: c.t, s: 14 })),
      ...b.anelli.map(a => F('Point', pr.lonlat([a.r * 0.707, a.r * 0.707]), { t: `${a.r} m`, s: 10 }))]));
    dati('isv-icone', C(b.icone.map(c => F('Point', pr.lonlat(c.xy), { tipo: c.tipo }))));
    chiudiSchede();
    dati('isv-luoghi', C(p.luoghi.map(k => F('Point', ris.luoghi[k].lonlat, { k, icona: String(ris.luoghi[k].cat), nome: breve(ris.luoghi[k].nome) }))));
    dati('isv-segnalati', C(p.segnalati.map(k => F('Point', ris.segnalati[k].lonlat, { k, icona: ris.segnalati[k].classe, nome: breve(ris.segnalati[k].nome) }))));
  }

  const mettiPunto = coordinates => dati('isv-punto', { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates } });

  function scegli(i) {
    scelto = i;
    const p = ris.punti[i];
    mettiPunto(p.lonlat);
    dati('isv-vista', { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [poligonoVisto(p.lonlat, p.d)] } });
    disegnaBussola(p);
    punto.textContent = `${p.voto == null ? 'Voto n.d.' : `Voto ${fmt(p.voto)}/100`} · apertura ${fmt(p.apertura)}% · a ${fmt(p.m)} di ${fmt(ris.lung)} m`;
    punto.hidden = false;
    annuncia();
  }

  function disegna() {
    const scartati = [ris.scartati && `${fmt(ris.scartati)} punti dentro edifici (portici, passaggi)`,
      ris.fuori && `${fmt(ris.fuori)} fuori dal comune`].filter(Boolean).join(' · ');
    if (!ris.punti.length) { pulisci(); di(`Nessun punto calcolabile su questa via. ${scartati}`); return; }
    di([scartati && `Senza valori: ${scartati}`, ris.mancanti?.length && `Dati non disponibili (voci n.d.): ${ris.mancanti.join(', ')}`].filter(Boolean).join('. '));
    disegnaAlone();
    dati('isv-linea', linea(ris.punti, ris.pezzi, CONFIG.passo));
    for (const id of LAYER) visibile(id, true);
    elenco.hidden = false;
    const P = creaPercorso(via.parti, via.pezzi);
    // di norma a metà via; arrivando col trascinamento, dove è stato portato il punto
    scegli(piuVicino(ris.punti, cursore || percorsoPuntoA(P, P.lung / 2)).i);
    if (!trascina) cursore = null;   // col dito ancora giù serve ancora
  }

  function lavoratore() {
    if (worker) return worker;
    worker = new Worker(new URL('./worker.js?v=9', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const fatta = inCalcolo;
      if (!fatta) return;
      const serve = () => acceso && via && (attesa || !ris);
      if (data.quota !== undefined) { if (serve() && fatta.id === via.id) di(`Calcolo le isoviste… ${fmt(data.quota * 100)}%`); return; }
      inCalcolo = null;
      let r = null;
      if (!data.errore) {
        const P = creaPercorso(fatta.parti, fatta.pezzi);
        r = { ...data, pezzi: P.pezzi, lung: P.lung };
        if (!data.mancanti?.length) memoria.set(fatta.id, r);   // con dati mancanti si riproverà
        if (memoria.size > 8) memoria.delete(memoria.keys().next().value);
      }
      if (!serve()) return;
      if (fatta.id !== via.id) { chiedi(); return; }   // nel frattempo si è passati a un'altra via
      attesa = false;
      if (!r) { pulisci(); ris = null; di(`Isoviste non disponibili: ${data.errore}`); return; }
      ris = r;
      disegna();
    };
    worker.onerror = () => { inCalcolo = null; di('Isoviste non disponibili: il calcolo non si avvia in questo browser.'); worker?.terminate(); worker = null; };
    return worker;
  }

  // Un calcolo alla volta: il worker non si interrompe, le vie attraversate nel frattempo non si accodano.
  function chiedi() {
    if (inCalcolo) return;
    inCalcolo = via;
    lavoratore().postMessage({ id: 1, parti: via.parti, pezzi: via.pezzi });
  }

  // `tieni`: cambio di via col punto in mano, il disegno vecchio resta finché non arriva il nuovo.
  function aggiorna(tieni = false) {
    const resta = tieni && acceso && !!via && !!ris?.punti.length;
    if (!resta) { pulisci(); ris = null; }
    attesa = false;
    if (!acceso) return;
    if (!via) { di('Scegli una via per vedere le isoviste.'); return; }
    const pronta = memoria.get(via.id);
    if (pronta) { ris = pronta; disegna(); return; }
    attesa = resta;
    if (resta) { chiudiSchede(); punto.hidden = true; mettiPunto(agganciaLinee(via.parti, cursore).lonlat); }
    di('Calcolo le isoviste…');
    chiedi();
  }

  // Punto del dito: sulla via calcolata sceglie l'isovista, in attesa di una via nuova muove solo il punto nero.
  function segui() {
    const nuova = chiesta || (attesa ? via : null);
    if (nuova) mettiPunto(agganciaLinee(nuova.parti, cursore).lonlat);
    else sposta({ lng: cursore[0], lat: cursore[1] });
  }

  const annullaSosta = () => { clearTimeout(sosta?.t); sosta = null; };
  function cambiaVia() {
    if (!sosta) return;
    chiesta = sosta.via; annullaSosta(); segui();
    onCambiaVia(chiesta.id);
  }
  function cercaVia(schermo) {
    const base = chiesta || via;
    if (!base || !vieSotto) return;
    const nuova = altraVia(vieSotto(schermo), cursore, base, MARGINE_VIA);
    if (!nuova) { annullaSosta(); return; }
    if (sosta?.via.id === nuova.id) return;
    annullaSosta();
    sosta = { via: nuova, t: setTimeout(cambiaVia, SOSTA_VIA) };
  }

  // Punto della via più vicino a `lngLat`; con `entro` (m) solo se il tocco è abbastanza vicino.
  function sposta(lngLat, entro = Infinity) {
    if (!acceso || attesa || !ris?.punti.length) return false;
    const { i, d } = piuVicino(ris.punti, [lngLat.lng, lngLat.lat]);
    if (d > entro) return false;
    if (i !== scelto) scegli(i);
    return true;
  }

  const sopraSimbolo = punto => acceso && map.queryRenderedFeatures(punto, { layers: POI }).length > 0;
  const inizia = e => { if (!acceso || sopraSimbolo(e.point)) return; e.preventDefault(); trascina = true; map.dragPan.disable(); map.getCanvas().style.cursor = 'grabbing'; };
  const muovi = e => {
    if (!trascina) return;
    cursore = [e.lngLat.lng, e.lngLat.lat];
    cercaVia(e.point);
    segui();
  };
  const fine = () => {
    if (!trascina) return;
    cambiaVia();   // rilascio sopra un'altra via: non si aspetta la sosta
    trascina = false; map.dragPan.enable(); map.getCanvas().style.cursor = '';
  };
  // col mouse si trascina da tutta la bussola; col dito solo dal punto, con un dito: il resto sposta e ingrandisce la mappa
  map.on('mousedown', 'isv-punto', inizia); map.on('mousedown', 'isv-bussola', inizia);
  map.on('touchstart', 'isv-presa', e => { if (e.points.length === 1) inizia(e); });
  // ---- che cos'è: tooltip al passaggio del mouse, scheda al clic o al tocco (solo nodi di testo, mai HTML) ----
  const nodo = (tag, testo, attributi = {}) => Object.assign(document.createElement(tag), testo ? { textContent: testo } : {}, attributi);
  const collega = (testo, href) => (/^(https:|tel:|mailto:)/.test(href) ? nodo('a', testo, { href, target: '_blank', rel: 'noopener' }) : null);
  const scheda = (idStrato, k, estesa) => {
    const l = (idStrato === 'isv-luoghi' ? ris.luoghi : ris.segnalati)[k];
    const tipo = idStrato === 'isv-luoghi' ? (TIPI_IT[l.tipo] || CATEGORIE[l.cat].nome) : l.tipo;
    const pr = proiezione(ris.punti[scelto].lonlat), { m, az } = rotta([0, 0], pr.xy(l.lonlat));
    const box = nodo('div');
    box.append(nodo('strong', l.nome || tipo[0].toUpperCase() + tipo.slice(1)));
    if (l.nome) box.append(nodo('div', tipo));
    box.append(nodo('div', `A ${fmt(m)} m verso ${verso(az)}`));
    const modo = idStrato === 'isv-segnalati' && ris.punti[scelto].comeSegnalati?.[ris.punti[scelto].segnalati.indexOf(k)];
    if (modo === 'sopra') box.append(nodo('div', 'Si vede sopra i tetti'));
    if (modo === 'ingresso') box.append(nodo('div', 'Da qui si vede l’ingresso'));
    if (l.indirizzo) box.append(nodo('div', l.indirizzo));
    else if (l.civico) box.append(nodo('div', `Vicino a ${l.civico}`));
    if (l.uffici) box.append(nodo('div', l.uffici.length === 1 ? '1 ufficio' : `${l.uffici.length} uffici`));
    if (!estesa) return box;
    const percorso = collega('Come arrivare a piedi', comeArrivare(l));
    percorso.className = 'isv-arriva';
    box.append(conIcona(percorso, 'piedi'));
    if (l.foto) box.append(nodo('img', '', { src: new URL(l.foto, FOTO).href, alt: '', loading: 'lazy' }));
    if (l.descrizione) box.append(nodo('p', l.descrizione));
    const pagina = l.url && collega('Scheda del Portale del Turismo', l.url);
    if (pagina) box.append(pagina);
    if (l.fonte) box.append(nodo('p', `Fonte: ${FONTI[l.fonte]}`));
    if (l.uffici) {
      const lista = nodo('ul');
      for (const [nome, tel, email, url] of l.uffici) {
        const li = nodo('li'), recapiti = [tel && collega(tel, `tel:${tel.replace(/\s/g, '')}`), email && collega(email, `mailto:${email}`)].filter(Boolean);
        li.append(collega(nome, url) || nodo('span', nome));
        for (const r of recapiti) li.append(nodo('br'), r);
        lista.append(li);
      }
      box.append(lista);
    }
    return box;
  };
  const sospeso = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, maxWidth: '260px', className: 'iso-tip' });
  const fissa = new maplibregl.Popup({ closeOnClick: false, offset: 12, maxWidth: '300px', className: 'iso-tip isv-scheda', focusAfterOpen: false });
  const chiudiSchede = () => { sospeso.remove(); fissa.remove(); };
  const apri = (popup, e, idStrato, estesa) => {
    const f = e.features[0];
    popup.setLngLat(f.geometry.coordinates.slice()).setDOMContent(scheda(idStrato, f.properties.k, estesa)).addTo(map);
  };
  // si chiude da sé solo col clic altrove: con closeOnClick il clic su un secondo simbolo la richiuderebbe subito
  map.on('click', e => { if (!sopraSimbolo(e.point)) fissa.remove(); });
  const colMouse = matchMedia('(hover:hover) and (pointer:fine)').matches;
  for (const id of POI) {
    map.on('click', id, e => { sospeso.remove(); apri(fissa, e, id, true); });
    if (!colMouse) continue;
    map.on('mouseenter', id, e => { if (trascina) return; map.getCanvas().style.cursor = 'pointer'; if (!fissa.isOpen()) apri(sospeso, e, id, false); });
    map.on('mouseleave', id, () => { if (trascina) return; map.getCanvas().style.cursor = ''; sospeso.remove(); });
  }
  map.on('mousemove', muovi); map.on('touchmove', muovi);
  map.on('mouseup', fine); map.on('touchend', fine);
  for (const ev of ['mouseup', 'touchend', 'touchcancel', 'blur']) window.addEventListener(ev, fine);
  map.on('mouseenter', 'isv-bussola', () => { if (!trascina) map.getCanvas().style.cursor = 'grab'; });
  map.on('mouseleave', 'isv-bussola', () => { if (!trascina) map.getCanvas().style.cursor = ''; });
  map.on('mouseenter', 'isv-punto', () => { if (!trascina) map.getCanvas().style.cursor = 'grab'; });
  map.on('mouseleave', 'isv-punto', () => { if (!trascina) map.getCanvas().style.cursor = ''; });

  return {
    sopraSimbolo,
    // via = { id, parti, pezzi, profilo? } oppure null. La stessa via non si ricalcola e il punto scelto resta.
    via(v) {
      const daTrascinamento = !!v && chiesta?.id === v.id;
      chiesta = null;
      if (v && via && v.id === via.id) return;
      if (!daTrascinamento) { cursore = null; annullaSosta(); }
      via = v; aggiorna(daTrascinamento);
    },
    imposta(on) {
      if (on === acceso) return;
      acceso = on;
      chiesta = cursore = null; annullaSosta();
      if (!on) { for (const id of LAYER) visibile(id, false); }
      aggiorna();
      annuncia();
      legenda.hidden = !on;
      onCambio?.(on);
    },
    sposta,
    vai(i) {
      if (attesa || !ris?.punti[i] || i === scelto) return;
      scegli(i);
      const c = ris.punti[i].lonlat;
      if (!map.getBounds().contains(c)) map.easeTo({ center: c, duration: 300 });   // il punto scelto dal pannello resta a vista
    },
    get acceso() { return acceso; },
    get trascina() { return trascina; },
  };
}
