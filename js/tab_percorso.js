// Tab «Percorso» del pannello destro: percorso in carrozzina o con il passeggino tra due punti, con pendenza massima regolabile.
// Il router è in js/percorso.js; i dati vengono da data/router_rete.json (si scaricano alla prima apertura del tab).
import { creaGrafo, percorso, limiteMinimo, nodoVicino, lineaPercorso, profiloPercorso, puntoLungoLinea, LIMITE_STANDARD, LIMITE_MAX } from './percorso.js';
import { conIcona } from './icone.js?v=1';
import { creaGrafico } from './grafico.js';

const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const LIMITE_DA = 3, LIMITE_A = 12;

export const fmtM = m => (m >= 1000 ? `${(m / 1000).toFixed(2).replace('.', ',')} km` : `${Math.round(m)} m`);
export const fmtMin = s => { const m = Math.max(1, Math.round(s / 60)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };

export function creaTabPercorso(host, { base = '', onMappa, onSonda, onAttesa, onAdatta } = {}) {
  const s = { limite: LIMITE_STANDARD, a: null, b: null, attesa: 'partenza', avviso: '' };
  let grafo = null, caricamento = null, grafico = null, ultima = null;

  async function carica() {
    if (grafo) return grafo;
    caricamento ||= fetch(`${base}data/router_rete.json`).then(r => r.json()).then(d => (grafo = creaGrafo(d)));
    return caricamento;
  }

  const punto = (id, nome) => {
    const b = el('button', 'acc-opz'); b.type = 'button'; b.setAttribute('aria-pressed', String(s.attesa === id));
    b.textContent = s[id === 'partenza' ? 'a' : 'b'] ? `${nome}: cambia` : `${nome}: tocca la mappa`; conIcona(b, id);
    b.addEventListener('click', () => { s.attesa = s.attesa === id ? null : id; s.avviso = ''; disegna(); });
    return b;
  };

  // Un clic in mappa: aggancia l'incrocio più vicino e passa al punto successivo.
  function clic(ll) {
    if (!grafo || !s.attesa) return;
    const v = nodoVicino(grafo, ll.lng, ll.lat);
    if (!v) { s.avviso = 'Nessun incrocio entro 300 m: tocca più vicino a una strada.'; disegna(); return; }
    s.avviso = '';
    s[s.attesa === 'partenza' ? 'a' : 'b'] = { nodo: v.nodo, lon: grafo.nodi[2 * v.nodo], lat: grafo.nodi[2 * v.nodo + 1] };
    s.attesa = s.attesa === 'partenza' ? (s.b ? null : 'arrivo') : null;
    disegna(true);
  }

  function risultato(r, libero) {
    const c = el('div', 'perc-ris');
    const riga = (k, v) => { const d = el('div', 'riga'); d.append(el('span', '', k), el('b', '', v)); return d; };
    c.append(riga('Lunghezza', fmtM(r.lunghezza_m)), riga('Tempo in carrozzina', fmtMin(r.tempo_s)),
      riga('Salita · discesa', `+${Math.round(r.salita_m)} · −${Math.round(r.discesa_m)} m`), riga('Pendenza massima (20 m)', `${r.pmax_pct.toFixed(1).replace('.', ',')}%`),
      riga('Tratti oltre il 5%', fmtM(r.oltre5_m)));
    if (r.senza_quota_m > 0) c.append(riga('Tratti senza quota', fmtM(r.senza_quota_m)));
    const righe = [...c.querySelectorAll('.riga')]; righe.forEach((x, i) => { if (i % 2 === 1) x.classList.add('ev'); });
    const nota = [];
    if (libero && libero.lunghezza_m < r.lunghezza_m - 1) nota.push(`Senza limite di pendenza il percorso sarebbe di ${fmtM(libero.lunghezza_m)}, con tratti fino al ${libero.pmax_pct.toFixed(1).replace('.', ',')}%: il limite allunga di ${fmtM(r.lunghezza_m - libero.lunghezza_m)}.`);
    else nota.push('È anche il percorso più rapido senza limite di pendenza.');
    if (r.senza_quota_m > 0) nota.push('I tratti senza quota (fuori dalla copertura del DTM) sono contati come piani: la loro pendenza non è nota.');
    return [c, el('p', 'nota-c', nota.join(' '))];
  }

  function nessuno() {
    const min = limiteMinimo(grafo, s.a.nodo, s.b.nodo);
    const box = el('div', 'perc-no');
    if (min == null) { box.append(el('p', 'acc-guida', `Nessun percorso, nemmeno col limite del ${LIMITE_MAX}%: i due punti non sono collegati sulla rete percorribile (scale, tratti interrotti o salite troppo ripide).`)); return box; }
    box.append(el('p', 'acc-guida', `Nessun percorso col limite del ${s.limite}%. Col ${min}% il percorso esiste.`));
    const b = conIcona(el('button', 'acc-opz', `Usa il ${min}%`), 'spunta'); b.type = 'button';
    b.addEventListener('click', () => { s.limite = min; disegna(true); });
    box.append(b); return box;
  }

  function disegna(ricalcola) {
    if (!grafo) { host.replaceChildren(el('p', 'misura-nota', caricamento ? 'Carico la rete…' : 'Rete non disponibile.')); return; }
    onAttesa?.(!!s.attesa);
    let r = null, libero = null, linea = null;
    if (s.a && s.b) {
      r = percorso(grafo, s.a.nodo, s.b.nodo, s.limite);
      if (r) { libero = percorso(grafo, s.a.nodo, s.b.nodo, Infinity); linea = lineaPercorso(grafo, r.passi); }
    }
    ultima = { linea, lunghezza: r?.lunghezza_m || 0 };
    onMappa?.({ linea, punti: [s.a && { tipo: 'partenza', lon: s.a.lon, lat: s.a.lat }, s.b && { tipo: 'arrivo', lon: s.b.lon, lat: s.b.lat }].filter(Boolean) });
    if (ricalcola && linea) onAdatta?.(linea);

    const sl = el('input'); sl.type = 'range'; sl.min = LIMITE_DA; sl.max = LIMITE_A; sl.step = 1; sl.value = s.limite; sl.id = 'perc-limite';
    const val = el('b', '', `${s.limite}%`), lab = el('label', 'perc-lim', 'Pendenza massima ');
    lab.htmlFor = 'perc-limite'; lab.append(val);
    // Stesso aspetto dei cursori di «Dove arrivo»: traccia a gradiente, manopola con alone, tooltip e tacche.
    const box = el('div', 'rag-cur'), tip = el('output', 'rag-tip'); tip.setAttribute('aria-hidden', 'true'); tip.textContent = `${s.limite}%`; box.append(sl, tip);
    const p = (s.limite - LIMITE_DA) / (LIMITE_A - LIMITE_DA);
    box.style.setProperty('--p', `calc(${p * 100}% + ${(0.5 - p).toFixed(3)} * var(--th))`);
    sl.setAttribute('aria-valuetext', `${s.limite} per cento`);
    sl.addEventListener('pointerdown', () => { box.classList.add('att'); const f = () => { box.classList.remove('att'); removeEventListener('pointerup', f); removeEventListener('pointercancel', f); }; addEventListener('pointerup', f); addEventListener('pointercancel', f); });
    const ta = el('div', 'rag-tacche'); ta.setAttribute('aria-hidden', 'true');
    for (const v of [3, 5, 8, 10, 12]) {
      const q = (v - LIMITE_DA) / (LIMITE_A - LIMITE_DA), i = el('span', q < 0.04 ? 'ini' : q > 0.96 ? 'fin' : '', `${v}%`);
      i.style.left = `calc(${q * 100}% + ${(0.5 - q).toFixed(3)} * var(--th))`; i.dataset.v = v; if (v === s.limite) i.classList.add('on');
      ta.append(i);
    }
    sl.addEventListener('input', () => { s.limite = +sl.value; disegna(true); });
    sl.addEventListener('change', () => sl.focus());
    const gr = el('div', 'perc-grafico'), azioni = el('div', 'acc-gruppo');
    const inv = conIcona(el('button', 'acc-opz', 'Inverti'), 'inverti'); inv.type = 'button'; inv.disabled = !(s.a && s.b);
    inv.addEventListener('click', () => { [s.a, s.b] = [s.b, s.a]; disegna(true); });
    const az = conIcona(el('button', 'acc-opz', 'Azzera'), 'azzera'); az.type = 'button'; az.disabled = !(s.a || s.b);
    az.addEventListener('click', () => { s.a = s.b = null; s.attesa = 'partenza'; s.avviso = ''; disegna(); });
    azioni.append(inv, az);
    const pt = el('div', 'acc-gruppo'); pt.append(punto('partenza', 'Partenza'), punto('arrivo', 'Arrivo'));

    host.replaceChildren(
      el('p', 'nota-c', 'Percorso più rapido in carrozzina o con il passeggino tra due punti, che evita le scale e i tratti più ripidi del limite scelto. Tocca la mappa per la partenza e poi per l’arrivo.'),
      pt, ...(s.avviso ? [el('p', 'acc-guida', s.avviso)] : []), lab, box, ta, azioni,
      ...(s.a && s.b ? (r ? [...risultato(r, libero), gr] : [nessuno()]) : [el('p', 'misura-nota', s.a || s.b ? 'Scegli l’altro punto.' : 'Scegli la partenza.')]),
      el('p', 'misura-nota', 'Conta solo la pendenza (quote del DTM 5 m, pendenza locale su 20 m, tempo con il modello «In carrozzina» del tab Isocrone) e le scale di OpenStreetMap. Non conosce fondo, larghezza, marciapiedi, scivoli, cordoli o semafori. I punti si agganciano all’incrocio più vicino della rete, fino a 300 m. Verifica sempre sul posto.'));
    if (r && linea) {
      grafico = creaGrafico(gr, { onSonda: m => onSonda?.(m == null ? null : puntoLungoLinea(ultima.linea, m, ultima.lunghezza)) });
      grafico.imposta(profiloPercorso(grafo, r.passi), 0, r.lunghezza_m);
    } else grafico = null;
  }

  return {
    async mostra() { disegna(); try { await carica(); } catch { caricamento = null; host.replaceChildren(el('p', 'misura-nota', 'Rete non disponibile.')); return; } disegna(); },
    nascondi() { onAttesa?.(false); onSonda?.(null); },
    clic,
    // stato per il link di condivisione
    stato() { return s.a || s.b ? { ...(s.a && { a: [+s.a.lon.toFixed(5), +s.a.lat.toFixed(5)] }), ...(s.b && { b: [+s.b.lon.toFixed(5), +s.b.lat.toFixed(5)] }), l: s.limite } : null; },
    // riapplica uno stato ricevuto (a rete caricata): aggancia i punti all'incrocio più vicino
    async imposta(o) {
      try { await carica(); } catch { return; }
      const nodo = c => { const v = c && nodoVicino(grafo, c[0], c[1]); return v ? { nodo: v.nodo, lon: grafo.nodi[2 * v.nodo], lat: grafo.nodi[2 * v.nodo + 1] } : null; };
      s.a = nodo(o.a); s.b = nodo(o.b); if (o.l) s.limite = o.l;
      s.attesa = !s.a ? 'partenza' : !s.b ? 'arrivo' : null;
      disegna(false);
    },
  };
}
