// Tab «Raggio a piedi» del pannello destro: clic su un punto e le strade raggiungibili a piedi entro il budget si colorano per minuti.
// Il calcolo (js/raggio.js) gira nel browser sul grafo di data/router_rete.json; lo stato sta nell'indirizzo (#raggio/lat,lon/t=15/v=1.4/stairs=1/p=medio).
import { creaGrafo, nodoVicino } from './percorso.js';
import { raggio, PROFILI } from './raggio.js';
import { geoRaggio, SCALE_RAGGIO, SCALA_PREDEFINITA } from './mappa_raggio.js';

const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
// Omino stile Pegman di Google Earth, i piedi in basso al centro.
export const OMINO = '<svg viewBox="0 0 26 40" width="26" height="40" aria-hidden="true" focusable="false"><g fill="#f4a21c" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"><circle cx="13" cy="6.5" r="5"/><path d="M13 13c-3 0-5.6 1.3-6.6 3.6L4.6 22.4a1.7 1.7 0 0 0 3.2 1l1.5-4.4.4 5.4-1.9 11.8a1.9 1.9 0 0 0 3.7.5L13 28.2l2.5 8.5a1.9 1.9 0 0 0 3.7-.5l-1.9-11.8.4-5.4 1.5 4.4a1.7 1.7 0 0 0 3.2-1l-1.8-5.8C18.600 14.300 16 13 13 13z"/></g></svg>';
const BUDGET = [1, 30], VEL = [0.8, 1.8];

// Stato ⇄ indirizzo (funzioni pure, testate). Sta nei parametri di query: l'hash è già della mappa (posizione e zoom).
export function scriviLink(s) {
  if (!s.origine) return '';
  return `?raggio=${s.origine.lat.toFixed(5)},${s.origine.lon.toFixed(5)}&t=${s.budget}&v=${s.v}&stairs=${s.scale ? 1 : 0}&p=${s.profilo}`;
}
export function leggiLink(search) {
  const q = new URLSearchParams(search || ''), m = /^(-?\d+\.?\d*),(-?\d+\.?\d*)$/.exec(q.get('raggio') || '');
  if (!m) return null;
  const budget = Math.min(BUDGET[1], Math.max(BUDGET[0], Math.round(+q.get('t')) || 15)), v = Math.min(VEL[1], Math.max(VEL[0], +q.get('v') || 1.4)), p = q.get('p');
  return { lat: +m[1], lon: +m[2], budget, v, scale: q.get('stairs') !== '0', profilo: p === 'custom' || PROFILI[p] ? p : 'medio' };
}
const CHIAVE_SCALA = 'analisi-strade-raggio-scala-2';
function leggiScala() { try { const k = localStorage.getItem(CHIAVE_SCALA); return SCALE_RAGGIO[k] ? k : SCALA_PREDEFINITA; } catch { return SCALA_PREDEFINITA; } }
const conLink = q => location.pathname + q + location.hash;

