// Scheda della via selezionata (pannello a destra): card in stile «digital twin» — titolo con icona e pillola,
// righe etichetta/valore, bottone «Mappa». Logica di testo pura in `verdetto()` e `testoCivici()` (testate con node --test).
import { creaGrafico } from './grafico.js';
import { conIcona } from './icone.js?v=1';
import { testoAccessibilita, COLORI_LIVELLO } from './accessibilita.js?v=5';
import { LIVELLI_CICLO, ESITI_NORMA, quotaA, categoriaCiclo } from './profilo.js';

const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const ICONE = {
  territorio: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z',
  strada: 'M9 2L5 22h2.500l.8-4h7.400l.8 4H19L15 2zm.9 2h4.200l.9 4.500H9zm-1 6.500h6.200l.9 5H8z',
  civici: 'M3 21V8l9-5 9 5v13h-6v-7H9v7z',
  profilo: 'M2 19l6-9 4 5 5-9 5 13z',
  uso: 'M12 2l9 4v6c0 5-4 8.500-9 10-5-1.500-9-5-9-10V6zm-1 13l6-6-1.400-1.400L11 12.200 8.400 9.600 7 11z',
};
const icona = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONE[k]); p.setAttribute('fill', 'currentColor'); s.append(p); return s; };

// «entro / oltre / incerto» → testo e classe della pillola
export const ESITI = { entro: ['Entro il limite', 'ok'], oltre: ['Oltre il limite', 'no'], incerto: ['Incerto', 'inc'] };

export function testoCivici(c) {
  const lato = x => (!x || !x.n ? 'nessuno' : `${x.n} · da ${x.da} a ${x.a}`);
  return { pari: lato(c?.pari), dispari: lato(c?.dispari), totale: (c?.pari?.n || 0) + (c?.dispari?.n || 0) };
}

// Spiega da dove viene il codice via e, se manca il nome OSM, da dove viene il nome.
export function testoCodiceVia(v) {
  const come = { 'asse+civici': 'per sovrapposizione con gli assi stradali e per vicinanza dei civici', asse: 'per sovrapposizione con gli assi stradali',
    civici: 'per vicinanza dei civici', 'asse+nome': 'per sovrapposizione con gli assi stradali, confermato dal nome', 'civici+nome': 'per vicinanza dei civici, confermato dal nome' };
  return `Codice abbinato ${come[v.fonte_cod_via] || 'automaticamente'}.${v.nome_odonimo && !v.nome ? ' Il nome è quello del codice via: la via non ha nome in OpenStreetMap.' : ''}`;
}

// Nota sotto «Numeri civici»: dice come sono associati i civici (per codice via; ANNCSU, per nome).
export function notaCivici(c, totale) {
  if (!totale) return c?.fonte === 'codici_via' ? 'Nessun civico trovato per questo tracciato (via non numerata).' : 'Nessun civico ANNCSU trovato per questo tracciato (nome diverso o via non numerata).';
  const fonte = c?.fonte === 'codici_via' ? 'Civici associati alla via per codice via e vicinanza (entro 60 m dal tracciato).' : 'Civici ANNCSU associati alla via per nome e vicinanza (entro 60 m dal tracciato).';
  return `${fonte} Solo il tracciato mappato: il tratto di via fuori mappa non è contato.`;
}

// Indicatori derivati dal profilo (js/profilo.js, indicatoriVia): righe {etichetta, valore} e nota che spiega come si leggono.
export function righeIndicatori(i, fmt) {
  const m = x => (x >= 1000 ? `${fmt(x / 1000, 2)} km` : `${fmt(x)} m`), pct = x => `${fmt(x, 1)}%`;
  const quota = x => (i.lung_valida_m ? ` (${fmt(x / i.lung_valida_m * 100)}%)` : '');
  return [
    ['Pendenza 90° percentile', i.p90_pct == null ? '—' : pct(i.p90_pct)],
    ['Salita per km (ruvidità)', `${fmt(i.ruvidita_m_km)} m/km`],
    ...[5, 8, 12].map(t => [`Tratti oltre il ${t}%`, `${m(i.oltre_m[t])}${quota(i.oltre_m[t])}`]),
    ['Sinuosità', i.sinuosita == null ? '— (anello)' : fmt(i.sinuosita, 2)],
    ['Sinuosità × pendenza', i.sin_pend == null ? '—' : fmt(i.sin_pend, 1)],
  ];
}

