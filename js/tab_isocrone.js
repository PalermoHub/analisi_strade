// Tab «Isocrone» del pannello destro: quanto la pendenza allontana fermate, scuole e pronto soccorso dalle case, a piedi, in carrozzina, in bici e in e-bike.
import { righe, sintesi, perMezzo } from './isocrone.js?v=4';
import { contenutoRiga, barraPiena } from './riga_classifica.js?v=1';
import { ICONE } from './icone.js?v=1';
import { COLORI_CLASSE, COLORE_PERSO, COLORI_SERVIZIO, FORME, clipPath } from './mappa_isocrone.js?v=9';

const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const CATEGORIE = [['fermata', 'Fermate'], ['scuola', 'Scuole'], ['ps', 'Pronto soccorso'], ['uffici', 'Uffici comunali'], ['monumenti', 'Monumenti']];
const MEZZI = [['piedi', 'A piedi'], ['carrozzina', 'In carrozzina'], ['bici', 'In bici'], ['ebike', 'In e-bike']];
const QUANDO = { piedi: 'a piedi', carrozzina: 'in carrozzina', bici: 'in bici', ebike: 'in e-bike' };
const NOTE_MEZZO = {
  piedi: 'A piedi: formula di Tobler (5 km/h sul piano, più lenti in salita e in discesa ripida). Nessun tratto è chiuso.',
  carrozzina: 'In carrozzina o con il passeggino: 4 km/h sul piano, più lenti in salita. Sono chiusi (in grigio) le scale e i tratti con pendenza locale oltre l’8%, il riferimento delle rampe. Non conosce fondo, larghezza, marciapiedi e scivoli.',
  bici: 'In bici: 80 W di potenza sostenuta, circa 14 km/h sul piano con traffico e incroci, tetto 25 km/h in discesa. Dove la salita è troppo dura si scende e si spinge. Le scale sono chiuse (in grigio); i sensi unici sono rispettati (il verso vietato è chiuso), salvo dove OpenStreetMap ammette il contromano in bici; corsie ciclabili e divieti non sono considerati.',
  ebike: 'In e-bike: 80 W del ciclista più 250 W del motore, circa 19 km/h sul piano con traffico e incroci, assistenza fino a 25 km/h. Dove la salita è troppo dura si scende e si spinge. Le scale sono chiuse (in grigio); i sensi unici sono rispettati (il verso vietato è chiuso), salvo dove OpenStreetMap ammette il contromano in bici; corsie ciclabili e divieti non sono considerati.',
};
const GRUPPI = [['tot', 'Tutti'], ['o65', '65 anni e più'], ['u15', 'Meno di 15 anni']];
const SOGLIE = [[5, '5 minuti'], [10, '10 minuti'], [15, '15 minuti']];
const VISTE = [['p', 'A piano'], ['c', 'Con la pendenza'], ['x', 'Solo ciò che si perde']];
const CRITERI = [['quota', 'Quota persa'], ['persone', 'Persone perse'], ['senza', 'Senza servizio']];
const LIVELLI = [['circ', 'Circoscrizione'], ['quart', 'Quartiere'], ['upl', 'UPL']];
const NOMI_CAT = { fermata: 'una fermata del trasporto pubblico', scuola: 'una scuola o un asilo', ps: 'un pronto soccorso', uffici: 'una sede di uffici comunali', monumenti: 'un monumento' };
const NOMI_GR = { tot: 'dei residenti', o65: 'dei residenti con 65 anni o più', u15: 'dei residenti con meno di 15 anni' };

const NOTE_CRITERIO = { quota: 'Quota di residenti che la pendenza porta fuori dalla soglia (a piano dentro, con la pendenza fuori).', persone: 'Numero di residenti che la pendenza porta fuori dalla soglia: pesa i quartieri grandi.', senza: 'Quota di residenti senza il servizio entro la soglia anche con la pendenza: i «deserti», dovuti alla distanza e non solo alla salita.' };
const NOMI_SERVIZIO = { fermata: 'Fermata', scuola: 'Scuola o asilo', ps: 'Pronto soccorso', uffici: 'Sede di uffici comunali', monumenti: 'Monumento' };

const ICO_VOCI = {
  mezzo: { piedi: 'piedi', carrozzina: 'carrozzina', bici: 'bici', ebike: 'ebike' },
  cat: { fermata: 'fermata', scuola: 'scuola', ps: 'ps', uffici: 'uffici', monumenti: 'monumenti' },
  gruppo: { tot: 'gente', o65: 'anziano', u15: 'bambino' },
  soglia: { 5: 'orologio', 10: 'orologio', 15: 'orologio' },
  vista: { p: 'piano', c: 'pendenza', x: 'perso' },
  livello: { circ: 'circ', quart: 'quart', upl: 'upl' },
  criterio: { quota: 'quota', persone: 'gente', senza: 'senza' },
};

