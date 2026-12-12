// Che cos'è ciò che si vede: tipi in italiano, direzione, civico più vicino, monumenti e uffici in vista. Funzioni pure.
import { inAnelli, sopraITetti } from './geometria.js?v=4';
import { SOGLIE } from './config.js?v=6';

const RAD = Math.PI / 180;

// Valori OSM di luoghi_osm.json; quel che non è in elenco prende il nome della categoria.
export const TIPI_IT = {
  agrarian: 'agraria', alcohol: 'enoteca', antiques: 'antiquario', appliance: 'elettrodomestici', art: 'arte', baby_goods: 'articoli per l’infanzia',
  bag: 'borse', bakery: 'panificio', bank: 'banca', bar: 'bar', bathroom_furnishing: 'arredo bagno', beauty: 'estetista', bed: 'materassi', beverages: 'bevande',
  bicycle: 'biciclette', blood_donation: 'donazione del sangue', bookmaker: 'scommesse', books: 'libreria', butcher: 'macelleria', cafe: 'caffetteria',
  car: 'concessionaria', car_parts: 'ricambi auto', car_repair: 'officina', centre: 'centro sanitario', ceramics: 'ceramiche', charity: 'bottega solidale',
  cheese: 'formaggi', chemist: 'igiene e casa', cleaning_supplies: 'detersivi', clinic: 'clinica', clothes: 'abbigliamento', coffee: 'torrefazione',
  collector: 'collezionismo', computer: 'informatica', confectionery: 'dolciumi', convenience: 'alimentari', copyshop: 'copisteria', cosmetics: 'cosmetici',
  craft: 'artigianato', curtain: 'tendaggi', dairy: 'latteria', deli: 'gastronomia', dentist: 'dentista', department_store: 'grande magazzino',
  doctors: 'studio medico', doityourself: 'fai da te', doors: 'porte', dry_cleaning: 'lavanderia a secco', 'e-cigarette': 'sigarette elettroniche',
  electrical: 'materiale elettrico', electronics: 'elettronica', fabric: 'tessuti', farm: 'prodotti agricoli', fashion_accessories: 'accessori moda',
  fast_food: 'fast food', fireplace: 'camini', fishing: 'articoli da pesca', florist: 'fioraio', food_court: 'area ristoro', frame: 'cornici',
  frozen_food: 'surgelati', funeral_directors: 'onoranze funebri', furniture: 'mobili', games: 'giochi', garden_centre: 'vivaio', gas: 'gas',
  general: 'emporio', gift: 'articoli da regalo', glaziery: 'vetreria', greengrocer: 'fruttivendolo', grocery: 'alimentari', haberdashery: 'merceria',
  hairdresser: 'parrucchiere', hairdresser_supply: 'forniture per parrucchieri', hardware: 'ferramenta', hearing_aids: 'apparecchi acustici',
  herbalist: 'erboristeria', hospital: 'ospedale', household_linen: 'biancheria', houseware: 'casalinghi', ice_cream: 'gelateria',
  interior_decoration: 'arredamento', jewelry: 'gioielleria', kiosk: 'edicola o chiosco', kitchen: 'cucine', laboratory: 'laboratorio di analisi',
  laundry: 'lavanderia', leather: 'pelletteria', lighting: 'illuminazione', locksmith: 'fabbro', mall: 'centro commerciale', marketplace: 'mercato',
  massage: 'massaggi', mobile_phone: 'telefonia', money_lender: 'prestiti', motorcycle: 'moto', motorcycle_repair: 'officina moto',
  musical_instrument: 'strumenti musicali', newsagent: 'edicola', optician: 'ottico', optometrist: 'optometrista', paint: 'colori e vernici', pasta: 'pasta fresca',
  pastry: 'pasticceria', pawnbroker: 'banco dei pegni', perfumery: 'profumeria', pet: 'animali', pet_grooming: 'toelettatura', pharmacy: 'farmacia',
  photo: 'fotografo', physiotherapist: 'fisioterapista', podiatrist: 'podologo', post_office: 'ufficio postale', pub: 'pub', restaurant: 'ristorante',
  seafood: 'pescheria', second_hand: 'usato', sewing: 'sartoria', shoe_repair: 'calzolaio', shoes: 'calzature', sports: 'articoli sportivi',
  stationery: 'cartoleria', supermarket: 'supermercato', tailor: 'sarto', tattoo: 'tatuatore', tea: 'tè', telecommunication: 'telecomunicazioni',
  ticket: 'biglietteria', tobacco: 'tabacchi', toys: 'giocattoli', travel_agency: 'agenzia di viaggi', tyres: 'gommista', variety_store: 'bazar',
  video_games: 'videogiochi', watches: 'orologi', wholesale: 'ingrosso', wine: 'vini',
};

// Certi nomi di monumenti sono lunghi tre righe: in mappa e negli elenchi si accorciano, nella scheda restano interi.
export const breve = (nome, max = 36) => (!nome || nome.length <= max ? nome || '' : `${nome.slice(0, max).replace(/\s+\S*$/, '')}…`);

const PUNTI = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'];
export const verso = az => PUNTI[Math.round(az / 45) % 8];

