// Filtri interconnessi (circoscrizione, quartiere, UPL, via, classe, tipo): logica pura, testata con node --test.
import { categoriaCiclo, CATEGORIE_CICLO, ESITI_NORMA } from './profilo.js';
export const SENSI = ['senso unico', 'misto', 'doppio senso', 'senso unico in salita', 'senso unico in discesa', 'candidata al contresenso ciclabile'];
export const SOGLIA_VERSO = 2;       // % di pendenza netta nel verso di marcia da cui un senso unico è «in salita» o «in discesa»
export const SOGLIA_CONTRESENSO = 3; // % in salita nel verso di marcia da cui il contresenso in bici è una discesa utile
// Senso di marcia della via dal campo `su` (scripts/sensi_marcia.py); i sentieri non hanno un senso di marcia.
export const sensoVia = v => (!v || v.categoria === 'sentiero' ? '' : (v.su || 0) >= 100 ? SENSI[0] : v.su ? SENSI[1] : SENSI[2]);
// Pendenza netta (%) nel verso di marcia di un senso unico: positiva se si sale marciando, null se il verso o il dislivello non sono noti.
export function pendenzaInMarcia(v) {
  if (!v || !v.sv || v.salita_m == null || v.discesa_m == null || !(v.lunghezza_m > 0) || (v.su || 0) < 90) return null;
  const [sal, disc] = v.sv > 0 ? [v.salita_m, v.discesa_m] : [v.discesa_m, v.salita_m];
  return (sal - disc) / v.lunghezza_m * 100;
}
// Pendenza nel verso di marcia, colori divergenti: blu in discesa, verde in piano, arancio-rosso in salita (limiti in %).
export const FASCE_VERSO = [
  { max: -8, colore: '#08519c', nome: 'discesa oltre 8%' }, { max: -4, colore: '#4292c6', nome: 'discesa 4–8%' }, { max: -2, colore: '#9ecae1', nome: 'discesa 2–4%' },
  { max: 2, colore: '#4f9d69', nome: 'piano (±2%)' }, { max: 4, colore: '#fdcc8a', nome: 'salita 2–4%' }, { max: 8, colore: '#fc8d59', nome: 'salita 4–8%' },
  { max: 12, colore: '#d7301f', nome: 'salita 8–12%' }, { max: Infinity, colore: '#7f0000', nome: 'salita oltre 12%' },
];
export const COLORE_SENZA_VERSO = '#c3c8d2';
export const NOME_SENZA_VERSO = 'doppio senso o verso non noto';
// Fascia di «pendenza nel verso di marcia» della via (nome di FASCE_VERSO o NOME_SENZA_VERSO): è il filtro della legenda a colori.
export function fasciaVerso(v) {
  const p = pendenzaInMarcia(v);
  return p == null ? NOME_SENZA_VERSO : FASCE_VERSO.find(f => p <= f.max).nome;
}
// Espressione MapLibre per il colore delle linee: le sole vie a senso unico con verso noto prendono il colore della fascia, le altre restano grigie.
export function coloreVerso(vie) {
  const gruppi = new Map(FASCE_VERSO.map(f => [f.colore, []]));
  for (const v of vie) {
    const p = pendenzaInMarcia(v);
    if (p != null) gruppi.get(FASCE_VERSO.find(f => p <= f.max).colore).push(v.id);
  }
  const m = ['match', ['get', 'id']];
  for (const [c, ids] of gruppi) if (ids.length) m.push(ids, c);
  m.push(COLORE_SENZA_VERSO);
  return m;
}
// Id delle vie che hanno un colore di fascia: servono a ingrossare quelle vie e a sbiadire le altre.
export const vieConVerso = vie => vie.filter(v => pendenzaInMarcia(v) != null).map(v => v.id);
// Tutte le etichette del filtro «senso di marcia» che valgono per la via (una via può averne più d'una).
export function sensiVia(v) {
  const base = sensoVia(v);
  if (!base) return [];
  const out = [base], p = pendenzaInMarcia(v);
  if (p != null && p >= SOGLIA_VERSO) out.push(SENSI[3]);
  if (p != null && p <= -SOGLIA_VERSO) out.push(SENSI[4]);
  // screening dalla sola pendenza: il verso consentito sale, quindi il contresenso scenderebbe; larghezza e traffico non sono noti
  if (p != null && p >= SOGLIA_CONTRESENSO && (v.bc || 0) < 50 && v.lunghezza_m >= 50 && !['motorway', 'motorway_link', 'trunk', 'trunk_link'].includes(v.tipo)) out.push(SENSI[5]);
  return out;
}
const CLASSI = ['agevole', 'impegnativa', 'difficile', 'non accessibile'];
const LIV = { circ: 'c', quart: 'q', upl: 'u' };
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function creaFiltri(territori, vie, etichette = {}) {
  const info = new Map(vie.map(v => [v.id, v]));
  const idsTutti = Object.keys(territori.vie);
  const stato = { circ: '', quart: '', upl: '', via: '', classe: '', tipo: '', strada: '', ciclo: '', barr: '', senso: '', verso: '' };
  const genere = id => { const t = info.get(id)?.tipo; return etichette[t] || t || ''; };  // tipo di strada OSM → etichetta italiana (più tipi OSM possono avere la stessa)
  const liste = { circ: territori.circ, quart: territori.quart, upl: territori.upl };
  const trova = (liv, id) => liste[liv].find(t => t.id === id);

  // l'id passa tutti i filtri attivi, tranne quelli delle dimensioni in `salta`
  function passa(id, salta) {
    const t = territori.vie[id];
    if (stato.via && !salta.includes('via') && id !== stato.via) return false;
    for (const liv in LIV) if (stato[liv] && !salta.includes(liv) && !t[LIV[liv]].includes(stato[liv])) return false;
    if (stato.classe && !salta.includes('classe') && info.get(id)?.classe !== stato.classe) return false;
    if (stato.tipo && !salta.includes('tipo') && t.k !== 1) return false;
    if (stato.ciclo && !salta.includes('ciclo') && categoriaCiclo(info.get(id)?.p90_pct) !== stato.ciclo) return false;
    if (stato.barr && !salta.includes('barr') && ESITI_NORMA[info.get(id)?.barr] !== stato.barr) return false;
    if (stato.senso && !salta.includes('senso') && !sensiVia(info.get(id)).includes(stato.senso)) return false;
    if (stato.verso && !salta.includes('verso') && fasciaVerso(info.get(id)) !== stato.verso) return false;
    if (stato.strada && !salta.includes('strada') && genere(id) !== stato.strada) return false;
    return true;
  }
  const attivi = salta => idsTutti.filter(id => passa(id, salta));

  function imposta(dim, valore) {
    stato[dim] = valore || '';
    if (valore && LIV[dim]) { // un figlio porta con sé i genitori; un cambio azzera i figli incompatibili
      if (dim === 'upl') stato.quart = trova('upl', valore).padre;
      if (dim === 'upl' || dim === 'quart') stato.circ = trova('quart', stato.quart).padre;
    }
    if (stato.quart && stato.circ && trova('quart', stato.quart).padre !== stato.circ) stato.quart = '';
    if (stato.upl && stato.quart && trova('upl', stato.upl).padre !== stato.quart) stato.upl = '';
    if (stato.upl && !stato.quart) stato.upl = '';
  }
  function reset() { for (const k in stato) stato[k] = ''; }

  function opzioni(dim) {
    const base = attivi([dim]);
    if (dim === 'classe') return CLASSI.map(id => ({ id, nome: id, n: base.filter(i => info.get(i)?.classe === id).length }));
    if (dim === 'barr') return ESITI_NORMA.map(id => ({ id, nome: id, n: base.filter(i => ESITI_NORMA[info.get(i)?.barr] === id).length }));
    if (dim === 'senso') return SENSI.map(id => ({ id, nome: id, n: base.filter(i => sensiVia(info.get(i)).includes(id)).length }));
    if (dim === 'verso') return [...FASCE_VERSO.map(f => f.nome), NOME_SENZA_VERSO].map(id => ({ id, nome: id, n: base.filter(i => fasciaVerso(info.get(i)) === id).length }));
    if (dim === 'ciclo') return CATEGORIE_CICLO.map(id => ({ id, nome: id, n: base.filter(i => categoriaCiclo(info.get(i)?.p90_pct) === id).length }));
    if (dim === 'strada') {
      const n = new Map();
      for (const i of base) { const g = genere(i); if (g) n.set(g, (n.get(g) || 0) + 1); }
      return [...n].map(([id, k]) => ({ id, nome: id, n: k })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'it'));
    }
    if (dim === 'tipo') return [{ id: 'sentiero', nome: 'sentiero', n: base.filter(i => territori.vie[i].k === 1).length }];
    const k = LIV[dim], n = new Map();
    for (const i of base) for (const t of territori.vie[i][k]) n.set(t, (n.get(t) || 0) + 1);
    const figlioOk = t => (dim === 'quart' && stato.circ ? t.padre === stato.circ : true)
      && (dim === 'upl' && stato.quart ? t.padre === stato.quart : true)
      && (dim === 'upl' && stato.circ ? trova('quart', t.padre).padre === stato.circ : true);
    return liste[dim].filter(t => n.get(t.id) && figlioOk(t)).map(t => ({ ...t, n: n.get(t.id) }));
  }

  function suggerimenti(testo, max = 30) {
    const q = norm(testo.trim());
    if (!q) return [];
    const ris = [];
    const ordina = (a, b) => (norm(b.nome).startsWith(q) - norm(a.nome).startsWith(q)) || a.nome.localeCompare(b.nome, 'it');
    for (const liv of ['circ', 'quart', 'upl']) {
      if (q.length < (liv === 'circ' ? 1 : 3)) continue;
      const m = (liv === 'circ' ? opzioni(liv).filter(o => norm(o.nome).startsWith(q)) : opzioni(liv).filter(o => norm(o.nome).includes(q)));
      ris.push(...m.sort(ordina).map(o => ({ tipo: liv, id: o.id, nome: o.nome, n: o.n })));
    }
    if (q.length >= 3) {
      const m = attivi(['via']).map(i => info.get(i)).filter(v => v && (v.nome || v.nome_odonimo)).map(v => ({ ...v, nome: v.nome || v.nome_odonimo })).filter(v => norm(v.nome).includes(q));
      m.sort((a, b) => ordina(a, b) || b.lunghezza_m - a.lunghezza_m);
      ris.push(...m.map(v => ({ tipo: v.categoria === 'sentiero' ? 'sentiero' : 'via', id: v.id, nome: v.nome, km: v.lunghezza_m / 1000 })));
    }
    return ris.slice(0, max);
  }

  function vieAttive(salta = []) {
    if (Object.entries(stato).every(([k, v]) => !v || salta.includes(k))) return null;
    return new Set(attivi(salta));
  }
  return { stato, imposta, reset, opzioni, suggerimenti, vieAttive };
}