function simbolo(cat) {
  const i = el('i', `iso-forma iso-${FORME[cat]}`); i.style.background = COLORI_SERVIZIO[cat];
  const c = clipPath(FORME[cat]); if (c) i.style.clipPath = c;
  i.setAttribute('aria-hidden', 'true'); return i;
}

// Legenda in due blocchi: i colori della rete (minuti a piedi) e le forme dei servizi. Il servizio scelto è in evidenza.
function legenda(s, conteggi, cambia) {
  const blocco = (titolo, ...figli) => { const d = el('div', 'iso-blocco'); d.append(el('h4', 'iso-titolo', titolo), ...figli); return d; };
  const rete = el('ul', 'iso-righe');
  if (s.vista === 'x') {
    const l = el('li', 'iso-voce'), t = el('i', 'iso-tratto'); t.style.background = COLORE_PERSO;
    l.append(t, el('span', '', `Persi: dentro ${s.soglia} minuti a piano, fuori con la pendenza${s.mezzo === 'carrozzina' ? ' o per il limite' : ''}`)); rete.append(l);
    const g = el('li', 'iso-voce'), tg = el('i', 'iso-tratto'); tg.style.background = '#cfd3da'; g.append(tg, el('span', '', 'Gli altri tratti')); rete.append(g);
  } else {
    // clic su una classe = mostra solo quei tratti; secondo clic = li mostra tutti
    ['entro 5 minuti', 'entro 10 minuti', 'entro 15 minuti', 'oltre 15 minuti', ...(s.mezzo !== 'piedi' ? ['non percorribile'] : [])].forEach((t, i) => {
      const l = el('li'), v = el('button', 'iso-voce'), b = el('i', 'iso-tratto'); b.style.background = COLORI_CLASSE[i];
      v.type = 'button'; v.setAttribute('aria-pressed', String(s.classe === i)); v.append(b, el('span', '', t));
      v.addEventListener('click', () => cambia({ classe: s.classe === i ? null : i }));
      l.append(v); rete.append(l);
    });
  }
  const serv = el('ul', 'iso-righe');
  for (const cat of Object.keys(NOMI_SERVIZIO)) {
    const l = el('li'), v = el('button', cat === s.cat ? 'iso-voce iso-scelto' : 'iso-voce');
    v.type = 'button'; v.setAttribute('aria-pressed', String(cat === s.cat));
    v.append(simbolo(cat), el('span', '', NOMI_SERVIZIO[cat]));
    if (conteggi?.[cat]) v.append(el('small', '', conteggi[cat].toLocaleString('it-IT')));
    v.addEventListener('click', () => cambia({ cat }));
    l.append(v); serv.append(l);
  }
  const nota = el('p', 'iso-nota', s.cat === 'monumenti' ? 'Il servizio scelto è in evidenza, gli altri sono attenuati.' : 'Il servizio scelto è in evidenza, gli altri sono attenuati. I monumenti compaiono solo se scelti.');
  const box = el('div', 'iso-leg');
  box.append(blocco(`Minuti ${QUANDO[s.mezzo]} dal servizio più vicino`, rete), blocco('Servizi sulla mappa', serv, nota));
  return box;
}