export function creaTabRaggio(host, { base = '', onMappa, onAttesa, onAdatta, onRilascia, onColori, iniziale } = {}) {
  const s = { profilo: 'medio', budget: 15, v: 1.4, scale: true, salite: true, semafori: true, origine: null, avviso: '', scala: leggiScala() };
  let grafo = null, semafori = null, caricamento = null, ris = null, ui = null, daHash = iniziale || leggiLink(location.search);

  async function carica() {
    if (grafo) return grafo;
    caricamento ||= fetch(`${base}data/router_rete.json`).then(r => r.json()).then(d => { semafori = Array.isArray(d.semafori) ? new Set(d.semafori) : null; return (grafo = creaGrafo(d)); });
    return caricamento;
  }

  function calcola(adatta) {
    if (!grafo || !s.origine) { ris = null; onMappa?.({ fc: null, origine: null }); return; }
    const t0 = performance.now();
    const r = raggio(grafo, s.origine.nodo, { budget_s: s.budget * 60, v: s.v, scale: s.scale, salite: s.salite, semafori: s.semafori ? semafori : null });
    const ms = performance.now() - t0;
    const metri = r.archi.reduce((t, [k]) => t + grafo.archi[k][2], 0);
    ris = { n: r.nodiRaggiunti, ms, metri, vuoto: r.archi.length === 0 };
    const fc = geoRaggio(grafo, r.archi, s.budget * 60);
    onMappa?.({ fc, origine: [s.origine.lon, s.origine.lat] });
    if (adatta && !ris.vuoto) onAdatta?.(fc);
    history.replaceState(null, '', conLink(scriviLink(s)));
  }

  // Un clic in mappa: aggancia l'incrocio più vicino e calcola.
  function clic(ll) {
    if (!grafo) return;
    const v = nodoVicino(grafo, ll.lng, ll.lat);
    if (!v) { s.avviso = 'Nessun incrocio entro 300 m: tocca più vicino a una strada.'; aggiorna(); return; }
    s.avviso = '';
    s.origine = { nodo: v.nodo, lon: grafo.nodi[2 * v.nodo], lat: grafo.nodi[2 * v.nodo + 1] };
    calcola(false); aggiorna();
  }

  // Il punto è stato trascinato: riaggancia l'incrocio più vicino e ricalcola (fuori rete non si muove).
  function sposta(ll, finale) {
    if (!grafo) return;
    const v = nodoVicino(grafo, ll.lng, ll.lat);
    if (!v) { if (finale) calcola(false); return; }          // lasciato fuori rete: il punto torna sull'ultimo incrocio
    if (v.nodo === s.origine?.nodo && !finale) return;
    s.avviso = '';
    s.origine = { nodo: v.nodo, lon: grafo.nodi[2 * v.nodo], lat: grafo.nodi[2 * v.nodo + 1] };
    calcola(false); aggiorna();
  }

  // Omino da trascinare sulla mappa (come il Pegman di Google Earth): al rilascio sopra la mappa diventa il punto di partenza.
  function costruisciOmino() {
    const box = el('div', 'rag-omino'), b = el('button', 'rag-omino-b'); b.type = 'button';
    b.setAttribute('aria-label', 'Omino: trascinalo sulla mappa per scegliere il punto di partenza');
    b.innerHTML = OMINO;
    box.append(b, el('p', 'rag-omino-t', 'Trascina l’omino sulla mappa per scegliere da dove partire.'));
    let fantasma = null;
    const muovi = e => { if (fantasma) { fantasma.style.left = `${e.clientX}px`; fantasma.style.top = `${e.clientY}px`; } };
    b.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); b.setPointerCapture(e.pointerId);
      fantasma = el('div', 'rag-omino-fantasma'); fantasma.innerHTML = OMINO; document.body.append(fantasma); muovi(e);
      box.classList.add('rag-omino-preso');
    });
    b.addEventListener('pointermove', muovi);
    const fine = (e, annulla) => {
      if (!fantasma) return;
      fantasma.remove(); fantasma = null; box.classList.remove('rag-omino-preso');
      if (!annulla) onRilascia?.(e.clientX, e.clientY);
    };
    b.addEventListener('pointerup', e => fine(e, false));
    b.addEventListener('pointercancel', e => fine(e, true));
    return box;
  }

  function costruisci() {
    const chip = el('div', 'acc-gruppo rag-profili'), bt = {};
    for (const [id, p] of [...Object.entries(PROFILI), ['custom', { nome: 'Personalizzato' }]]) {
      const b = el('button', 'acc-opz', p.nome); b.type = 'button';
      b.addEventListener('click', () => {
        s.profilo = id;
        if (PROFILI[id]) { s.v = PROFILI[id].v; s.scale = PROFILI[id].scale; }
        calcola(false); aggiorna();
      });
      bt[id] = b; chip.append(b);
    }
    const riga = el('p', 'rag-riga'), nota = el('p', 'misura-nota');
    const slider = (id, testo, [mn, mx], step, get, set) => {
      const lab = el('label', 'perc-lim', `${testo} `), val = el('b'); lab.htmlFor = id; lab.append(val);
      const sl = el('input'); sl.type = 'range'; sl.id = id; sl.min = mn; sl.max = mx; sl.step = step;
      sl.addEventListener('input', () => { set(+sl.value); calcola(false); aggiorna(); });
      return { lab, sl, val, get };
    };
    const sb = slider('rag-budget', 'Tempo a disposizione', BUDGET, 1, () => s.budget, v => { s.budget = v; });
    const sv = slider('rag-vel', 'Velocità', VEL, 0.1, () => s.v, v => { s.v = Math.round(v * 10) / 10; s.profilo = 'custom'; });
    const casella = (testo, chiave, attiva = () => true) => {
      const lab = el('label', 'interr rag-spunta'), c = el('input'); c.type = 'checkbox'; c.setAttribute('role', 'switch');
      c.addEventListener('change', () => { s[chiave] = c.checked; if (chiave === 'scale') s.profilo = 'custom'; calcola(false); aggiorna(); });
      const sw = el('i', 'sw'); sw.setAttribute('aria-hidden', 'true'); lab.append(el('span', '', testo), c, sw); return { lab, c, chiave, attiva };
    };
    const cs = [casella('Consenti le scale', 'scale'), casella('Le salite rallentano', 'salite'), casella('Attendi ai semafori', 'semafori')];
    const leg = el('div', 'rag-legenda'), barra = el('div', 'rag-barra'), et = el('div', 'rag-et');
    const e0 = el('span'), e1 = el('span'), e2 = el('span'); et.append(e0, e1, e2); leg.append(barra, et);
    const scale = el('div', 'acc-gruppo rag-scale'), bs = {};
    scale.setAttribute('role', 'group'); scale.setAttribute('aria-label', 'Scala colore');
    for (const [id, sc] of Object.entries(SCALE_RAGGIO)) {
      const b = el('button', 'acc-opz rag-scala'); b.type = 'button'; b.title = sc.nome; b.setAttribute('aria-label', `Scala ${sc.nome}`);
      b.style.setProperty('--grad', `linear-gradient(90deg, ${sc.colori.join(',')})`);
      b.addEventListener('click', () => { s.scala = id; try { localStorage.setItem(CHIAVE_SCALA, id); } catch {} aggiorna(); });
      bs[id] = b; scale.append(b);
    }
    const avviso = el('p', 'acc-guida'), stato = el('p', 'misura-nota');
    const omino = costruisciOmino();
    host.replaceChildren(
      omino,
      el('p', 'nota-c', 'Le strade colorate sono quelle che raggiungi a piedi nel tempo scelto, dal più vicino (chiaro) al più lontano (scuro). In alternativa all’omino, tocca un punto della mappa.'),
      chip, sb.lab, sb.sl, sv.lab, sv.sl, ...cs.map(c => c.lab), riga, avviso, el('p', 'perc-lim', 'Scala colore'), scale, leg, stato, nota,
      el('p', 'misura-nota', 'Modello di Tobler sulle pendenze del DTM 5 m, scale e semafori da OpenStreetMap. Le velocità dei profili sono preset editoriali nell’intervallo 0,8–1,8 m/s (Giannoulaki e Christoforou, 2024), non misure. *Carrozzina: solo strade senza scale; cordoli, fondo e larghezza non sono modellati. Non conosce marciapiedi, attraversamenti o lavori in corso. Verifica sempre sul posto.'));
    ui = { bs, barra, bt, sb, sv, cs, e0, e1, e2, avviso, stato, riga, nota, leg };
  }

  function aggiorna() {
    if (!ui) return;
    const col = SCALE_RAGGIO[s.scala].colori;
    ui.barra.style.background = `linear-gradient(90deg, ${col.join(',')})`; onColori?.(col);
    for (const [id, b] of Object.entries(ui.bs)) b.setAttribute('aria-pressed', String(s.scala === id));
    for (const [id, b] of Object.entries(ui.bt)) b.setAttribute('aria-pressed', String(s.profilo === id));
    for (const x of [ui.sb, ui.sv]) { x.sl.value = x.get(); x.val.textContent = x === ui.sb ? `${s.budget} min` : `${num(s.v)} m/s (${num(s.v * 3.6)} km/h)`; }
    for (const x of ui.cs) {
      x.c.checked = !!s[x.chiave];
      if (x.chiave === 'semafori') { x.c.disabled = !semafori; ui.nota.textContent = semafori ? '' : 'Semafori non disponibili nei dati: il tempo non include le attese.'; }
    }
    ui.riga.textContent = s.profilo === 'custom' ? `Personalizzato: ${num(s.v)} m/s, ${s.scale ? 'scale ok' : 'senza scale'}` : `${PROFILI[s.profilo].nome}: ${num(s.v)} m/s, ${s.scale ? 'scale ok' : 'senza scale'}`;
    ui.avviso.hidden = !(s.avviso || (ris && ris.vuoto));
    ui.avviso.textContent = s.avviso || 'Da qui non si va da nessuna parte con queste impostazioni (ad esempio solo scale con le scale escluse): prova un altro punto.';
    ui.leg.hidden = !ris || ris.vuoto;
    ui.e0.textContent = '0 min'; ui.e1.textContent = `${num(s.budget / 2)} min`; ui.e2.textContent = `${s.budget} min`;
    ui.stato.textContent = ris ? `Raggiunti ${ris.n.toLocaleString('it-IT')} incroci e ${num(ris.metri / 1000)} km di strade, calcolati in ${Math.max(1, Math.round(ris.ms))} ms.` : (s.origine ? '' : 'Scegli il punto di partenza sulla mappa.');
  }

  return {
    async mostra() {
      if (!ui) { costruisci(); aggiorna(); }
      onAttesa?.(true);
      try { await carica(); } catch { caricamento = null; host.replaceChildren(el('p', 'misura-nota', 'Rete non disponibile.')); ui = null; return; }
      if (daHash) {          // stato letto dall'indirizzo, una volta sola
        const v = nodoVicino(grafo, daHash.lon, daHash.lat);
        Object.assign(s, { budget: daHash.budget, v: daHash.v, scale: daHash.scale, profilo: daHash.profilo });
        if (v) s.origine = { nodo: v.nodo, lon: grafo.nodi[2 * v.nodo], lat: grafo.nodi[2 * v.nodo + 1] };
        daHash = null;
      }
      calcola(true); aggiorna();
    },
    nascondi() { onAttesa?.(false); if (new URLSearchParams(location.search).has('raggio')) history.replaceState(null, '', conLink('')); },
    // stato per il link di condivisione (null se non c'è un punto di partenza)
    stato() { return s.origine ? { c: [+s.origine.lon.toFixed(5), +s.origine.lat.toFixed(5)], t: s.budget, v: s.v, s: s.scale ? 1 : 0, p: s.profilo } : null; },
    clic, sposta,
  };
}
