// Tab «Raggio a piedi» del pannello destro: clic su un punto e le strade raggiungibili a piedi entro il budget si colorano per minuti.
// Il calcolo (js/raggio.js) gira nel browser sul grafo di data/router_rete.json; lo stato sta nell'indirizzo (#raggio/lat,lon/t=15/v=1.4/stairs=1/p=medio).
import { creaGrafo, nodoVicino } from './percorso.js';
import { raggio, PROFILI } from './raggio.js?v=3';
import { leggiCivici } from './civici.js';
import { conIcona } from './icone.js?v=1';
import { geoRaggio, SCALE_RAGGIO, SCALA_PREDEFINITA, COLORI_ANDATA_RITORNO, classeAR } from './mappa_raggio.js?v=12';

const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const ICONE = {
  lento: '<circle cx="10" cy="4.5" r="1.7"/><path d="M10 8v7M10 15l-2 5M10 15l2 5M10 10.5l4 1.5M14 12v8"/>',
  medio: '<circle cx="12" cy="4.5" r="1.7"/><path d="M12 8v6M12 10l-3 3M12 10l3 3M12 14l-3 6M12 14l3 6"/>',
  svelto: '<circle cx="14.5" cy="4.5" r="1.7"/><path d="M13.5 8l-2.5 6M12.500 10l4-1.500M12 10.500l-4 .5M11 14l4.500 2.500-2 3.500M11 14l-3.500 4-3-1"/>',
};
const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
// Omino stile Pegman di Google Earth, i piedi in basso al centro.
export const OMINO = '<svg viewBox="0 0 26 40" width="26" height="40" aria-hidden="true" focusable="false"><g fill="#f4a21c" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"><circle cx="13" cy="6.5" r="5"/><path d="M13 13c-3 0-5.6 1.3-6.6 3.6L4.6 22.4a1.7 1.7 0 0 0 3.2 1l1.5-4.4.4 5.4-1.9 11.8a1.9 1.9 0 0 0 3.7.5L13 28.2l2.5 8.5a1.9 1.9 0 0 0 3.7-.5l-1.9-11.8.4-5.4 1.5 4.4a1.7 1.7 0 0 0 3.2-1l-1.8-5.8C18.600 14.300 16 13 13 13z"/></g></svg>';
const NOME_MEZZO = { bici: 'in bici', ebike: 'in e-bike' };
const BUDGET = [1, 30], VEL = [0.8, 1.8];

// Stato ⇄ indirizzo (funzioni pure, testate). Sta nei parametri di query: l'hash è già della mappa (posizione e zoom).
export function scriviLink(s) {
  if (!s.origine) return '';
  return `?raggio=${s.origine.lat.toFixed(5)},${s.origine.lon.toFixed(5)}&t=${s.budget}&v=${s.v}&stairs=${s.scale ? 1 : 0}&p=${s.profilo}${s.ar ? '&ar=1' : ''}`;
}
export function leggiLink(search) {
  const q = new URLSearchParams(search || ''), m = /^(-?\d+\.?\d*),(-?\d+\.?\d*)$/.exec(q.get('raggio') || '');
  if (!m) return null;
  const budget = Math.min(BUDGET[1], Math.max(BUDGET[0], Math.round(+q.get('t')) || 15)), v = Math.min(VEL[1], Math.max(VEL[0], +q.get('v') || 1.4)), p = q.get('p');
  return { lat: +m[1], lon: +m[2], budget, v, scale: q.get('stairs') !== '0', profilo: p === 'custom' || PROFILI[p] ? p : 'medio', ...(q.get('ar') === '1' && { ar: true }) };
}
const CHIAVE_SCALA = 'analisi-strade-raggio-scala-2';
function leggiScala() { try { const k = localStorage.getItem(CHIAVE_SCALA); return SCALE_RAGGIO[k] ? k : SCALA_PREDEFINITA; } catch { return SCALA_PREDEFINITA; } }
const conLink = q => location.pathname + q + location.hash;