// Ciclabilita' (js/profilo.js, ciclabilita): una riga per mezzo, la ripartizione per fasce di pendenza e la nota di lettura.
export function righeCiclabilita(c, fmt) {
  const nomi = ['≤3%', '3–5%', '5–8%', '8–12%', '>12%'];
  const quota = m => (c.lung_valida_m ? Math.round(m / c.lung_valida_m * 100) : 0);
  return {
    righe: c.mezzi.map(m => [m.nome, LIVELLI_CICLO[m.livello][0].toUpperCase() + LIVELLI_CICLO[m.livello].slice(1)]),
    fasce: c.bande_m.map((m, k) => ({ nome: nomi[k], quota: quota(m) })),
    nota: (c.assistenza_utile ? 'Con la bici muscolare è faticosa, con l’assistenza elettrica no: qui l’e-bike cambia l’accessibilità. ' : '')
      + 'Livello dal 90° percentile della pendenza (basi di 20 m): bici facile fino al 3%, praticabile 5%, faticosa 8%; e-bike 8%, 12%, 15%; monopattino 5%, 8%, 12%. Soglie di screening, non normative: non dicono nulla su fondo, larghezza o traffico.',
  };
}

// Barriere di pendenza (js/profilo.js, barrierePendenza): esito sulle soglie del D.M. 236/1989, tratti continui e ripiani di sosta.
export function righeBarriere(b, fmt) {
  const m = x => (x >= 1000 ? `${fmt(x / 1000, 2)} km` : `${fmt(x)} m`);
  const tratto = (lung, pct) => (lung > 0 ? `${m(lung)} · max ${fmt(pct, 1)}%` : '—');
  return {
    righe: [
      ['Esito', ESITI_NORMA[b.esito][0].toUpperCase() + ESITI_NORMA[b.esito].slice(1)],
      ['Tratti continui oltre il 5%', String(b.tratti5)],
      ['Il più lungo oltre il 5%', tratto(b.tratto5_m, b.tratto5_pct)],
      ['Il più lungo oltre l’8%', tratto(b.tratto8_m, b.tratto8_pct)],
      ['Ripiani di sosta stimati', b.esito === 0 ? '—' : String(b.ripiani)],
    ],
    nota: 'Screening sulle soglie del D.M. 236/1989 (D.P.R. 503/1996) per i percorsi pedonali esterni: pendenza di norma fino al 5%; fino all’8% con un ripiano di sosta di almeno 1,50 m ogni 15 m al 5%, ogni 10 m all’8% (intervallo ridotto in proporzione); oltre l’8% si esce dai limiti delle rampe, ammessi solo negli adeguamenti di edifici esistenti. Un tratto è una sequenza continua oltre la soglia, con pendenza su basi di 20 m; sotto i 10 m non conta. I ripiani sono quelli necessari per rispettare l’intervallo, non quelli esistenti. Le quote del DTM (5 m) non vedono scivoli, gradini e cordoli: non è una verifica di conformità e non sostituisce il rilievo (PEBA).',
  };
}

// Fondo e superficie (tag OSM surface, smoothness, tracktype, agganciati alle vie da scripts/tag_fondo_vie.py): una riga per tag con le quote di lunghezza.
export const SUPERFICIE = { asphalt: 'asfalto', concrete: 'calcestruzzo', 'concrete:plates': 'lastre di calcestruzzo', 'concrete:lanes': 'corsie di calcestruzzo', paved: 'pavimentata (non specificata)',
  paving_stones: 'lastricato', bricks: 'mattoni', sett: 'sampietrini', cobblestone: 'ciottoli', 'cobblestone:flattened': 'ciottoli spianati', unhewn_cobblestone: 'ciottoli grezzi',
  compacted: 'terra compattata', fine_gravel: 'ghiaia fine', gravel: 'ghiaia', pebblestone: 'ciottoli sciolti', unpaved: 'non pavimentata (non specificata)', ground: 'terra', dirt: 'terra battuta',
  earth: 'terra', grass: 'erba', sand: 'sabbia', mud: 'fango', metal: 'metallo', wood: 'legno', rock: 'roccia' };
