// Grafico del profilo altimetrico per la scheda a destra (SVG). Si sincronizza con la mappa:
// evidenzia il tratto [da, a] scelto con le maniglie e mostra un cursore quando si passa sulla fascia in mappa;
// passando sul grafico avvisa la mappa (onSonda) perche' mostri il punto corrispondente.
import { quotaA } from './profilo.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attr = {}) => { const e = document.createElementNS(NS, tag); for (const k in attr) e.setAttribute(k, attr[k]); return e; };
const H = 170, M = { l: 40, r: 10, t: 10, b: 22 };

// Geometria pura (testata): scala x/y e segmenti validi del profilo.
export function scale(p, W, inv = false) {
  const lung = p.d[p.d.length - 1] || 1;
  const v = p.q.filter(x => x != null), qmin = Math.min(...v), qmax = Math.max(...v);
  const r = Math.max(qmax - qmin, 10), q0 = qmin - 0.08 * r, q1 = qmax + 0.08 * r;
  const x = m => M.l + ((inv ? 1 - m / lung : m / lung)) * (W - M.l - M.r);
  const y = q => H - M.b - ((q - q0) / (q1 - q0)) * (H - M.t - M.b);
  return { lung, qmin, qmax, q0, q1, x, y, mDa: px => { const t = Math.min(Math.max((px - M.l) / (W - M.l - M.r), 0), 1); return (inv ? 1 - t : t) * lung; } };
}

export function creaGrafico(host, { onSonda }) {
  let p = null, inv = false, W = 400, sc = null, sel = [0, 0], clipRect = null, cur = null, curTxt = null;
  const svg = s('svg', { class: 'grafico', role: 'img', 'aria-label': 'Profilo altimetrico della via' });
  host.append(svg);

  function disegna() {
    svg.replaceChildren();
    if (!p || !p.segmenti.length) return;
    W = Math.max(host.clientWidth, 260);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    sc = scale(p, W, inv);
    const passo = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(t => (sc.qmax - sc.qmin) / t <= 4) || 500;
    for (let v = Math.ceil(sc.q0 / passo) * passo; v <= sc.q1; v += passo) {
      svg.append(s('line', { x1: M.l, x2: W - M.r, y1: sc.y(v), y2: sc.y(v), style: 'stroke:var(--line)' }));
      const t = s('text', { x: M.l - 4, y: sc.y(v) + 3, 'text-anchor': 'end' }); t.textContent = `${v}`; svg.append(t);
    }
    const km = sc.lung >= 2000, pa = [500, 1000, 2000, 5000, 10000].find(t => sc.lung / t <= 5) || 20000;
    for (let m = 0; m <= sc.lung; m += pa) {
      const t = s('text', { x: sc.x(m), y: H - 6, 'text-anchor': m === 0 ? (inv ? 'end' : 'start') : 'middle' });
      t.textContent = km ? `${+(m / 1000).toFixed(1)} km` : `${m} m`; svg.append(t);
    }
    const area = ([i, j]) => {
      let a = `M${sc.x(p.d[i]).toFixed(1)},${sc.y(sc.q0)}`;
      for (let k = i; k <= j; k++) if (p.q[k] != null) a += `L${sc.x(p.d[k]).toFixed(1)},${sc.y(p.q[k]).toFixed(1)}`;
      return a + `L${sc.x(p.d[j]).toFixed(1)},${sc.y(sc.q0)}Z`;
    };
    const linea = ([i, j]) => { let a = ''; for (let k = i; k <= j; k++) if (p.q[k] != null) a += `${a ? 'L' : 'M'}${sc.x(p.d[k]).toFixed(1)},${sc.y(p.q[k]).toFixed(1)}`; return a; };
    const g = s('g'); const gSel = s('g');
    const cp = s('clipPath', { id: 'gr-clip' }); clipRect = s('rect', { y: 0, height: H }); cp.append(clipRect);
    svg.append(s('defs')); svg.firstChild.append(cp);
    for (const sg of p.segmenti) {
      g.append(s('path', { d: area(sg), fill: '#d9c6e6' }));
      gSel.append(s('path', { d: area(sg), fill: '#9a2fb0', 'fill-opacity': .75 }));
    }
    gSel.setAttribute('clip-path', 'url(#gr-clip)');
    svg.append(g, gSel);
    for (const sg of p.segmenti) svg.append(s('path', { d: linea(sg), fill: 'none', stroke: '#7a1f94', 'stroke-width': 1.5 }));
    cur = s('line', { y1: M.t, y2: H - M.b, style: 'stroke:var(--ink)', 'stroke-width': 1, visibility: 'hidden' });
    curTxt = s('text', { 'text-anchor': 'middle', y: M.t + 8, visibility: 'hidden', style: 'font-weight:700;fill:var(--ink);paint-order:stroke;stroke:var(--sup);stroke-width:3px' });
    svg.append(cur, curTxt);
    evidenzia(...sel);
  }

  function evidenzia(da, a) {
    sel = [da, a];
    if (!sc || !clipRect) return;
    const xa = sc.x(da), xb = sc.x(a), x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    clipRect.setAttribute('x', x0); clipRect.setAttribute('width', Math.max(x1 - x0, 0));
  }

  // cursore a distanza m (null = nascosto); non richiama la mappa (la usa la mappa stessa)
  function cursore(m) {
    if (!cur || !sc) return;
    const q = m == null ? null : quotaA(p, m);
    if (q == null) { cur.setAttribute('visibility', 'hidden'); curTxt.setAttribute('visibility', 'hidden'); return; }
    const x = sc.x(m);
    cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('visibility', 'visible');
    curTxt.setAttribute('x', Math.min(Math.max(x, M.l + 30), W - M.r - 30)); curTxt.textContent = `${q.toFixed(1).replace('.', ',')} m · ${Math.round(m)} m`;
    curTxt.setAttribute('visibility', 'visible');
  }

  const muovi = e => {
    if (!sc) return;
    const r = svg.getBoundingClientRect();
    const m = sc.mDa((e.clientX - r.left) * (W / r.width));
    cursore(m); onSonda(m);
  };
  svg.addEventListener('pointermove', muovi);
  svg.addEventListener('pointerdown', muovi);
  svg.addEventListener('pointerleave', () => { cursore(null); onSonda(null); });
  new ResizeObserver(() => { if (p && Math.abs(host.clientWidth - W) > 4) disegna(); }).observe(host);

  // verso dell'asse: come la fascia in mappa (0 m a destra se il percorso va da destra a sinistra)
  function verso(v) { if (v === inv) return; inv = v; if (p) disegna(); }
  return { verso, imposta(profilo, da, a) { p = profilo; sel = [da, a]; disegna(); }, evidenzia, cursore, svg };
}
