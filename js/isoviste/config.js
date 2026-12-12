// Isoviste: parametri del calcolo, pesi e soglie delle voci (modello nostro, non punteggio Walkably).
export const CONFIG = {
  raggio: 100,      // m
  raggi: 180,       // uno ogni 2 gradi
  passo: 5,         // m lungo la via
  zoom: 16,         // tile degli edifici
  margine: 120,     // m di edifici letti oltre la via (raggio + scorta)
  edificato: 'https://gbvitrano.github.io/palermo_popolazione/data/edificato.pmtiles',
  stratoEdifici: 'edificato',
  walkably: 'https://palermodigitaltwin.opendatasicilia.it/dati/camminabilita/camminabilita.pmtiles',
  stratoStrade: 'strade',
  zoomStrade: 16,   // zoom massimo dell'archivio
  luoghi: 'https://palermodigitaltwin.opendatasicilia.it/dati/camminabilita/luoghi_osm.json',
  osm: '../../data/isoviste_osm.json',   // alberi, verde e costa (scripts/isoviste_osm.py)
  segnalati: '../../data/isoviste_segnalati.json',   // monumenti e uffici, solo da mostrare (scripts/isoviste_segnalati.py)
  accessi: '../../data/isoviste_accessi.json',       // ingressi di monumenti e uffici, curati a mano
  civici: '../../data/civici.json',
  terreno: '../../tiles/terrain/{z}/{x}/{y}.png',   // quota del suolo (DTM), per «sopra i tetti»
  zoomTerreno: 15,
};

// Nell'ordine in cui si mostrano e in cui si impilano i segmenti della bussola (dal centro).
export const VOCI = [
  { id: 'verde', nome: 'Verde', peso: 20, colore: '#4d9a4a' },
  { id: 'quiete', nome: 'Quiete', peso: 25, colore: '#6f8ff0' },
  { id: 'scala', nome: 'Scala umana', peso: 15, colore: '#f2b632' },
  { id: 'chiusura', nome: 'Chiusura tra edifici', peso: 10, colore: '#b0479f' },
  { id: 'acqua', nome: 'Vista acqua', peso: 5, colore: '#2bb0c9' },
  { id: 'psico', nome: 'Esperienza psico-sociale', peso: 0, colore: '#e777a8' },   // nessun metodo: sempre n.d.
  { id: 'negozi', nome: 'Negozi e servizi', peso: 25, colore: '#f08a3c' },
];
export const NEUTRO = '#aab0bc';   // raggio senza contributi

export const SOGLIE = {
  alberi: 10,          // alberi ogni 100 m di via per il punteggio pieno
  alberiLato: 20,      // m dalla via entro cui un albero conta
  alberiLungo: 50,     // m prima e dopo il punto
  verdeRaggi: 0.25,    // quota di raggi nel verde per il punteggio pieno
  trattoStrada: 15,    // m: tratto Walkably più vicino al punto
  luoghi: 60,          // m: oltre, un luogo non è «visibile»
  facciata: 5,         // m dal punto d'impatto di un raggio
  accanto: 20,         // m: muri dell'edificio vicino che valgono per un luogo con il punto fuori sagoma
  porta: 2.5,          // m: un ingresso si vede solo da vicino al muro colpito (non da dietro)
  occhio: 1.6, sporge: 1,   // m: altezza di chi guarda, e quanto un edificio deve spuntare sopra gli ostacoli
  luoghiPieni: 8, categoriePiene: 4,
  costa: 300,          // m
  acquaRaggi: 0.25,
};

// Categorie di luoghi_osm.json usate da «Negozi e servizi» (5 = parchi, contati nel verde).
export const CATEGORIE = { 0: { nome: 'alimentari', colore: '#2f9e6b' }, 1: { nome: 'cibo e bevande', colore: '#d9534f' },
  2: { nome: 'negozi', colore: '#8a5cd0' }, 3: { nome: 'salute', colore: '#2979c9' } };

// Tipi di strada (hw) per le icone e per la frase «pedonale o carrabile».
export const HW_PEDONE = ['footway', 'pedestrian', 'path', 'steps', 'corridor', 'track'];
export const HW_AUTO = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'road',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'];

export const GIUDIZI = [
  { da: 0, testo: 'molto bassa', colore: '#b5452f' },
  { da: 20, testo: 'scarsa', colore: '#d9822b' },
  { da: 40, testo: 'discreta', colore: '#c99a14' },
  { da: 60, testo: 'buona', colore: '#7f9f3c' },
  { da: 80, testo: 'ottima', colore: '#3d8a5c' },
];
export const COLORE_ALONE = '#ffd23f';