export const REGOLARITA = { excellent: 'eccellente', good: 'buona', intermediate: 'discreta', bad: 'scadente', very_bad: 'molto scadente', horrible: 'pessima', very_horrible: 'terribile', impassable: 'impraticabile' };
export const TRACKTYPE = { grade1: 'grado 1 · solido, asfaltato o compattato', grade2: 'grado 2 · prevalentemente solido, ghiaia', grade3: 'grado 3 · misto, solido e molle',
  grade4: 'grado 4 · prevalentemente molle, erba e terra', grade5: 'grado 5 · molle, terra o erba, spesso impraticabile' };

// Senso di marcia (scripts/sensi_marcia.py): `su` = % della lunghezza della via a senso unico (assente = nessun tratto a senso unico);
// `sv` = verso della marcia rispetto al profilo (+1 da partenza ad arrivo, -1 il contrario), solo se la via è quasi tutta nello stesso verso;
// `bc` = % dei tratti a senso unico dove in bici si può andare anche contromano.
export function righeSensi(v, fmt = x => String(Math.round(x))) {
  const su = v.su || 0;
  const righe = [['Senso di marcia', su >= 100 ? 'Senso unico' : su ? `Misto · ${su}% a senso unico` : 'Doppio senso']];
  if (v.sv) {
    righe.push(['Verso di marcia', v.sv > 0 ? 'Da partenza ad arrivo' : 'Da arrivo a partenza']);
    if (v.salita_m != null && v.discesa_m != null) {
      const [sal, disc] = v.sv > 0 ? [v.salita_m, v.discesa_m] : [v.discesa_m, v.salita_m];   // contro il profilo la salita diventa discesa
      righe.push(['Dislivello in marcia', `+${fmt(sal)} · −${fmt(disc)} m`]);
    }
  }
  if (v.p90m != null) righe.push(['Ciclabilità nel verso di marcia', `${categoriaCiclo(v.p90m)} · salita al 90° pct ${fmt(v.p90m)}%`]);
  if (v.p90c != null) righe.push(['Ciclabilità contromano', `${categoriaCiclo(v.p90c)} · salita al 90° pct ${fmt(v.p90c)}%`]);
  if (su) righe.push(['In bici', v.bc >= 100 ? 'Anche contromano' : v.bc ? `Contromano su ${v.bc}% dei tratti a senso unico` : 'Solo nel verso di marcia']);
  return { righe, nota: 'Dal tag OpenStreetMap oneway (e dal senso implicito di rotatorie e svincoli). La percentuale è sulla lunghezza della via. «Doppio senso» vuol dire che OpenStreetMap non segna alcun tratto a senso unico: non è una verifica sul posto. «Ciclabilità» per verso conta solo la salita (le discese valgono 0) con le soglie del livello Ciclabilità; il contromano vale solo dove è consentito. «Verso di marcia» è dato solo se quasi tutta la via va nello stesso verso del profilo; «Dislivello in marcia» è la salita e la discesa che si fanno percorrendola nel verso consentito. «In bici»: contromano ammesso dove OpenStreetMap lo segna (oneway:bicycle=no, corsie contromano). I singoli tratti con le frecce si vedono dal livello «Sensi di marcia» della mappa.' };
}

export function righeFondo(v, tipi, fmt) {
  const tot = v.tag_m || 0;
  const elenco = (campo, nomi) => (v[campo] || []).map(([k, m]) => `${nomi[k] || k}${tot ? ` ${Math.max(1, Math.round(m / tot * 100))}%` : ''}`).join(' · ');
  const righe = [['Tipo di strada', tipi[v.tipo] || v.tipo]];
  const sup = elenco('sup', SUPERFICIE), smo = elenco('smo', REGOLARITA), trk = elenco('trk', TRACKTYPE);
  righe.push(['Superficie', sup || 'non rilevata'], ['Regolarità del fondo', smo || 'non rilevata']);
  if (trk) righe.push(['Tipo di fondo (tracktype)', trk]);
  return { righe, nota: 'Dai tag OpenStreetMap highway (tipo), surface (superficie), smoothness (regolarità: quanto è agevole per ruote e piedi) e tracktype (solidità del fondo delle strade agricole e sterrate). Le percentuali sono sulla lunghezza della via; se non arrivano a 100% il resto non ha il tag: «non rilevata» non vuol dire «buona». Dati volontari, aggiornati in modo disomogeneo.' };
}

