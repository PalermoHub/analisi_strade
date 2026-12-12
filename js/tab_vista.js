// Tab «Vista»: la bussola dell'esposizione. Riceve lo stato dal modulo mappa (un solo calcolo, una sola geometria).
import { sigla } from './isoviste/strati.js?v=5';
import { CONFIG, VOCI, NEUTRO } from './isoviste/config.js?v=7';
import { bussola, spicchi, ICONE, DISEGNI } from './isoviste/bussola.js?v=8';
import { giudizio, frasi } from './isoviste/voci.js?v=7';
import { quotaA, salitaDiscesa } from './profilo.js';
import { territorioDi } from './territorio.js';
import { icona as iconaApp } from './icone.js?v=1';

const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const fmt = (n, dec = 0) => n.toLocaleString('it-IT', { maximumFractionDigits: dec, minimumFractionDigits: dec });
const SVG = 'http://www.w3.org/2000/svg';
const s = (tag, attr = {}, testo) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v); if (testo !== undefined) e.textContent = testo; return e; };
const COLORI = Object.fromEntries(VOCI.map(v => [v.id, v.colore]));
const icona = (d, colore) => { const e = s('svg', { viewBox: '0 0 24 24', class: 'vista-ico', 'aria-hidden': 'true' }); e.style.color = colore; e.append(s('path', { d })); return e; };
const sezione = titolo => { const e = el('section', 'vista-sez'); e.append(el('h4', '', titolo)); return e; };

