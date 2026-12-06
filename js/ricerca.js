// Interfaccia di ricerca: suggerimenti, menu Circoscrizione/Quartiere/UPL e legenda-filtro, tutti sullo stesso stato (js/filtri.js).
import { FASCE_VERSO, NOME_SENZA_VERSO, COLORE_SENZA_VERSO } from './filtri.js?v=10';
const $ = id => document.getElementById(id);
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const EtichettaTipo = { civico: 'civico', circ: 'circoscr.', quart: 'quartiere', upl: 'UPL', via: 'via', sentiero: 'sentiero' };
const fmt = (n, d = 0) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });

function el(tag, cls, testo) { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; }

// Elenco navigabile da tastiera: frecce, Invio, Esc. `righe` = [{li, scegli}]
function elenco(ul, input, righe) {
  ul.replaceChildren(...righe.map(r => r.li));
  ul.hidden = righe.length === 0;
  input.setAttribute('aria-expanded', String(!ul.hidden));
  let k = -1;
  const evidenzia = i => { k = i; righe.forEach((r, j) => r.li.setAttribute('aria-selected', String(j === i))); righe[i]?.li.scrollIntoView({ block: 'nearest' }); };
  righe.forEach((r, j) => { r.li.setAttribute('role', 'option'); r.li.addEventListener('mousedown', e => { e.preventDefault(); r.scegli(); }); r.li.addEventListener('mousemove', () => { if (k !== j) evidenzia(j); }); });
  ul._tasto = e => {
    if (ul.hidden || !righe.length) return;
    if (e.key === 'ArrowDown') { evidenzia((k + 1) % righe.length); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { evidenzia((k - 1 + righe.length) % righe.length); e.preventDefault(); }
    else if (e.key === 'Enter' && k >= 0) { righe[k].scegli(); e.preventDefault(); }
    else if (e.key === 'Escape') { ul.hidden = true; input.setAttribute('aria-expanded', 'false'); }
  };
}

export function creaRicerca(filtri, { onCambio, vaiA, onReset, civici }) {
  const cerca = $('cerca'), risultati = $('risultati');
  const combo = {};
  const nomeScelto = liv => filtri.stato[liv] || '';

  let giro = 0;
  function mostraSuggerimenti() {
    const r = filtri.suggerimenti(cerca.value);
    const righe = r.map(s => {
      const li = el('li');
      li.append(el('span', `badge ${s.tipo}`, EtichettaTipo[s.tipo]), el('span', 'nome', s.nome),
        el('small', '', s.km !== undefined ? `${fmt(s.km, 1)} km` : `${s.n} vie`));
      return { li, scegli: () => scegliSuggerimento(s) };
    });
    const vuoto = () => {
      if (!cerca.value.trim()) { risultati.hidden = true; return; }
      const li = el('li', '', 'Nessun risultato con i filtri attivi'); li.style.color = 'var(--mute)';
      elenco(risultati, cerca, [{ li, scegli() {} }]);
    };
    const mostra = () => righe.length ? elenco(risultati, cerca, righe) : vuoto();
    const testo = cerca.value, mio = ++giro;
    if (!civici || !civici.valido(testo)) { mostra(); return; }
    // i civici arrivano dopo, alla prima richiesta si scarica il file: intanto restano le vie
    if (righe.length) mostra();
    civici.cerca(testo).then(trovati => {
      if (mio !== giro || cerca.value !== testo) return;
      trovati.forEach(c => {
        const li = el('li');
        li.append(el('span', 'badge civico', 'civico'), el('span', 'nome', `${c.via} ${c.n}`), el('small', '', c.quartiere));
        righe.push({ li, scegli: () => { risultati.hidden = true; cerca.value = `${c.via} ${c.n}`; civici.vaiA(c); } });
      });
      mostra();
    }).catch(() => { if (mio === giro) mostra(); });
  }
  function scegliSuggerimento(s) {
    risultati.hidden = true;
    if (s.tipo === 'via' || s.tipo === 'sentiero') { cerca.value = s.nome; filtri.imposta('via', s.id); vaiA(s.id); }
    else { cerca.value = ''; filtri.imposta(s.tipo, s.id); }
    aggiorna();
  }
  const x = $('b-cerca-x');
  const segnaX = () => {};
  // Reset: testo, filtri, via scelta, profilo e suggerimenti. Pulsante ✕ o tasto destro sulla barra.
  function azzeraRicerca() {
    cerca.value = ''; risultati.hidden = true; giro++;
    filtri.reset(); aggiorna();
    onReset?.();
    cerca.focus();
  }
  x.addEventListener('click', azzeraRicerca);
  cerca.closest('.pillola').addEventListener('contextmenu', e => {
    if (e.target.closest('#b-filtri')) return;
    e.preventDefault(); azzeraRicerca();
  });
  cerca.addEventListener('input', () => {
    segnaX();
    if (filtri.stato.via) { filtri.imposta('via', ''); aggiorna(); }
    mostraSuggerimenti();
  });
  cerca.addEventListener('keydown', e => risultati._tasto?.(e));
  cerca.addEventListener('focus', () => { if (cerca.value) mostraSuggerimenti(); });

  for (const liv of ['circ', 'quart', 'upl', 'strada', 'ciclo', 'barr', 'senso']) {
    const input = $(`t-${liv}`), ul = $(`l-${liv}`);
    combo[liv] = { input, ul };
    const apri = filtra => {
      const q = norm(filtra), righe = [];
      if (filtri.stato[liv]) {
        const li = el('li', 'tutte', 'Tutte…');
        righe.push({ li, scegli: () => { filtri.imposta(liv, ''); chiudi(liv); aggiorna(); } });
      }
      for (const o of filtri.opzioni(liv)) {
        if (q && !norm(o.nome).split(/[\s\-–]+/).some(w => w.startsWith(q)) && !norm(o.nome).startsWith(q)) continue;
        const li = el('li'); li.append(el('span', '', o.nome), el('small', '', `${o.n}`));
        righe.push({ li, scegli: () => { filtri.imposta(liv, o.id); chiudi(liv); aggiorna(); } });
      }
      elenco(ul, input, righe);
    };
    input.addEventListener('focus', () => { input.select(); apri(''); });
    input.addEventListener('input', () => apri(input.value));
    input.addEventListener('keydown', e => ul._tasto?.(e));
    input.addEventListener('blur', () => { ul.hidden = true; input.setAttribute('aria-expanded', 'false'); input.value = nomeScelto(liv); });
  }
  function chiudi(liv) { combo[liv].ul.hidden = true; combo[liv].input.blur(); }

  document.addEventListener('click', e => { if (!e.target.closest('.pillola')) risultati.hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { cerca.focus(); e.preventDefault(); }
  });

  // legenda-filtro: clic = mostra solo quella voce; secondo clic = toglie
  // la legenda «Pendenza nel verso di marcia» si costruisce qui: ogni fascia è un pulsante come quelle della pendenza media
  const ulVerso = $('leg-verso-l');
  if (ulVerso) for (const [nome, colore] of [...FASCE_VERSO.map(f => [f.nome, f.colore]), [NOME_SENZA_VERSO, COLORE_SENZA_VERSO]]) {
    const li = el('li'), b = el('button'), i = el('i'); b.type = 'button'; b.dataset.verso = nome; i.style.background = colore;
    b.append(i, nome, el('small')); li.append(b); ulVerso.append(li);
  }
  const voci = [...document.querySelectorAll('.legenda button[data-classe], .legenda button[data-tipo], .legenda button[data-verso]')];
  const dimVoce = b => (b.dataset.classe ? ['classe', b.dataset.classe] : b.dataset.verso ? ['verso', b.dataset.verso] : ['tipo', b.dataset.tipo]);
  for (const b of voci) b.addEventListener('click', () => {
    const [dim, val] = dimVoce(b);
    filtri.imposta(dim, filtri.stato[dim] === val ? '' : val);
    aggiorna();
  });
  $('azzera').addEventListener('click', () => { filtri.reset(); cerca.value = ''; aggiorna(); });

  // pannello dei filtri (pulsante arancione, tasto F)
  const pf = $('pannello-filtri'), bf = $('b-filtri');
  const apriPannello = on => { pf.hidden = !on; bf.setAttribute('aria-expanded', String(on)); };
  bf.addEventListener('click', () => apriPannello(pf.hidden));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !pf.hidden && !e.defaultPrevented) apriPannello(false);
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { apriPannello(pf.hidden); e.preventDefault(); }
  });

  // chip dei filtri in uso, sempre visibili sopra la barra
  const ETIC = { circ: 'Circoscrizione', quart: 'Quartiere', upl: 'UPL', via: 'Via', classe: 'Pendenza', tipo: 'Tipo', strada: 'Tipo di strada', ciclo: 'Ciclabilità', barr: 'Barriere di pendenza', senso: 'Senso di marcia', verso: 'Pendenza nel verso' };
  function chips() {
    const box = $('chips'), s = filtri.stato, nodi = [];
    for (const dim of ['circ', 'quart', 'upl', 'strada', 'ciclo', 'barr', 'senso', 'verso', 'via', 'classe', 'tipo']) {
      if (!s[dim]) continue;
      const nome = dim === 'via' ? (cerca.value || s.via) : s[dim];
      const c = el('span', 'chip'), x = el('button', '');
      c.append(el('small', '', ETIC[dim]), el('strong', '', nome), x);
      x.type = 'button'; x.setAttribute('aria-label', `Togli il filtro ${ETIC[dim]} ${nome}`);
      x.addEventListener('click', () => { filtri.imposta(dim, ''); if (dim === 'via') cerca.value = ''; aggiorna(); });
      nodi.push(c);
    }
    if (nodi.length > 1) { const z = el('button', 'chip azz', 'Azzera tutto'); z.type = 'button'; z.addEventListener('click', () => { filtri.reset(); cerca.value = ''; aggiorna(); }); nodi.push(z); }
    box.replaceChildren(...nodi); box.hidden = !nodi.length;
    const n = ['circ', 'quart', 'upl', 'strada', 'ciclo', 'barr', 'senso', 'verso', 'classe', 'tipo'].filter(d => s[d]).length;
    $('n-filtri').textContent = n; $('n-filtri').hidden = !n;
  }

  function aggiorna() { segnaX();
    chips();
    for (const liv of ['circ', 'quart', 'upl', 'strada', 'ciclo', 'barr', 'senso']) {
      const { input } = combo[liv];
      if (document.activeElement !== input) input.value = nomeScelto(liv);
      input.classList.toggle('attivo', !!filtri.stato[liv]);
    }
    const n = Object.fromEntries([...filtri.opzioni('classe'), ...filtri.opzioni('tipo'), ...filtri.opzioni('verso')].map(o => [o.id, o.n]));
    for (const b of voci) {
      const [dim, val] = dimVoce(b), on = filtri.stato[dim] === val;
      b.setAttribute('aria-pressed', String(on));
      b.querySelector('small').textContent = fmt(n[val] ?? 0);
      b.disabled = !on && !n[val];
    }
    const attivi = Object.entries(filtri.stato).some(([k, v]) => v && k !== 'via');
    $('azzera').hidden = !(attivi || filtri.stato.via);
    onCambio();
  }
  aggiorna();
  return { aggiorna, azzera: azzeraRicerca };
}
