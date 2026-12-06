// Tab «Incidenti» del pannello destro: incidenti per anno, per classe di pendenza e le vie più pericolose.
// Gli incidenti non sono disegnati: in mappa si evidenziano solo le vie della classifica.
import { annate, righeClassi, lettura, classificaVie, righeSenso, COLORI_CLASSE } from './incidenti.js?v=3';
import { sensoVia } from './filtri.js?v=10';
import { contenutoRiga, barraPiena } from './riga_classifica.js?v=1';

import { conIcona } from './icone.js?v=1';
const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const mig = n => n.toLocaleString('it-IT');
const GRUPPI = [['tutte', 'Tutte le strade'], ['principali', 'Strade principali'], ['locali', 'Strade locali']];
const ORDINI = [['km', 'Per km di strada'], ['totale', 'In totale']];
const ICO = { tutte: 'strade', principali: 'principali', locali: 'locali', km: 'righello', totale: 'somma' };

export function creaTabIncidenti(host, { dati, vie, onVia, onMappa }) {
  let gruppo = 'tutte', ordine = 'km';

  function scelta(etichetta, voci, corrente, cambia) {
    const g = el('div', 'acc-gruppo'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', etichetta);
    for (const [id, nome] of voci) {
      const b = conIcona(el('button', 'acc-opz', nome), ICO[id]); b.type = 'button'; b.setAttribute('aria-pressed', String(id === corrente));
      b.addEventListener('click', () => { cambia(id); disegna(); });
      g.append(b);
    }
    return g;
  }

  function sezAnni() {
    const s = el('section', 'inc-sez'), t = dati.totale;
    s.append(el('h3', 'inc-h', 'Anno per anno'),
      el('p', 'nota-c', `${mig(t.incidenti)} incidenti dal ${dati.anni[0]} al ${dati.anni.at(-1)}: ${mig(t.gravi)} con prognosi riservata o morte, ${mig(t.mortali)} mortali.`));
    const ul = el('ul', 'inc-anni');
    for (const a of annate(dati)) {
      const li = el('li', a.mancante ? 'inc-anno inc-manca' : 'inc-anno');
      const barra = el('span', 'inc-barra'), i = el('i'); i.style.height = `${Math.round(a.barra * 100)}%`; barra.append(i);
      li.append(el('b', '', a.mancante ? '—' : mig(a.n)), barra, el('small', '', String(a.anno)));
      if (!a.mancante) li.title = `${a.anno}: ${mig(a.n)} incidenti, ${a.gravi} gravi, ${a.mortali} mortali`;
      else li.title = `${a.anno}: la fonte non contiene incidenti di quest’anno`;
      ul.append(li);
    }
    s.append(ul);
    if (dati.anni_mancanti?.length) s.append(el('p', 'misura-nota', `Nella fonte manca il ${dati.anni_mancanti.join(', ')}: non è un anno senza incidenti, è un dato assente. I tassi sono calcolati sui ${dati.n_anni} anni disponibili.`));
    return s;
  }

  function sezPendenza() {
    const s = el('section', 'inc-sez');
    s.append(el('h3', 'inc-h', 'Incidenti e pendenza'), scelta('Tipo di strada', GRUPPI, gruppo, g => { gruppo = g; }));
    const l = lettura(dati, gruppo);
    if (l) s.append(el('p', 'acc-guida', l.testo));
    const ul = el('ul', 'inc-classi');
    for (const r of righeClassi(dati, gruppo)) {
      const li = el('li', 'inc-classe acc-btn');
      li.append(...contenutoRiga({ nome: `Pendenza ${r.nome}`, grande: r.grande, barra: barraPiena(r.barra, COLORI_CLASSE[r.id]), scala: 'scala relativa al massimo', riga: r.riga }));
      ul.append(li);
    }
    s.append(ul, el('p', 'misura-nota', 'Le strade principali (primarie, secondarie, terziarie) hanno molto più traffico di quelle locali: confrontare le classi dentro lo stesso tipo evita di scambiare il traffico per pendenza. Con pochi km e pochi incidenti (classi ripide) il tasso è incerto. Il numero di incidenti dipende dal traffico, che qui non è noto: il tasso per km non è un rischio per veicolo.'));
    return s;
  }

  function sezSenso() {
    const righe = righeSenso(dati, vie?.(), gruppo, sensoVia);
    if (!righe.length) return el('span');
    const s = el('section', 'inc-sez'), ul = el('ul', 'inc-classi');
    s.append(el('h3', 'inc-h', 'Incidenti e senso di marcia'));
    for (const r of righe) {
      const li = el('li', 'inc-classe acc-btn');
      li.append(...contenutoRiga({ nome: r.nome[0].toUpperCase() + r.nome.slice(1), grande: r.grande, barra: barraPiena(r.barra, '#5b6b8c'), scala: 'scala relativa al massimo', riga: r.riga }));
      ul.append(li);
    }
    s.append(ul, el('p', 'misura-nota', 'Stesso tipo di strada scelto sopra. Il senso unico di una via viene da OpenStreetMap; «misto» è una via con solo una parte a senso unico. La fonte non indica il verso in cui viaggiava il veicolo, quindi non si può dire se l’incidente è avvenuto in salita o in discesa. Il tasso non tiene conto del traffico: le strade a senso unico sono spesso quelle più trafficate del centro.'));
    return s;
  }

  function sezVie() {
    const s = el('section', 'inc-sez');
    s.append(el('h3', 'inc-h', 'Le vie più pericolose'), scelta('Ordine', ORDINI, ordine, o => { ordine = o; }),
      el('p', 'nota-c', ordine === 'km'
        ? `Gravità pesata per km di via e per anno (morto 5, prognosi riservata 3, feriti 1, solo cose 0,2). Solo vie di almeno ${dati.parametri.min_km * 1000} m e ${dati.parametri.min_incidenti} incidenti.`
        : 'Gravità pesata complessiva: premia le vie lunghe e trafficate. Tocca una via per la scheda.'));
    const lista = classificaVie(dati, ordine), ol = el('ol', 'acc-lista');
    for (const r of lista) {
      const li = el('li', 'acc-riga'), b = el('button', 'acc-btn'); b.type = 'button';
      const nome = el('span', 'acc-nome'); nome.append(document.createTextNode(`${r.rango}. ${r.nome}`));
      if (r.pend != null) nome.append(el('small', 'acc-badge', `pend. ${r.pend.toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`));
      const serie = el('span', 'inc-serie'); serie.setAttribute('aria-hidden', 'true');
      const max = Math.max(1, ...r.serie.map(x => x.n));
      for (const x of r.serie) { const c = el('i', x.mancante ? 'inc-manca' : ''); c.style.height = x.mancante ? '100%' : `${Math.max(Math.round(x.n / max * 100), 4)}%`; c.title = x.mancante ? `${x.anno}: dato assente` : `${x.anno}: ${x.n}`; serie.append(c); }
      b.append(...contenutoRiga({ nome, grande: r.grande, barra: serie, scala: 'incidenti per anno', riga: r.riga }));
      b.addEventListener('click', () => onVia?.(r.id));
      li.append(b); ol.append(li);
    }
    s.append(ol);
    onMappa?.(lista.map(r => r.id));
    return s;
  }

  function disegna() {
    if (!dati) { host.replaceChildren(el('p', 'misura-nota', 'Dati sugli incidenti non disponibili.')); return; }
    host.replaceChildren(sezAnni(), sezPendenza(), sezSenso(), sezVie(),
      el('p', 'misura-nota', `Incidenti rilevati dalla Polizia Municipale 2015+, agganciati alla via più vicina (${Math.round(dati.totale.agganciati / dati.totale.incidenti * 100)}% agganciato). In mappa non compare nessun incidente: sono evidenziate solo le vie della classifica.`));
  }

  return {
    mostra() { disegna(); }, nascondi() { onMappa?.(null); },
    stato() { return { gruppo, ordine }; },                                      // per il link di condivisione
    imposta(o) { gruppo = o.gruppo ?? gruppo; ordine = o.ordine ?? ordine; disegna(); },
  };
}
