// Filtri interconnessi (circoscrizione, quartiere, UPL, via, classe, tipo): logica pura, testata con node --test.
import { categoriaCiclo, CATEGORIE_CICLO, ESITI_NORMA } from './profilo.js';
const CLASSI = ['agevole', 'impegnativa', 'difficile', 'non accessibile'];
const LIV = { circ: 'c', quart: 'q', upl: 'u' };
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function creaFiltri(territori, vie, etichette = {}) {
  const info = new Map(vie.map(v => [v.id, v]));
  const idsTutti = Object.keys(territori.vie);
  const stato = { circ: '', quart: '', upl: '', via: '', classe: '', tipo: '', strada: '', ciclo: '', barr: '' };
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