export function creaTabIsocrone(host, { dati, onTerritorio, onMappa, onLegenda }) {
  const s = { mezzo: 'piedi', classe: null, cat: 'fermata', gruppo: 'tot', soglia: 10, livello: 'quart', vista: 'c', criterio: 'quota' };

  function scegli(chiave, id) { s[chiave] = id; if (chiave === 'mezzo') s.classe = null; }   // la classe «non percorribile» esiste solo per alcuni mezzi

  // Una riga «ETICHETTA + opzioni»: radiogroup con una sola tappa di Tab (roving tabindex) e frecce per spostarsi.
  function gruppo(etichetta, voci, chiave) {
    const riga = el('div', 'isoc-riga'), idEt = `isoc-${chiave}`;
    const et = el('span', 'isoc-et', etichetta); et.id = idEt;
    const g = el('div', 'isoc-radio'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-labelledby', idEt);
    const bt = [];
    for (const [id, nome] of voci) {
      const on = id === s[chiave];
      const b = el('button', 'isoc-opz'); b.type = 'button'; b.dataset.g = chiave; b.dataset.id = id;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      const ic = ICO_VOCI[chiave]?.[id]; if (ic) { const i = el('span', 'isoc-ico'); i.innerHTML = ICONE[ic]; b.append(i); }
      const sp = el('span', 'isoc-spunta'); sp.innerHTML = ICONE.spunta;   // spazio sempre riservato: la larghezza non cambia
      b.append(el('span', 'isoc-nome', nome), sp);
      b.addEventListener('click', () => { scegli(chiave, id); disegna(null, { g: chiave, id }); });
      bt.push(b); g.append(b);
    }
    g.addEventListener('keydown', e => {
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const k = bt.indexOf(document.activeElement);
      if (k < 0 || (!passo && e.key !== 'Home' && e.key !== 'End')) return;
      e.preventDefault();
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? bt.length - 1 : (k + passo + bt.length) % bt.length;
      scegli(chiave, bt[n].dataset.id); disegna(null, { g: chiave, id: bt[n].dataset.id });
    });
    riga.append(et, g);
    return riga;
  }
  const blocco = (...figli) => { const d = el('div', 'isoc-gruppo'); d.append(...figli); return d; };

  function disegna(focusId, focusRadio) {
    if (!dati) { host.replaceChildren(el('p', 'misura-nota', 'Dati sulle isocrone non disponibili.')); return; }
    onMappa?.(s);
    onLegenda?.(legenda(s, dati.parametri?.destinazioni, v => { Object.assign(s, v); disegna(); }));   // la legenda sta sulla mappa, non nella scheda
    const dm = perMezzo(dati, s.mezzo), c = sintesi(dm, s);
    const card = el('p', 'acc-guida', c
      ? `A Palermo ${Math.round(c.piatto * 100)}% ${NOMI_GR[s.gruppo]} raggiunge ${NOMI_CAT[s.cat]} in ${s.soglia} minuti ${QUANDO[s.mezzo]} su terreno piano; con la pendenza${s.mezzo === 'carrozzina' ? ' e il limite dell’8%' : ''} scende a ${Math.round(c.corretto * 100)}% (${Math.round(c.persone).toLocaleString('it-IT')} persone in meno).`
      : 'Nessun dato per questa scelta.');
    const lista = el('ol', 'acc-lista');
    for (const r of righe(dm, s.livello, s)) {
      const li = el('li', r.affidabile ? 'acc-riga' : 'acc-riga acc-debole');
      const b = el('button', 'acc-btn'); b.type = 'button'; b.dataset.id = r.id;
      const nome = el('span', 'acc-nome', r.nome);
      if (!r.affidabile) nome.append(el('small', 'acc-badge', 'pochi residenti'));
      b.append(...contenutoRiga({ nome, grande: r.grande, barra: barraPiena(r.pieno ?? r.barra), scala: r.scala, riga: r.riga }));
      b.addEventListener('click', () => { onTerritorio?.(s.livello, r.id); disegna(r.id); });
      li.append(b); lista.append(li);
    }
    host.replaceChildren(
      el('p', 'nota-c', 'La mappa colora la rete per minuti di viaggio dal servizio più vicino: a piano, con la pendenza o solo i tratti che la pendenza porta fuori soglia. La classifica sotto misura quanti residenti escono dalla soglia. Per vedere dove l’assistenza elettrica cambia le cose, passa da «In bici» a «In e-bike».'),
      blocco(gruppo('Mezzo', MEZZI, 'mezzo'), el('p', 'nota-c isoc-nota', NOTE_MEZZO[s.mezzo]),
        gruppo('Servizio', CATEGORIE, 'cat'), gruppo('Residenti', GRUPPI, 'gruppo')),
      blocco(gruppo('Tempo', SOGLIE, 'soglia'), gruppo('Vista', VISTE, 'vista')),
      el('hr', 'isoc-div'),
      card, blocco(gruppo('Livello', LIVELLI, 'livello'), gruppo('Ordina per', CRITERI, 'criterio')),
      el('p', 'nota-c', NOTE_CRITERIO[s.criterio]), lista,
      el('p', 'misura-nota', 'Il tempo «con la pendenza» è quello del verso più lento tra andata e ritorno. Il percorso è sulla rete stradale e pedonale di OpenStreetMap, la stessa per tutti i mezzi (non la rete ciclabile), con quote dal DTM 5 m; ponti e gallerie sono interpolati. I residenti sono distribuiti nelle sezioni del Censimento 2021 e le fasce d’età si assumono uniformi dentro ogni sezione. A Palermo la differenza è piccola quasi ovunque: conta nei quartieri collinari. Oltre 60 minuti il servizio è considerato non raggiungibile.'));
    if (focusRadio) host.querySelector(`.isoc-opz[data-g="${focusRadio.g}"][data-id="${CSS.escape(focusRadio.id)}"]`)?.focus();
    if (focusId) host.querySelector(`.acc-btn[data-id="${CSS.escape(focusId)}"]`)?.focus();
  }

  return {
    mostra() { disegna(); }, nascondi() { onLegenda?.(null); },
    stato() { return { ...s }; },                       // per il link di condivisione
    imposta(o) { Object.assign(s, o); disegna(); },     // o è già validato da condividi.js
  };
}