// Metri e azimut da `p` a `q` (metri locali, x = est).
export function rotta(p, q) {
  const dx = q[0] - p[0], dy = q[1] - p[1];
  return { m: Math.hypot(dx, dy), az: (Math.atan2(dx, dy) / RAD + 360) % 360 };
}

// `accessi` = {accessi: [{di: [lon, lat] del luogo, porta: [lon, lat]}]}: un luogo può avere più ingressi.
export function segnalatiDa(dati, accessi) {
  return [
    ...dati.monumenti.map(([lon, lat, nome, categoria, descrizione, foto, url, fonte]) => ({ classe: 'monumenti', lonlat: [lon, lat], nome, tipo: categoria, descrizione, foto, url, fonte })),
    ...dati.uffici.map(([lon, lat, nome, indirizzo, uffici]) => ({ classe: 'uffici', lonlat: [lon, lat], nome, tipo: 'Sede di uffici comunali', indirizzo, uffici })),
  ].map(s => {
    const porte = (accessi?.accessi || []).filter(a => Math.abs(a.di[0] - s.lonlat[0]) < 1e-5 && Math.abs(a.di[1] - s.lonlat[1]) < 1e-5).map(a => a.porta);
    return porte.length ? { ...s, porte } : s;
  });
}

const distSegmento = ([x, y], [ax, ay], [bx, by]) => {
  const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
  return Math.hypot(x - ax - t * ex, y - ay - t * ey);
};
const sulBordo = (q, anelli) => anelli.some(a => a.some((v, i) => i && distSegmento(q, a[i - 1], v) <= 0.5));

// La sagoma del luogo: gli edifici che ne contengono il punto (`dentro`), o il più vicino entro 5 m (il punto cade a volte fuori).
function sagoma(xy, indice) {
  const dentro = [...indice.vicini(xy, 0)].filter(e => inAnelli(xy, e.anelli));
  if (dentro.length) return { dentro: true, edifici: dentro };
  let migliore = null, min = SOGLIE.facciata;
  for (const e of indice.vicini(xy, SOGLIE.facciata)) {
    for (const a of e.anelli) a.forEach((v, i) => { if (!i) return; const m = distSegmento(xy, a[i - 1], v); if (m <= min) { min = m; migliore = e; } });
  }
  return { dentro: false, edifici: migliore ? [migliore] : [] };
}

/* Il punto di un monumento o di una sede sta spesso in mezzo all'edificio. È in vista se, nell'ordine: si vede il suo
   edificio o il punto stesso ('facciata': un raggio si ferma su quel muro, il punto cade nell'isovista o a non più di 5 m
   da un muro colpito); si vede un suo ingresso ('ingresso'); la sommità spunta sopra gli ostacoli ('sopra').
   `s.xy` e `s.porte` in metri. Restituisce [{i, modo}], dal più vicino. */
export function segnalatiInVista(p, iso, indiceSegnalati, indiceEdifici, cfg, zp = null) {
  const { raggio } = cfg, n = iso.d.length;
  const colpi = [];
  iso.d.forEach((d, k) => { if (d < raggio) colpi.push([p[0] + d * Math.sin(k * 2 * Math.PI / n), p[1] + d * Math.cos(k * 2 * Math.PI / n)]); });
  const scoperto = (q, entro) => { const { m, az } = rotta(p, q); return m <= iso.d[Math.round(az * n / 360) % n] || colpi.some(c => Math.hypot(c[0] - q[0], c[1] - q[1]) <= entro); };
  const out = [];
  for (const s of indiceSegnalati.vicini(p, raggio)) {
    const { m } = rotta(p, s.xy);
    if (m > raggio) continue;
    let sua = null;
    const suo = () => (sua ||= sagoma(s.xy, indiceEdifici));
    // di un edificio solo vicino contano i muri accanto al punto, non il retro, e non presta l'altezza
    const muro = c => (suo().dentro || Math.hypot(c[0] - s.xy[0], c[1] - s.xy[1]) <= SOGLIE.accanto) && suo().edifici.some(e => sulBordo(c, e.anelli));
    const modo = scoperto(s.xy, SOGLIE.facciata) || colpi.some(muro) ? 'facciata'
      : s.porte?.some(q => rotta(p, q).m <= raggio && scoperto(q, SOGLIE.porta)) ? 'ingresso'
        : suo().dentro && sopraITetti(p, suo().edifici, indiceEdifici, cfg, { occhio: SOGLIE.occhio, margine: SOGLIE.sporge }, zp) ? 'sopra' : null;
    if (modo) out.push({ i: s.i, m, modo });
  }
  return out.sort((a, b) => a.m - b.m).map(({ i, modo }) => ({ i, modo }));
}

// «Via Maqueda 201»: il civico entro `entro` metri. `indice` di {xy, testo}.
export function civicoVicino(q, indice, entro = 30) {
  let migliore = null, min = entro;
  for (const c of indice.vicini(q, entro)) {
    const d = Math.hypot(c.xy[0] - q[0], c.xy[1] - q[1]);
    if (d <= min) { min = d; migliore = c.testo; }
  }
  return migliore;
}