export function creaTabVista(corpo, { onPunto, territori }) {
  const testa = el('div', 'vista-testa');
  const nome = el('p', 'vista-via');
  // territorio del punto scelto: segue il cursore, una via può attraversarne più d'uno
  const zone = el('dl', 'vista-zone');
  const zona = etichetta => { const d = el('div'), v = el('dd'); d.append(el('dt', '', etichetta), v); zone.append(d); return v; };
  const circ = zona('Circoscrizione'), quart = zona('Quartiere'), upl = zona('UPL');
  testa.append(el('h3', '', "Bussola dell'esposizione · Palermo"), nome, zone, el('p', 'vista-esp', 'Passeggiata in città'));
  const msg = el('p', 'misura-nota'); msg.setAttribute('role', 'status');
  const tutto = el('div');

  // voto ad arco
  const R = 40, GIRO = 2 * Math.PI * R;
  const arco = s('svg', { viewBox: '0 0 100 100', class: 'vista-arco', role: 'img' });
  const pieno = s('circle', { cx: 50, cy: 50, r: R, class: 'vista-arco-v', transform: 'rotate(-90 50 50)', 'stroke-dasharray': `0 ${GIRO}` });
  const numeroVoto = s('text', { x: 50, y: 56, class: 'vista-arco-n' }, '—');
  arco.append(s('circle', { cx: 50, cy: 50, r: R, class: 'vista-arco-f' }), pieno, numeroVoto, s('text', { x: 50, y: 70, class: 'vista-arco-s' }, '/100'));
  const parole = el('p', 'vista-parole'), voto = el('div', 'vista-voto'), lato = el('div');
  lato.append(parole, el('p', 'vista-dove', 'risultato pesato'));
  voto.append(arco, lato);

  const numeri = el('dl', 'vista-numeri');
  const numero = (etichetta, ico) => { const d = el('div'), t = el('dt', '', etichetta), v = el('dd', '', '—'); t.prepend(iconaApp(ico)); d.append(t, v); numeri.append(d); return v; };
  const area = numero('Area visibile', 'upl'), apertura = numero('Apertura entro 100 m', 'quota'), direzione = numero('Direzione più aperta', 'piano');

  // bussola e valori
  const coppia = el('div', 'vista-coppia'), figura = el('figure', 'vista-bussola'), valori = el('div', 'vista-valori');
  const disegno = s('svg', { viewBox: '-138 -138 276 276', role: 'img', 'aria-label': 'Bussola: distanza vista in ogni direzione, colorata per voce' });
  figura.append(disegno, el('figcaption', 'vista-dove', 'Lunghezza = distanza vista. Colori = voci che pesano in quella direzione. Icone = dove si prosegue, a piedi o in auto.'));
  valori.append(el('h4', '', 'Valori del punto (0–100)'));
  const righe = VOCI.map(v => {
    const r = el('div', 'vista-voce'), n = el('b'), b = el('i');
    const barra = el('span', 'vista-barra'); barra.append(b); b.style.background = v.colore;
    const et = el('span'); et.append(icona(DISEGNI[v.id], v.colore), v.nome);
    r.append(et, n, barra); valori.append(r);
    return { id: v.id, n, b };
  });
  coppia.append(figura, valori);

  const dice = sezione('Cosa dice la bussola'), elenco = el('ul', 'vista-frasi');
  dice.append(elenco);

  // risultato lungo il percorso
  const lungo = sezione('Risultato lungo il percorso'), conto = el('p', 'vista-dove');
  const grafico = s('svg', { viewBox: '0 0 1000 100', preserveAspectRatio: 'none', class: 'vista-grafico', 'aria-hidden': 'true' });
  const fasce = s('g'), tacca = s('line', { y1: 0, y2: 100, class: 'vista-tacca' });
  grafico.append(fasce, tacca);
  const cursore = el('input'); cursore.type = 'range'; cursore.min = 0; cursore.setAttribute('aria-label', 'Punto lungo la via');
  const barra = el('div', 'rag-cur');              // stesso cursore degli altri tab
  barra.append(cursore);
  // profilo della via sotto le barre del voto: stessa scala orizzontale, stesso punto
  const rilievo = el('div'), quote = el('p', 'vista-dove');
  const profilo = s('svg', { viewBox: '0 0 1000 100', preserveAspectRatio: 'none', class: 'vista-grafico', role: 'img', 'aria-label': 'Profilo altimetrico della via' });
  const suolo = s('g'), segno = s('line', { y1: 0, y2: 100, class: 'vista-tacca' });
  profilo.append(suolo, segno);
  rilievo.append(el('h4', '', 'Profilo della strada'), profilo, quote);
  lungo.append(conto, grafico, barra, rilievo);
  const riempi = () => barra.style.setProperty('--p', `${(+cursore.value / (+cursore.max || 1)) * 100}%`);
  cursore.addEventListener('input', () => { riempi(); onPunto(+cursore.value); });
  let punti = null, lung = 0, disegnati = null;
  const scegliDa = e => {
    if (!punti) return;
    const q = e.currentTarget.getBoundingClientRect(), m = (e.clientX - q.left) / q.width * lung;
    let i = 0;
    punti.forEach((p, k) => { if (Math.abs(p.m - m) < Math.abs(punti[i].m - m)) i = k; });
    onPunto(i);
  };
  grafico.addEventListener('click', scegliDa);
  profilo.addEventListener('click', scegliDa);

  tutto.append(voto, numeri, coppia, dice, lungo);
  corpo.replaceChildren(testa, msg, tutto, el('p', 'misura-nota', 'Vista in pianta: che cosa si vede entro 100 m, in ogni direzione, tra le facciate. Muri di cinta, vegetazione, auto e terreno non bloccano la vista; la quota del suolo conta solo per monumenti e uffici visti sopra i tetti. Verde, luoghi e costa da OpenStreetMap (ODbL), qualità delle strade da Walkably (ODbL). Monumenti dal Portale del Turismo del Comune e dalla mappa di M. Petrucci, uffici dal sito del Comune, via DigitalTwin. Modello nostro, senza verifica sul posto.'));

  function disegnaBussola(p) {
    const b = bussola(p, CONFIG), y = ([x, v]) => `${x.toFixed(1)},${(-v).toFixed(1)}`;
    const nodi = spicchi(b).map(sp => { const e = s('polygon', { points: sp.anello.map(y).join(' ') }); e.setAttribute('fill', COLORI[sp.voce] || NEUTRO); return e; });
    nodi.push(s('circle', { r: 12, class: 'vista-centro' }));
    for (const a of b.anelli) nodi.push(s('polyline', { points: a.punti.map(y).join(' '), class: 'vista-guida' }), s('text', { x: a.r * 0.707, y: -a.r * 0.707, class: 'vista-metri' }, `${a.r} m`));
    for (const t of b.tacche) nodi.push(s('polyline', { points: t.map(y).join(' '), class: 'vista-guida' }));
    for (const c of b.cardinali) nodi.push(s('text', { x: c.xy[0], y: -c.xy[1] + 5, class: 'vista-card' }, c.t));
    for (const c of b.icone) {
      const g = s('g', { transform: `translate(${c.xy[0]} ${-c.xy[1]})` });
      g.append(s('circle', { r: 11, class: 'vista-tondo' }), s('path', { d: ICONE[c.tipo], class: 'vista-glifo', transform: 'translate(-8.4 -8.4) scale(.7)' }));
      nodi.push(g);
    }
    disegno.replaceChildren(...nodi);
  }

  // una barra per punto, alta quanto il voto; i punti senza voto restano vuoti
  function disegnaFasce() {
    fasce.replaceChildren(...punti.map((p, k) => {
      const da = k ? (punti[k - 1].m + p.m) / 2 : 0, a = k < punti.length - 1 ? (p.m + punti[k + 1].m) / 2 : lung;
      const h = p.voto == null ? 0 : 15 + p.voto * 0.85;
      return s('rect', { x: (da / lung * 1000).toFixed(2), width: ((a - da) / lung * 1000 + 0.3).toFixed(2), y: 100 - h, height: h, fill: giudizio(p.voto)?.colore || NEUTRO });
    }));
  }

  let riassunto = '', profiloDi = null;
  function disegnaProfilo(p) {
    const validi = p?.q.filter(q => q != null) || [];
    rilievo.hidden = !validi.length || !lung;
    if (rilievo.hidden) return;
    // almeno 10 m di scala: un fondo piatto non deve sembrare una montagna
    const min = Math.min(...validi), max = Math.max(...validi), campo = Math.max(max - min, 10);
    const x = i => (p.d[i] / lung * 1000).toFixed(1), y = i => (92 - (p.q[i] - min) / campo * 84).toFixed(1);
    suolo.replaceChildren(...p.segmenti.flatMap(([da, a]) => {
      const idx = Array.from({ length: a - da + 1 }, (_, k) => da + k).filter(i => p.q[i] != null);
      const linea = idx.map(i => `${x(i)},${y(i)}`).join('L');
      return [s('path', { d: `M${x(idx[0])},100L${linea}L${x(idx.at(-1))},100Z`, class: 'vista-suolo' }), s('path', { d: `M${linea}`, class: 'vista-crinale' })];
    }));
    // per segmenti: i tratti senza quota non devono contare come dislivello
    const [salita, discesa] = p.segmenti.map(([da, a]) => salitaDiscesa(p.q.slice(da, a + 1))).reduce((t, [su, giu]) => [t[0] + su, t[1] + giu], [0, 0]);
    riassunto = `da ${fmt(min)} a ${fmt(max)} m · salita ${fmt(salita)} m, discesa ${fmt(discesa)} m`;
  }

  function aggiorna(st) {
    const { acceso, nome: via, messaggio, n, i, punto } = st;
    punti = st.punti || null; lung = st.lung || 0;
    nome.textContent = via || 'Nessuna via scelta';
    msg.textContent = !acceso ? 'Isoviste spente.' : messaggio;
    msg.hidden = !msg.textContent;
    tutto.hidden = !punto;
    zone.hidden = !punto;
    if (!punto) return;
    const t = territorioDi(territori?.() || [], { lng: punto.lonlat[0], lat: punto.lonlat[1] });
    circ.textContent = t.circ || '—'; quart.textContent = t.quart || '—'; upl.textContent = t.upl || '—';
    const g = giudizio(punto.voto == null ? null : Math.round(punto.voto));
    numeroVoto.textContent = g ? fmt(punto.voto) : 'n.d.';
    pieno.setAttribute('stroke-dasharray', `${GIRO * (punto.voto || 0) / 100} ${GIRO}`);
    pieno.style.stroke = g?.colore || NEUTRO;
    parole.textContent = g ? `Qualità ${g.testo}` : 'Senza dati per il voto';
    parole.style.color = g?.colore || '';
    arco.setAttribute('aria-label', g ? `Voto ${fmt(punto.voto)} su 100, qualità ${g.testo}` : 'Voto non disponibile');
    area.textContent = `${fmt(punto.area)} m²`;
    apertura.textContent = `${fmt(punto.apertura)}%`;
    const { azimut, d } = punto.direzione;
    direzione.textContent = azimut == null ? 'tutte, libera' : `${sigla(azimut)} · ${fmt(azimut)}° · ${fmt(d)} m`;
    for (const r of righe) {
      const v = punto.voci[r.id];
      r.n.textContent = v == null ? 'n.d.' : fmt(v);
      r.b.style.width = `${v || 0}%`;
    }
    disegnaBussola(punto);
    elenco.replaceChildren(...frasi(punto, st.luoghi && punto.voci.negozi != null ? punto.luoghi.map(k => st.luoghi[k]) : null, st.segnalati ? punto.segnalati.map((k, j) => ({ ...st.segnalati[k], modo: punto.comeSegnalati?.[j] })) : []).map(t => el('li', '', t)));
    if (disegnati !== punti) { disegnati = punti; disegnaFasce(); }
    if (profiloDi !== st.profilo || rilievo.dataset.lung !== String(lung)) { profiloDi = st.profilo; rilievo.dataset.lung = String(lung); disegnaProfilo(st.profilo); }
    const x = lung ? punto.m / lung * 1000 : 0;
    tacca.setAttribute('x1', x); tacca.setAttribute('x2', x);
    segno.setAttribute('x1', x); segno.setAttribute('x2', x);
    const qui = st.profilo && quotaA(st.profilo, Math.min(punto.m, st.profilo.d.at(-1)));
    quote.textContent = qui == null ? riassunto : `Qui ${fmt(qui, 1)} m · ${riassunto}`;
    cursore.max = n - 1; cursore.value = i; riempi();
    conto.textContent = `${fmt(i + 1)} / ${fmt(n)} · ${fmt(punto.m / 1000, 2)} km / ${fmt(lung / 1000, 2)} km`;
    cursore.setAttribute('aria-valuetext', conto.textContent);
  }
  aggiorna({ acceso: false, n: 0, i: -1 });
  return { aggiorna };
}