export function creaScheda(host, { fmt, onSonda, onMappa, onCursore, onMisura, tipi }) {
  const pf = n => `${fmt(n, 1)}%`;
  let grafico = null, rigaTratto = null, cursoriEl = null;

  function card(chiave, titolo, { pillola, mappa, aperta = true } = {}) {
    const c = el('section', 'card'); c.dataset.chiusa = String(!aperta); c.dataset.card = chiave;
    const t = el('div', 'card-testa');
    const tri = el('button', 'tri', '▼'); tri.type = 'button'; tri.setAttribute('aria-expanded', String(aperta)); tri.setAttribute('aria-label', `Apri o chiudi: ${titolo}`);
    tri.addEventListener('click', () => { const chiusa = c.dataset.chiusa !== 'true'; c.dataset.chiusa = String(chiusa); tri.setAttribute('aria-expanded', String(!chiusa)); });
    t.append(tri, icona(chiave === 'territorio' ? 'territorio' : chiave === 'civici' ? 'civici' : chiave === 'profilo' ? 'profilo' : chiave === 'usi' ? 'uso' : 'strada'), el('h3', '', titolo));
    // con la pillola il nome sta da solo sulla prima riga e i badge (pillola, Mappa) vanno sotto
    const badge = pillola ? el('div', 'card-badge') : t;
    if (pillola) { badge.append(pillola); t.append(badge); }
    if (mappa) { const b = conIcona(el('button', 'btn-mappa', 'Mappa'), 'mappa'); b.type = 'button'; b.addEventListener('click', mappa); badge.append(b); }
    const corpo = el('div', 'card-corpo'); c.append(t, corpo);
    return { c, corpo };
  }
  const riga = (k, v, ev) => { const r = el('div', ev ? 'riga ev' : 'riga'); const b = el('b', '', v); r.append(el('span', '', k), b); return r; };
  const pill = (testo, cls = '') => el('span', `pill ${cls}`.trim(), testo);
  const nota = t => el('p', 'nota-c', t);

  function cardTerritorio(ctx) {
    const t = ctx.territorio || { c: [], q: [], u: [] };
    const uno = t.u.length === 1 ? ['upl', t.u[0]] : t.q.length === 1 ? ['quart', t.q[0]] : t.c.length === 1 ? ['circ', t.c[0]] : null;
    const { c, corpo } = card('territorio', 'Territorio', { mappa: uno ? () => onMappa({ territorio: uno }) : null });
    const lista = a => (a.length ? a.join(', ') : '—');
    corpo.append(riga('Circoscrizione', lista(t.c)), riga('Quartiere', lista(t.q), true), riga('UPL', lista(t.u)));
    if (!t.c.length && !t.q.length && !t.u.length) corpo.append(nota('La via sta fuori dai confini comunali di Palermo.'));
    else if (t.q.length > 1) corpo.append(nota('La via attraversa più quartieri: sono elencati tutti.'));
    return c;
  }

  function cardStrada(ctx) {
    const { v, p } = ctx, sent = v.categoria === 'sentiero';
    const { c, corpo } = card('strada', v.nome || v.nome_odonimo || (sent ? 'Sentiero senza nome' : 'Strada senza nome'),
      { pillola: pill(tipi[v.tipo] || v.tipo), mappa: () => onMappa({ via: v.id }) });
    const km = v.lunghezza_m >= 1000 ? `${fmt(v.lunghezza_m / 1000, 2)} km` : `${fmt(v.lunghezza_m)} m`;
    const q = (p?.q || []).filter(x => x != null);
    // un gruppo = titolo + righe a fasce alternate + spiegazione ripiegata («Come si legge»)
    const gruppo = (titolo, righe, spiega) => {
      const g = el('div', 'gruppo'); g.append(el('h4', 'gruppo-t', titolo));
      righe.forEach(([k, x], n) => g.append(riga(k, x, n % 2 === 1)));
      if (spiega) { const d = el('details', 'spiega'); d.append(el('summary', '', 'Come si legge'), nota(spiega)); g.append(d); }
      corpo.append(g); return g;
    };
    const ident = [['Categoria', sent ? 'Sentiero' : 'Strada'], ['Lunghezza', km]];
    if (v.cod_via) ident.push(['Codice via', String(v.cod_via)], ['Tipo · odonimo', [v.tipo_odonimo, v.odonimo].filter(Boolean).join(' · ') || '—']);
    gruppo('Identificazione', ident, v.cod_via ? testoCodiceVia(v) : null);
    if (!sent) { const { righe, nota: ns } = righeSensi(v, fmt); gruppo('Viabilità', righe, ns); }
    { const { righe, nota: nf } = righeFondo(v, tipi, fmt); gruppo('Fondo e superficie', righe, nf); }
    if (q.length) {
      const q0 = quotaA(p, 0), q1 = quotaA(p, p.d[p.d.length - 1]);   // intera via, nel verso del tracciato
      gruppo('Altimetria', [...(q0 != null && q1 != null ? [['Quota di partenza', `${fmt(q0, 1)} m`], ['Quota di arrivo', `${fmt(q1, 1)} m`]] : []),
        ['Quota minima · massima', `${fmt(Math.min(...q))} · ${fmt(Math.max(...q))} m`],
        ['Salita · discesa', `+${fmt(v.salita_m)} · −${fmt(v.discesa_m)} m`], ['Pendenza media', pf(v.pend_media_pct)],
        ['Pendenza massima (20 m)', pf(v.pend_max_pct)], ['Classe', v.classe]]);
      if (ctx.ind) gruppo('Pendenza e forma', righeIndicatori(ctx.ind, fmt),
        'Pendenze su basi di 20 m, pesate sulla lunghezza. Ruvidità: metri di salita per km di percorso con quota. Sinuosità: lunghezza ÷ distanza in linea d’aria tra gli estremi (1 = rettilineo). Sinuosità × pendenza: sinuosità per pendenza media, indice descrittivo non normativo.');
      if (ctx.barr) { const { righe, nota: nb } = righeBarriere(ctx.barr, fmt); gruppo('Barriere di pendenza', righe, nb); }
      if (ctx.cicl) {
        const { righe, fasce, nota: nc } = righeCiclabilita(ctx.cicl, fmt);
        const g = gruppo('Ciclabilità', righe, nc);
        const barra = el('div', 'fasce'); barra.setAttribute('role', 'img');
        barra.setAttribute('aria-label', 'Ripartizione per fasce di pendenza: ' + fasce.map(f => `${f.nome} ${f.quota}%`).join(', '));
        const leg = el('div', 'fasce-leg');
        fasce.forEach((f, k) => {
          const seg = el('span', `fascia f${k}`); seg.style.flexGrow = f.quota; seg.title = `${f.nome}: ${f.quota}%`; barra.append(seg);
          leg.append(el('span', '', `${f.nome} ${f.quota}%`));
        });
        g.insertBefore(el('div', 'etichetta', 'Per fasce di pendenza'), g.querySelector('details'));
        g.insertBefore(barra, g.querySelector('details')); g.insertBefore(leg, g.querySelector('details'));
      }
    } else corpo.append(nota('Quote non disponibili per questa via (fuori dalla copertura del DTM).'));
    const acc = testoAccessibilita(ctx.acc);
    if (acc) {
      const g = gruppo('Accessibilità universale', [['Punteggio', acc.valore], ['Margine d’errore', acc.margine.replace('margine ', '')]], acc.nota || null);
      const pallino = el('span', 'acc-pallino'); pallino.style.background = COLORI_LIVELLO[ctx.acc.livello];   // il colore è un indicatore, non il colore del testo (contrasto)
      g.querySelector('.riga b').prepend(pallino);
    }
    if (ctx.inc && !sent) {
      const manc = ctx.inc.anni.filter(a => a.mancante).map(a => a.anno);
      gruppo('Incidenti', [['Incidenti ' + ctx.inc.anni[0].anno + '–' + ctx.inc.anni.at(-1).anno, `${fmt(ctx.inc.n)}${ctx.inc.gravi ? ` · ${ctx.inc.gravi} gravi` : ''}${ctx.inc.mortali ? ` · ${ctx.inc.mortali} mortali` : ''}`]],
        'Per anno: ' + ctx.inc.anni.map(a => `${a.anno} ${a.mancante ? '—' : a.n}`).join(' · ') + (manc.length ? `. Il ${manc.join(', ')} manca nella fonte.` : '.'));
    }
    if (!acc && !sent && v.lunghezza_m < 100) corpo.append(nota('Tratto troppo breve per la base di 100 m: nessun punteggio di accessibilità.'));
    rigaTratto = null; cursoriEl = null;
    if (p?.segmenti?.length) {
      corpo.append(el('div', 'etichetta', 'Tratto scelto in mappa'));
      const cur = el('div', 'cursori'); cursoriEl = {};
      for (const [k, testo, val] of [['da', 'Inizio tratto', 0], ['a', 'Fine tratto', 1000]]) {
        const l = el('label', '', testo + ' '), r = el('input'); r.type = 'range'; r.min = 0; r.max = 1000; r.value = val;
        r.addEventListener('input', () => onCursore?.(k, +r.value)); l.append(r); cur.append(l); cursoriEl[k] = r;
      }
      rigaTratto = el('div'); corpo.append(cur, rigaTratto, nota('Il grafico segue il tratto di via visibile: sposta la mappa. Trascina i due cerchi in mappa, o questi cursori, per scegliere un tratto.'));
    }
    return c;
  }

  function cardCivici(ctx) {
    const { v, p } = ctx;
    if (v.categoria === 'sentiero' || (!v.nome && !v.cod_via)) {
      const { c, corpo } = card('civici', 'Numeri civici', { aperta: false });
      corpo.append(nota(v.categoria === 'sentiero' ? 'I sentieri non hanno numeri civici.' : 'Via senza nome: nessun civico associabile.'));
      return c;
    }
    const t = testoCivici(p?.civici);
    const { c, corpo } = card('civici', 'Numeri civici', { pillola: pill(t.totale ? `${t.totale} civici` : 'nessuno', t.totale ? '' : 'nd') });
    corpo.append(riga('Pari', t.pari), riga('Dispari', t.dispari, true));
    corpo.append(nota(notaCivici(p?.civici, t.totale)));
    return c;
  }

  function cardProfilo(ctx) {
    const { c, corpo } = card('profilo', 'Profilo altimetrico');
    if (!ctx.p?.segmenti?.length) { corpo.append(nota('Quote non disponibili per questo percorso.')); grafico = null; return c; }
    const host2 = el('div'); corpo.append(host2);
    grafico = creaGrafico(host2, { onSonda });
    corpo.append(nota('La parte viola scura è il tratto scelto con i cerchi in mappa; passa sul grafico per leggere la quota e vedere il punto in mappa. Quote del DTM 5 m, filtrate. Il profilo è esagerato: le altezze sono ingrandite rispetto alle distanze per renderlo più leggibile, quindi le pendenze appaiono più ripide del reale.'));
    ctx.avvia = () => { grafico.verso(!!ctx.inv); grafico.imposta(ctx.p, ctx.da, ctx.a); };
    return c;
  }

  function cardUsi(ctx) {
    const { v, p } = ctx, u = p?.usi;
    const { c, corpo } = card('usi', 'Uso e percorribilità');
    corpo.append(riga('Tipo di strada', tipi[v.tipo] || v.tipo, true), riga('Dati OSM', v.tipo));
    if (!u) { corpo.append(nota('Verdetto non calcolabile: quote non disponibili.')); return c; }
    const [n, lo, hi] = u.pend, marg = `${fmt(lo, 1)}–${fmt(hi, 1)}%`;
    const uso = (nome, o, dettaglio) => {
      const d = el('div', 'uso'), t = el('div', 'uso-testa'); const [txt, cls] = ESITI[o.esito];
      t.append(el('span', '', nome), pill(txt, cls)); d.append(t);
      d.append(el('small', '', `Pendenza massima su ${u.base_m} m: ${fmt(n, 1)}% (margine d'errore ${marg}) · limite ${fmt(o.limite)}%. ${dettaglio}`));
      return d;
    };
    corpo.append(el('div', 'etichetta', `Verdetti su pendenza massima su ${u.base_m} m`));
    corpo.append(uso('Accessibilità', u.accessibilita,
      `${u.accessibilita.esito !== 'entro' && lo <= 8 ? 'Fino all’8% solo come rampa con ripiani. ' : ''}DM 236/1989.`));
    const mk = u.ciclabilita.media_km;
    corpo.append(uso('Ciclabilità', u.ciclabilita, 'DM 557/1999.'));
    if (mk) {
      const [mn, mlo, mhi] = mk.pend, [txt, cls] = ESITI[mk.esito], d = el('div', 'uso'), t = el('div', 'uso-testa');
      t.append(el('span', '', 'Ciclabilità · media su 1 km'), pill(txt, cls)); d.append(t);
      d.append(el('small', '', `Pendenza media sul chilometro più ripido: ${fmt(mn, 1)}% (margine d’errore ${fmt(mlo, 1)}–${fmt(mhi, 1)}%) · limite ${fmt(mk.limite)}%. DM 557/1999 art. 8: la norma ammette deroghe documentate.`));
      corpo.append(d);
    } else corpo.append(nota('Media su 1 km (2%) non valutabile: la via non ha un tratto continuo di 1 km.'));
    if (u.mezzi_pesanti) corpo.append(uso('Mezzi pesanti', u.mezzi_pesanti,
      `Classe funzionale ${u.mezzi_pesanti.classe} assunta da «${v.tipo}» (da confermare); ${fmt(u.mezzi_pesanti.deroga)}% con deroga. DM 6792/2001.`));
    else corpo.append(nota('Mezzi pesanti: valutati solo per le strade, non per i sentieri.'));
    const b = conIcona(el('button', 'btn-mappa', 'Come è stato misurato'), 'info'); b.type = 'button';
    b.addEventListener('click', () => onMisura?.());
    corpo.append(nota('Il margine copre l’errore del modello del terreno (simulazione Monte Carlo): «incerto» vuol dire che il limite cade dentro il margine. Non è una verifica di conformità di legge.'), b);
    return c;
  }

  let ctx = null;
  return {
    vuota(testo = 'Scegli una strada o un sentiero sulla mappa per leggere la sua scheda.') {
      ctx = null; grafico = null; host.replaceChildren(el('p', 'dx-vuoto', testo));
    },
    mostra(nuovo) {
      ctx = { ...nuovo, ambito: nuovo.ambito, da: 0, a: nuovo.p?.d?.[nuovo.p.d.length - 1] || 0 };
      grafico = null;
      host.replaceChildren(cardTerritorio(ctx), cardStrada(ctx), cardCivici(ctx), cardProfilo(ctx), cardUsi(ctx));
      ctx.avvia?.();
    },
    // verso dell'asse del grafico, uguale a quello della fascia in mappa
    verso(inv) { if (ctx) ctx.inv = inv; grafico?.verso(inv); },
    // il tratto scelto in mappa (maniglie): statistiche e evidenziazione sul grafico
    tratto(st, da, a) {
      if (!ctx) return;
      ctx.da = da; ctx.a = a;
      grafico?.evidenzia(da, a);
      if (cursoriEl && ctx.ambito) { const [a0, a1] = ctx.ambito(), w = (a1 - a0) || 1; cursoriEl.da.value = Math.round(((da - a0) / w) * 1000); cursoriEl.a.value = Math.round(((a - a0) / w) * 1000); }
      if (!rigaTratto) return;
      const dq = st.q_fine - st.q_inizio;
      const quote = st.q_inizio != null && st.q_fine != null ? [riga('Quota di partenza', `${fmt(st.q_inizio, 1)} m`), riga('Quota di arrivo', `${fmt(st.q_fine, 1)} m`),
        riga('Dislivello partenza → arrivo', `${Math.abs(dq) < 0.05 ? 'nessuno' : `${dq > 0 ? 'in salita' : 'in discesa'} di ${fmt(Math.abs(dq), 1)} m`}`, true)] : [];
      // se il tratto è tutta la via restano solo le quote di inizio e fine: il resto è già nella card
      if (da <= 0.5 && a >= (ctx.p?.d?.[ctx.p.d.length - 1] || 0) - 0.5) { rigaTratto.replaceChildren(...quote); return; }
      const km = st.lunghezza_m >= 1000 ? `${fmt(st.lunghezza_m / 1000, 2)} km` : `${fmt(st.lunghezza_m)} m`;
      rigaTratto.replaceChildren(...quote, riga('Lunghezza del tratto', km), riga('Salita · discesa', `+${fmt(st.salita_m)} · −${fmt(st.discesa_m)} m`, true),
        riga('Pendenza media · massima', `${fmt(st.pend_media_pct, 1)}% · ${fmt(st.pend_max_pct, 1)}%`));
    },
    cursore(m) { grafico?.cursore(m); },
  };
}