export function creaTabRaggio(host, { base = '', territori, onMappa, onAttesa, onAdatta, onRilascia, onColori, iniziale, tabella, onElenco, infoVia } = {}) {
  const s = { profilo: 'medio', budget: 15, v: 1.4, scale: true, salite: true, semafori: true, origine: null, avviso: '', scala: leggiScala(), ar: false };
  const mezzoDi = () => PROFILI[s.profilo]?.mezzo || null;   // 'bici' | 'ebike' | null (a piedi)
  let tempiR = null;                                         // tempi di ritorno (andata/ritorno), come tempiN
  let grafo = null, semafori = null, tempiN = null, distN = null, poligoni = null, griglia = null, civiciDati = null, civiciCaricati = false, caricamento = null, ris = null, vie = [], tutte = false, attivo = false, timer = 0, ui = null, daHash = iniziale || leggiLink(location.search);

  async function carica() {
    if (grafo) return grafo;
    caricamento ||= fetch(`${base}data/router_rete.json?v=3`).then(r => r.json()).then(d => { semafori = Array.isArray(d.semafori) ? new Set(d.semafori) : null; return (grafo = Object.assign(creaGrafo(d), { nomi: d.nomi, nome_arco: d.nome_arco, vie_id: d.vie_id, via_arco: d.via_arco })); });
    return caricamento;
  }

  function calcola(adatta) {
    if (!grafo || !s.origine) { ris = null; vie = []; tempiN = distN = null; onMappa?.({ fc: null, origine: null }); return; }
    const t0 = performance.now();
    const opz = { budget_s: s.budget * 60, v: s.v, scale: s.scale, salite: s.salite, semafori: s.semafori ? semafori : null, mezzo: mezzoDi() };
    const r = raggio(grafo, s.origine.nodo, opz);
    tempiR = s.ar ? raggio(grafo, s.origine.nodo, { ...opz, budget_s: opz.budget_s * 3, inverso: true }).tempi : null;   // il ritorno può costare molto di più: budget largo
    const ms = performance.now() - t0;
    tempiN = r.tempi; distN = r.dist;
    const metri = r.archi.reduce((t, [k]) => t + grafo.archi[k][2], 0);
    ris = { n: r.nodiRaggiunti, ms, metri, vuoto: r.archi.length === 0 };
    // Strade raggiunte: archi raggruppati per nome (le senza nome insieme), con metri e minuti del primo/ultimo tratto raggiunto.
    const per = new Map(), lim = s.budget * 60;
    for (const [k, tu, tv] of r.archi) {
      const i = grafo.nomi ? grafo.nome_arco[k] : -1, iv = grafo.via_arco ? grafo.via_arco[k] : -1, id = iv >= 0 ? grafo.vie_id[iv] : null, chiave = id ?? `n${i}`, a = grafo.archi[k], t0 = Math.min(tu, tv), t1 = Math.min(lim, Math.max(tu === Infinity ? 0 : tu, tv === Infinity ? 0 : tv));
      const v = per.get(chiave) || per.set(chiave, { id, info: id ? infoVia?.(id) : null, nome: i >= 0 ? grafo.nomi[i] : (id ? null : 'Strade non in catalogo'), m: 0, t0: Infinity, t1: 0, qmin: Infinity, qmax: -Infinity, sal: 0, dis: 0, dq: 0, mq: 0, pmax: 0, sin: 0, ms: 0, ks: [], terr: undefined }).get(chiave);
      v.m += a[2]; v.t0 = Math.min(v.t0, t0); v.t1 = Math.max(v.t1, t1); v.ks.push(k); v.pmax = Math.max(v.pmax, a[5] ?? 0);
      if (a[3] != null && a[4] != null) {
        const da = tu <= tv ? 0 : 1, dq = a[4 - da] - a[3 + da];     // verso di marcia: dal nodo raggiunto per primo
        v.qmin = Math.min(v.qmin, a[3], a[4]); v.qmax = Math.max(v.qmax, a[3], a[4]);
        if (dq > 0) v.sal += dq; else v.dis -= dq;
        v.dq += Math.abs(dq); v.mq += a[2];
      }
      const f = grafo.geom[k], ch = Math.hypot((f[f.length - 2] - f[0]) * 80000, (f[f.length - 1] - f[1]) * 111000);   // corda tra gli estremi, in m a Palermo
      if (ch > 5 && a[2] > 0) { v.sin += a[2] * Math.max(1, a[2] / ch); v.ms += a[2]; }
    }
    vie = [...per.values()].sort((x, y) => x.t0 - y.t0 || y.m - x.m); tutte = false;
    const medio = (t, a) => { const x = t[a[0]], y = t[a[1]]; return Number.isFinite(x) && Number.isFinite(y) ? (x + y) / 2 : Math.min(x, y); };
    const fc = geoRaggio(grafo, r.archi, s.budget * 60, tempiR && ((k, tu, tv) => {
      const ta = Number.isFinite(tu) && Number.isFinite(tv) ? (tu + tv) / 2 : Math.min(tu, tv), tr = medio(tempiR, grafo.archi[k]);
      return classeAR(Number.isFinite(tr) ? (tr - ta) / 60 : Infinity);
    }));
    onMappa?.({ fc, origine: [s.origine.lon, s.origine.lat] });
    if (adatta && !ris.vuoto) onAdatta?.(fc);
    history.replaceState(null, '', conLink(scriviLink(s)));
  }

  // Territorio (UPL, quartiere, circoscrizione) del punto: point-in-polygon sui poligoni di data/territori.geojson, costruiti al primo uso.
  function territorioDi(ll) {
    if (!poligoni) poligoni = (territori?.() || []).map(f => ({ l: f.properties.livello, n: f.properties.nome, p: f.geometry.coordinates }));
    const inAnello = a => { let d = false; for (let j = 0, k = a.length - 1; j < a.length; k = j++) { const [xi, yi] = a[j], [xk, yk] = a[k]; if ((yi > ll.lat) !== (yk > ll.lat) && ll.lng < (xk - xi) * (ll.lat - yi) / (yk - yi) + xi) d = !d; } return d; };
    const dentro = anelli => inAnello(anelli[0]) && !anelli.slice(1).some(inAnello);
    const trova = l => poligoni.find(q => q.l === l && dentro(q.p))?.n;
    return { upl: trova('upl'), quart: trova('quart'), circ: trova('circ') };
  }
  // Civico ANNCSU più vicino al punto (entro 30 m): il file (~5,5 MB) si scarica al primo tooltip e si indicizza in una griglia di ~45 m.
  const CELLA = 0.0004, MAX_CIVICO_M = 30;
  function civicoVicino(ll) {
    if (!civiciCaricati) { civiciCaricati = true; leggiCivici().then(d => { civiciDati = d; griglia = new Map(); d.civici.forEach((c, i) => { const key = `${Math.floor(c[0] / CELLA)},${Math.floor(c[1] / CELLA)}`; (griglia.get(key) || griglia.set(key, []).get(key)).push(i); }); }).catch(() => {}); }
    if (!griglia) return null;
    const kx = Math.cos(ll.lat * Math.PI / 180) * 111320, ky = 110540, cx = Math.floor(ll.lng / CELLA), cy = Math.floor(ll.lat / CELLA);
    let best = null, bd = MAX_CIVICO_M;
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const n of griglia.get(`${i},${j}`) || []) {
      const c = civiciDati.civici[n], d = Math.hypot((c[0] - ll.lng) * kx, (c[1] - ll.lat) * ky);
      if (d < bd) { bd = d; best = c; }
    }
    return best ? `${civiciDati.vie[best[3]]} ${best[2]}` : null;
  }
  const luogoDi = t => [t.upl, t.quart && t.quart !== t.upl ? t.quart : null].filter(Boolean).join(' · ') || (t.circ ? `Circoscrizione ${t.circ}` : 'Fuori dai territori');
  const luogoTab = t => [t.circ ? `Circ. ${t.circ}` : null, t.quart, t.upl && t.upl !== t.quart ? t.upl : null].filter(Boolean).join(' · ') || 'Fuori dai territori';
  const altimetria = v => v.qmax < v.qmin ? '—' : `${num(v.qmin, 0)}–${num(v.qmax, 0)} m · +${num(v.sal, 0)} −${num(v.dis, 0)} m`;
  const forma = v => `${v.mq ? `media ${num(v.dq / v.mq * 100)}%` : 'media —'} · max ${num(v.pmax, 0)}%${v.ms ? ` · sin. ${num(v.sin / v.ms, 2)}` : ''}`;
  // Territorio della via: punto centrale di un arco raggiunto (campione), calcolato solo per le righe mostrate.
  function territorioVia(v) {
    if (v.terr === undefined) { const f = grafo.geom[v.ks[v.ks.length >> 1]], i = (f.length >> 2) * 2; v.terrO = territorioDi({ lng: f[i], lat: f[i + 1] }); v.terr = luogoTab(v.terrO); }
    return v.terr;
  }
  // Tooltip sull'arco `k` toccato in `ll`: via, territorio, distanza e tempo dall'origine (stimati con la quota di arco percorsa dall'estremo raggiunto per primo).
  function descrivi(k, ll) {
    if (!grafo || !tempiN || !s.origine) return null;
    const a = grafo.archi[k], f = grafo.geom[k], tu = tempiN[a[0]], tv = tempiN[a[1]];
    if (tu === Infinity && tv === Infinity) return null;
    const da = tu <= tv ? 0 : 1, nodo = a[da], coords = [];
    for (let i = 0; i < f.length; i += 2) coords.push([f[i], f[i + 1]]);
    if (da) coords.reverse();
    const kx = Math.cos(ll.lat * Math.PI / 180) * 111320, ky = 110540;
    let tot = 0, prima = 0, minimo = Infinity;       // frazione di lunghezza dal nodo di ingresso al punto più vicino al cursore
    for (let i = 1; i < coords.length; i++) {
      const ax = (coords[i - 1][0] - ll.lng) * kx, ay = (coords[i - 1][1] - ll.lat) * ky, bx = (coords[i][0] - ll.lng) * kx, by = (coords[i][1] - ll.lat) * ky;
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), u = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (L * L))) : 0, d = Math.hypot(ax + u * dx, ay + u * dy);
      if (d < minimo) { minimo = d; prima = tot + u * L; }
      tot += L;
    }
    const fr = tot ? prima / tot : 0, lung = a[2] || 0, altro = tempiN[a[1 - da]];
    const m = distN[nodo] + fr * lung, sec = Math.min(s.budget * 60, tempiN[nodo] + fr * (altro !== Infinity ? altro - tempiN[nodo] : lung / s.v));
    const nome = grafo.nomi && grafo.nome_arco[k] >= 0 ? grafo.nomi[grafo.nome_arco[k]] : null, t = territorioDi(ll);
    const righe = [luogoDi(t), `${num(m / 1000, m < 1000 ? 2 : 1)} km dal punto di partenza`, `${Math.max(1, Math.round(sec / 60))} min ${NOME_MEZZO[mezzoDi()] || 'a piedi'}${tempiR && Number.isFinite(tempiR[nodo]) ? ` · ritorno ${Math.max(1, Math.round(tempiR[nodo] / 60))} min` : ''}`], civ = civicoVicino(ll);
    if (civ) righe.push(`Civico vicino: ${civ}`);
    return { titolo: nome || 'Strada senza nome', righe };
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
      const b = conIcona(el('button', 'acc-opz', p.nome), { medio: 'piedi', bambino: 'bambino', borse: 'borse', anziano: 'anziano', carrozzina: 'carrozzina', bici: 'bici', ebike: 'ebike', custom: 'custom' }[id]); b.type = 'button';
      b.addEventListener('click', () => {
        s.profilo = id;
        if (PROFILI[id]) { s.v = PROFILI[id].v; s.scale = PROFILI[id].scale; }
        calcola(false); aggiorna();
      });
      bt[id] = b; chip.append(b);
    }
    const riga = el('p', 'rag-riga'), nota = el('p', 'misura-nota');
    const slider = (id, testo, icona, [mn, mx], step, get, set, tacche = []) => {
      const lab = el('label', 'perc-lim'), nome = el('span', 'rag-et-slider'), val = el('b'); lab.htmlFor = id;
      nome.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icona}</svg>`);
      nome.append(testo); lab.append(nome, val);
      const sl = el('input'); sl.type = 'range'; sl.id = id; sl.min = mn; sl.max = mx; sl.step = step;
      const box = el('div', 'rag-cur'), tip = el('output', 'rag-tip'); tip.setAttribute('aria-hidden', 'true'); box.append(sl, tip);
      sl.addEventListener('pointerdown', () => { box.classList.add('att'); const f = () => { box.classList.remove('att'); removeEventListener('pointerup', f); removeEventListener('pointercancel', f); }; addEventListener('pointerup', f); addEventListener('pointercancel', f); });
      sl.addEventListener('input', () => { set(+sl.value); calcola(false); aggiorna(); });
      const ta = el('div', 'rag-tacche'); ta.setAttribute('aria-hidden', 'true');
      for (const [v, t, solo] of tacche) {
        const p = (v - mn) / (mx - mn), i = el('span'); i.style.left = `calc(${p * 100}% + ${(0.5 - p).toFixed(3)} * var(--th))`; i.textContent = t;
        if (p < 0.04) i.className = 'ini'; else if (p > 0.96) i.className = 'fin';
        i.dataset.v = v; if (solo) { i.dataset.t = t; i.textContent = ''; i.classList.add('solo'); }
        ta.append(i);
      }
      return { lab, nome, sl, box, tip, mn, mx, ta, val, get };
    };
    const sb = slider('rag-budget', 'Durata massima del percorso', '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>', BUDGET, 1, () => s.budget, v => { s.budget = v; }, [[1, '1'], [5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']]);
    const sv = slider('rag-vel', 'Velocità a piedi', '<path d="M4.5 17.5a8.5 8.5 0 1 1 15 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14" r="1.2"/>', VEL, 0.1, () => s.v, v => { s.v = Math.round(v * 10) / 10; s.profilo = 'custom'; }, [[0.8, '0,8'], [0.9, 'Anziano'], [1.1, 'Bambino · Incinta', 1], [1.2, 'Carrozzina', 1], [1.4, 'Medio'], [1.8, 'Svelto']]);
    const ctx = el('p', 'rag-ctx'), ctxT = el('span'), rst = el('button', 'rag-reset'); rst.type = 'button'; rst.textContent = '↺'; rst.title = rst.ariaLabel = 'Ripristina i valori predefiniti';
    ctx.append(ctxT, rst);
    rst.addEventListener('click', () => { Object.assign(s, { profilo: 'medio', budget: 15, v: PROFILI.medio.v, scale: true, salite: true, semafori: true, ar: false }); calcola(false); aggiorna(); });
    const casella = (testo, chiave, attiva = () => true) => {
      const lab = el('label', 'interr rag-spunta'), c = el('input'); c.type = 'checkbox'; c.setAttribute('role', 'switch');
      c.addEventListener('change', () => { s[chiave] = c.checked; if (chiave === 'scale') s.profilo = 'custom'; if (chiave === 'ar' && !s.origine) { /* niente da ricalcolare */ } calcola(false); aggiorna(); });
      const sw = el('i', 'sw'); sw.setAttribute('aria-hidden', 'true'); lab.append(el('span', '', testo), c, sw); return { lab, c, chiave, attiva };
    };
    const cs = [casella('Consenti le scale', 'scale'), casella('Le salite rallentano', 'salite'), casella('Attendi ai semafori', 'semafori'), casella('Andata e ritorno', 'ar')];
    cs[3].lab.title = 'Colora le strade per la differenza tra il tempo di ritorno e quello di andata (blu: si torna prima, rosso: si torna dopo)';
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
    const avviso = el('p', 'acc-guida'), stato = el('p', 'misura-nota'), intro = el('p', 'nota-c');
    const omino = costruisciOmino();
    host.replaceChildren(
      omino,
      intro,
      chip, sb.lab, sb.box, sb.ta, sv.lab, sv.box, sv.ta, ctx, ...cs.map(c => c.lab), riga, avviso, el('p', 'perc-lim', 'Scala colore'), scale, leg, stato, nota,
      el('p', 'misura-nota', 'Modello di Tobler sulle pendenze del DTM 5 m, scale e semafori da OpenStreetMap. Le velocità dei profili sono preset editoriali nell’intervallo 0,8–1,8 m/s (Giannoulaki e Christoforou, 2024), non misure. *Carrozzina: solo strade senza scale; cordoli, fondo e larghezza non sono modellati. Non conosce marciapiedi, attraversamenti o lavori in corso. Verifica sempre sul posto.'));
    ui = { intro, ctxT, rst, bs, barra, bt, sb, sv, cs, e0, e1, e2, avviso, stato, riga, nota, leg };
  }

  const nomeVia = v => v.nome || v.info?.nome || (v.info?.categoria === 'sentiero' ? 'Sentiero senza nome' : 'Strada senza nome');
  const terrOggetto = v => { territorioVia(v); return v.terrO; };

  // Download di tutte le strade raggiunte (non solo le righe mostrate): CSV (UTF-8 con BOM, virgola, punto decimale) o JSON con i parametri del calcolo.
  function scarica(formato) {
    const og = s.origine, t = territorioDi({ lat: og.lat, lng: og.lon });
    const r1 = (x, d = 1) => (x == null || !isFinite(x) ? null : +x.toFixed(d));
    const righe = vie.map(v => {
      const to = terrOggetto(v);
      return { id_via: v.id, via: nomeVia(v), tipo_di_strada: v.info?.tipo ?? null, fondo: v.info?.fondo ?? null, tratto_m: r1(v.m, 0), da_min: Math.floor(v.t0 / 60), a_min: Math.max(Math.floor(v.t0 / 60) + 1, Math.ceil(v.t1 / 60)),
        quota_min_m: v.qmax < v.qmin ? null : r1(v.qmin), quota_max_m: v.qmax < v.qmin ? null : r1(v.qmax), salita_m: v.qmax < v.qmin ? null : r1(v.sal), discesa_m: v.qmax < v.qmin ? null : r1(v.dis),
        pendenza_media_pct: v.mq ? r1(v.dq / v.mq * 100) : null, pendenza_max_pct: r1(v.pmax), sinuosita: v.ms ? r1(v.sin / v.ms, 2) : null,
        circoscrizione: to.circ ?? null, quartiere: to.quart ?? null, upl: to.upl ?? null };
    });
    const nome = `dove-arrivo-${s.budget}min-${og.lat.toFixed(4)}_${og.lon.toFixed(4)}`;
    let blob;
    if (formato === 'json') {
      blob = new Blob([JSON.stringify({ partenza: { lat: +og.lat.toFixed(6), lon: +og.lon.toFixed(6), circoscrizione: t.circ ?? null, quartiere: t.quart ?? null, upl: t.upl ?? null }, durata_min: s.budget, velocita_ms: s.v, profilo: s.profilo, scale: s.scale, salite_rallentano: s.salite, semafori: s.semafori, note: 'Valori calcolati solo sui tratti raggiunti, non sull’intera via. Sinuosità: media pesata sulla lunghezza dei singoli archi. Fonti: OpenStreetMap (ODbL), DTM 5 m, ISTAT.', strade: righe }, null, 1)], { type: 'application/json' });
    } else {
      const cols = Object.keys(righe[0]), cella = x => { if (x == null) return ''; const t = String(x); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
      blob = new Blob(['\ufeff' + [cols.join(','), ...righe.map(r => cols.map(c => cella(r[c])).join(','))].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    }
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = `${nome}.${formato}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Tabella delle strade raggiunte, ridisegnata a fine trascinamento (a ogni passo dell'omino sarebbe sprecato).
  function scriviElenco() {
    const box = tabella; if (!box) return;
    box.replaceChildren(); box.hidden = true;
    const c = attivo && ris && !ris.vuoto && vie.length > 0; onElenco?.(!!c);
    if (!c) return;
    box.hidden = false;
    const visibili = tutte ? vie : vie.slice(0, 200);
    const testa = el('div', 'rag-elenco-testa'); testa.append(el('h3', 'rag-elenco-t', `Strade raggiunte in ${s.budget} min: ${vie.length.toLocaleString('it-IT')}, ${num(ris.metri / 1000)} km`));
    const dl = (testo, f) => { const b = conIcona(el('button', 'acc-opz rag-scarica', testo), 'scarica'); b.type = 'button'; b.title = `Scarica tutte le strade raggiunte in formato ${testo}`; b.addEventListener('click', f); return b; };
    testa.append(dl('CSV', () => scarica('csv')), dl('JSON', () => scarica('json'))); box.append(testa);
    const tb = el('table', 'misura-tab'), tr = el('tr'), bd = el('tbody');
    for (const h of ['Id via', 'Via', 'Tipo di strada', 'Fondo', 'Tratto', 'Da–a (min)', 'Altimetria', 'Pendenza e forma', 'Territorio']) tr.append(el('th', '', h));
    tb.append(el('thead')); tb.firstChild.append(tr);
    const og = s.origine, lo = { lat: og.lat, lng: og.lon }, t = territorioDi(lo), civ = civicoVicino(lo);
    const nodoNome = (() => { for (let i = grafo.inizio[og.nodo]; i < grafo.inizio[og.nodo + 1]; i++) { const n = grafo.nome_arco?.[grafo.voce[i] >> 1]; if (n >= 0) return grafo.nomi[n]; } return null; })();
    const quotaOg = (() => { const a = grafo.archi[grafo.voce[grafo.inizio[og.nodo]] >> 1]; const q = a?.[0] === og.nodo ? a[3] : a?.[4]; return q == null ? '—' : `${num(q, 0)} m`; })();
    const xo = el('tr', 'rag-partenza');
    const ivo = grafo.via_arco ? grafo.via_arco[grafo.voce[grafo.inizio[og.nodo]] >> 1] : -1, ido = ivo >= 0 ? grafo.vie_id[ivo] : null, io = ido ? infoVia?.(ido) : null;
    xo.append(el('td', '', ido || '—'), el('th', '', `Partenza: ${civ || nodoNome || 'punto scelto'}`), el('td', '', io?.tipo || '—'), el('td', '', io?.fondo || '—'), el('td', '', '—'), el('td', '', '0'), el('td', '', quotaOg), el('td', '', '—'), el('td', '', luogoTab(t)));
    bd.append(xo);
    for (const v of visibili) {
      const x = el('tr'), a = Math.floor(v.t0 / 60), b = Math.max(a + 1, Math.ceil(v.t1 / 60));
      x.append(el('td', '', v.id || '—'), el('th', '', nomeVia(v)), el('td', '', v.info?.tipo || '—'), el('td', '', v.info?.fondo || '—'), el('td', '', v.m < 1000 ? `${Math.round(v.m)} m` : `${num(v.m / 1000)} km`), el('td', '', `${a}–${b}`), el('td', '', altimetria(v)), el('td', '', forma(v)), el('td', '', territorioVia(v)));
      bd.append(x);
    }
    tb.append(bd);
    const w = el('div', 'misura-scorri rag-elenco-scorri'); w.append(tb); box.append(w);
    if (!tutte && vie.length > visibili.length) {
      const b = conIcona(el('button', 'acc-opz', `Mostra tutte (${vie.length.toLocaleString('it-IT')})`), 'elenco'); b.type = 'button';
      b.addEventListener('click', () => { tutte = true; scriviElenco(); });
      box.append(b);
    }
  }

  function aggiorna() {
    if (!ui) return;
    clearTimeout(timer); timer = setTimeout(scriviElenco, 250);
    const col = s.ar ? COLORI_ANDATA_RITORNO : SCALE_RAGGIO[s.scala].colori;
    ui.barra.style.background = `linear-gradient(90deg, ${col.join(',')})`; onColori?.(col);
    for (const [id, b] of Object.entries(ui.bs)) b.setAttribute('aria-pressed', String(s.scala === id));
    for (const [id, b] of Object.entries(ui.bt)) b.setAttribute('aria-pressed', String(s.profilo === id));
    for (const x of [ui.sb, ui.sv]) {
      x.sl.value = x.get(); x.val.textContent = x === ui.sb ? `${s.budget} min` : `${num(s.v)} m/s (${num(s.v * 3.6)} km/h)`;
      const p = (x.get() - x.mn) / (x.mx - x.mn);
      x.box.style.setProperty('--p', `calc(${p * 100}% + ${(0.5 - p).toFixed(3)} * var(--th))`);
      x.sl.setAttribute('aria-valuetext', x === ui.sb ? `${s.budget} ${s.budget === 1 ? 'minuto' : 'minuti'}` : `${num(s.v)} metri al secondo, ${num(s.v * 3.6)} chilometri orari`);
      x.tip.textContent = x === ui.sb ? `${s.budget} min` : `${num(s.v)} m/s`;
    }
    const m = s.budget * 60 * s.v;
    ui.ctxT.textContent = `≈ ${m >= 1000 ? `${num(m / 1000, 2)} km` : `${Math.round(m / 10) * 10} m`} in ${s.budget} min su terreno piano`;
    ui.rst.disabled = s.profilo === 'medio' && s.budget === 15 && s.v === PROFILI.medio.v && s.scale && s.salite && s.semafori && !s.ar;
    ui.sv.nome.firstChild.innerHTML = s.v < 0.95 ? ICONE.lento : s.v < 1.6 ? ICONE.medio : ICONE.svelto;
    const tk = [...ui.sv.ta.children], sel = tk.find(i => i.classList.contains('solo') && Math.abs(+i.dataset.v - s.v) < 0.05);
    for (const i of tk) {
      const on = Math.abs(+i.dataset.v - s.v) < 0.05;
      i.classList.toggle('on', on);
      i.classList.toggle('off', !!sel && i !== sel && !i.classList.contains('solo') && Math.abs(+i.dataset.v - +sel.dataset.v) < 0.25);
    }
    for (const x of ui.cs) {
      x.c.checked = !!s[x.chiave];
      if (x.chiave === 'semafori') { x.c.disabled = !semafori; ui.nota.textContent = semafori ? '' : 'Semafori non disponibili nei dati: il tempo non include le attese.'; }
    }
    ui.riga.textContent = mezzoDi() ? `${PROFILI[s.profilo].nome}: sensi unici rispettati, scale chiuse` : s.profilo === 'custom' ? `Personalizzato: ${num(s.v)} m/s, ${s.scale ? 'scale ok' : 'senza scale'}` : `${PROFILI[s.profilo].nome}: ${num(s.v)} m/s, ${s.scale ? 'scale ok' : 'senza scale'}`;
    ui.avviso.hidden = !(s.avviso || (ris && ris.vuoto));
    ui.avviso.textContent = s.avviso || 'Da qui non si va da nessuna parte con queste impostazioni (ad esempio solo scale con le scale escluse): prova un altro punto.';
    ui.leg.hidden = !ris || ris.vuoto;
    if (s.ar) { ui.e0.textContent = 'si torna prima'; ui.e1.textContent = 'uguale'; ui.e2.textContent = 'si torna dopo'; }
    else { ui.e0.textContent = '0 min'; ui.e1.textContent = `${num(s.budget / 2)} min`; ui.e2.textContent = `${s.budget} min`; }
    ui.intro.textContent = s.ar
      ? 'Ogni strada mostra quanto cambia il tempo per tornare al punto di partenza rispetto a quello per arrivarci: blu se si torna prima, rosso se si torna dopo. In alternativa all’omino, tocca un punto della mappa.'
      : `Le strade colorate sono quelle che raggiungi ${NOME_MEZZO[mezzoDi()] || 'a piedi'} nel tempo scelto, dal più vicino (chiaro) al più lontano (scuro). In alternativa all’omino, tocca un punto della mappa.`;
    const mz = !!mezzoDi();                          // bici ed e-bike: velocità, scale e salite vengono dal modello di potenza, non dai cursori
    for (const x of [ui.sv.lab, ui.sv.box, ui.sv.ta, ui.cs[0].lab, ui.cs[1].lab, ui.ctxT.parentElement]) x.hidden = mz;
    ui.stato.textContent = ris ? `Raggiunti ${ris.n.toLocaleString('it-IT')} incroci e ${num(ris.metri / 1000)} km di strade, calcolati in ${Math.max(1, Math.round(ris.ms))} ms.` : (s.origine ? '' : 'Scegli il punto di partenza sulla mappa.');
  }

  return {
    async mostra() {
      if (!ui) { costruisci(); aggiorna(); }
      attivo = true; onAttesa?.(true);
      try { await carica(); } catch { caricamento = null; host.replaceChildren(el('p', 'misura-nota', 'Rete non disponibile.')); ui = null; return; }
      if (daHash) {          // stato letto dall'indirizzo, una volta sola
        const v = nodoVicino(grafo, daHash.lon, daHash.lat);
        Object.assign(s, { budget: daHash.budget, v: daHash.v, scale: daHash.scale, profilo: daHash.profilo, ar: !!daHash.ar });
        if (v) s.origine = { nodo: v.nodo, lon: grafo.nodi[2 * v.nodo], lat: grafo.nodi[2 * v.nodo + 1] };
        daHash = null;
      }
      calcola(true); aggiorna();
    },
    nascondi() { attivo = false; s.origine = null; ris = null; calcola(false); if (ui) aggiorna(); scriviElenco(); onAttesa?.(false); if (new URLSearchParams(location.search).has('raggio')) history.replaceState(null, '', conLink('')); },
    // stato per il link di condivisione (null se non c'è un punto di partenza)
    stato() { return s.origine ? { c: [+s.origine.lon.toFixed(5), +s.origine.lat.toFixed(5)], t: s.budget, v: s.v, s: s.scale ? 1 : 0, p: s.profilo, ...(s.ar && { ar: 1 }) } : null; },
    clic, sposta, descrivi,
  };
}
