// Tab «Accessibilità» del pannello destro: classifica dei territori per l'indice di accessibilità universale.
// Vista B = quanto è inaccessibile (rete critica); vista C = dove conviene intervenire prima (priorità).
import { righe } from './accessibilita.js?v=5';
import { righe as righeRes } from './residenti.js?v=2';

import { conIcona } from './icone.js?v=1';
const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const VISTE = [['B', 'Quanto è inaccessibile', 'Quota di rete stradale con accessibilità scarsa o critica (la parte di via con pendenza oltre il 5%, misurata su 100 m; i km sono ripartiti in modo uniforme lungo ogni via). Le vie sotto i 100 m non hanno punteggio.'],
  ['C', 'Dove intervenire prima', 'Quanto è inaccessibile, pesato per chi la usa: residenti con meno di 5 anni o più di 65, scuole, fermate, pronto soccorso, immobili PEBA entro 100 m.'],
  ['R', 'Quanti residenti', 'Residenti che abitano dove la pendenza locale (massimo su 100 m intorno alla loro casa, non quello dell’intera via) supera il limite. Tre fasce: oltre il limite anche col margine d’errore, incerti, entro il limite. I residenti sono i punti-popolazione del Censimento 2021 agganciati alla via più vicina (entro 75 m).']];
const USI = [['pedoni_bici', 'A piedi e in bici (5%)'], ['pesanti', 'Mezzi pesanti']];
const GRUPPI = [['tot', 'Tutti'], ['o65', '65 anni e più'], ['u15', 'Meno di 15 anni']];
const LIVELLI = [['circ', 'Circoscrizione'], ['quart', 'Quartiere'], ['upl', 'UPL']];
const ICO = { B: 'barriera', C: 'bersaglio', R: 'gente', pedoni_bici: 'piedi', pesanti: 'camion', tot: 'gente', o65: 'anziano', u15: 'bambino', circ: 'circ', quart: 'quart', upl: 'upl' };

export function creaTabAccessibilita(host, { dati, residenti, onTerritorio, onVia, nomeVia = id => id }) {
  let vista = 'B', livello = 'quart', aperta = '', uso = 'pedoni_bici', gr = 'tot', guidaVista = false;   // guidaVista: dopo il primo clic su un territorio l'istruzione sparisce

  // segmentato = scelta principale (la vista) a larghezza piena; altrimenti riga piccola con etichetta «Dettaglio»
  function gruppo(etichetta, voci, corrente, cambia, segmentato = false) {
    const g = el('div', segmentato ? 'acc-gruppo acc-segm' : 'acc-gruppo acc-piccolo'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', etichetta);
    for (const [id, nome] of voci) {
      const b = conIcona(el('button', 'acc-opz', nome), ICO[id]); b.type = 'button'; b.setAttribute('aria-pressed', String(id === corrente));
      b.addEventListener('click', () => { cambia(id); aperta = ''; disegna(); });
      g.append(b);
    }
    return g;
  }

  function disegna(focusId) {
    if (!dati) { host.replaceChildren(el('p', 'misura-nota', 'Dati di accessibilità non disponibili.')); return; }
    const lista = el('ol', 'acc-lista');
    const elenco = vista === 'R' ? righeRes(residenti, livello, { uso, gruppo: gr }) : righe(dati, livello, vista);
    for (const r of elenco) {
      const li = el('li', r.affidabile ? 'acc-riga' : 'acc-riga acc-debole');
      const b = el('button', 'acc-btn'); b.type = 'button'; b.dataset.id = r.id; b.setAttribute('aria-expanded', String(aperta === r.id));
      const nome = el('span', 'acc-nome'); nome.append(document.createTextNode(r.nome));
      if (!r.affidabile) nome.append(el('small', 'acc-badge', vista === 'R' ? 'pochi residenti' : 'poco affidabile'));
      const barra = el('span', 'acc-barra'), riemp = el('i'); riemp.style.width = `${Math.round((r.pieno ?? r.barra) * 100)}%`; barra.append(riemp);
      const testa = el('span', 'acc-testa'); testa.append(nome, el('span', 'acc-grande', r.grande));
      const sotto = el('span', 'acc-sotto'); sotto.append(barra, el('span', 'acc-scala', '← ' + r.scala));
      const chev = el('span', 'acc-chev'); chev.setAttribute('aria-hidden', 'true');
      chev.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
      b.append(testa, sotto, el('span', 'acc-et', r.riga), chev);
      b.addEventListener('click', () => { guidaVista = true; aperta = aperta === r.id ? '' : r.id; onTerritorio?.(livello, r.id); disegna(r.id); });
      li.append(b);
      if (aperta === r.id) {
        const ul = el('ul', 'acc-vie');
        if (r.dettaglio) li.append(el('p', 'nota-c acc-dett', r.dettaglio));
        for (const id of r.vie) {
          const v = el('button', 'acc-via', nomeVia(id) || `Via senza nome (${id})`); v.type = 'button'; v.addEventListener('click', () => onVia?.(id));
          const x = el('li'); x.append(v); ul.append(x);
        }
        li.append(el('p', 'nota-c', vista === 'R' ? 'Le vie con più residenti oltre il limite in questo territorio (tocca una via per vederne la scheda):' : vista === 'C' ? 'Le dieci vie più urgenti di questo territorio (tocca una via per vederne la scheda):' : 'Le dieci vie con più metri oltre il 5% di pendenza in questo territorio (tocca una via per vederne la scheda):'), r.vie.length ? ul : el('p', 'nota-c', vista === 'R' ? 'Nessun residente oltre il limite in questo territorio.' : 'Nessuna via con tratti oltre il 5% in questo territorio.'));
      }
      lista.append(li);
    }
    host.replaceChildren(
      gruppo('Vista', VISTE.map(([i, n]) => [i, n]), vista, v => { vista = v; }, true),
      el('p', 'nota-c', VISTE.find(v => v[0] === vista)[2]),
      ...(guidaVista ? [] : [el('p', 'acc-guida', 'Tocca un territorio: la mappa si filtra su di lui e sotto compare l’elenco delle sue vie.')]),
      el('p', 'acc-dettaglio', 'Dettaglio'),
      ...(vista === 'R' ? [gruppo('Uso', USI, uso, u => { uso = u; }), gruppo('Fascia d’età', GRUPPI, gr, g => { gr = g; })] : []),
      gruppo('Livello territoriale', LIVELLI, livello, l => { livello = l; }),
      lista,
      el('p', 'misura-nota', vista === 'R' ? 'Classifica per numero di residenti oltre il limite. Il verdetto è locale: una via lunga con un solo tratto ripido non rende «oltre» chi abita nella parte in piano. Il margine d’errore della via è applicato in proporzione. Il territorio è quello della sezione di censimento del residente. Non sono agganciati ai tratti, e quindi non contati, i residenti a più di 75 m da una via con quote valutabili (circa il 2%).' : 'Classifica per quota di rete oltre il limite di pendenza, non per media dei punteggi. Il fondo stradale è noto solo per metà della rete: dove manca non è contato né come buono né come cattivo. I territori con meno di 1 km valutato o poco fondo noto vanno in fondo.'));
    if (focusId) host.querySelector(`.acc-btn[data-id="${CSS.escape(focusId)}"]`)?.focus();
  }

  return {
    mostra() { disegna(); },
    stato() { return { vista, livello, uso, gruppo: gr }; },                                              // per il link di condivisione
    imposta(o) { vista = o.vista ?? vista; livello = o.livello ?? livello; uso = o.uso ?? uso; gr = o.gruppo ?? gr; aperta = ''; disegna(); },
  };
}
