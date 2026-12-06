// Tema chiaro/scuro: preferenza di sistema, scelta manuale in localStorage, pulsante nella testata.
// La mappa di base (OpenFreeMap «positron») è chiara: i suoi colori si riscalano al volo per il tema scuro.
const CHIAVE = 'analisi-strade-tema';
const radice = document.documentElement;
const PROP = ['background-color', 'fill-color', 'fill-outline-color', 'line-color', 'text-color', 'text-halo-color', 'icon-color', 'circle-color'];
const ascolto = new Set();

export const scuro = () => radice.dataset.theme === 'dark';
export const sulCambio = f => ascolto.add(f);

function leggi() { try { return localStorage.getItem(CHIAVE); } catch { return null; } }
function applica(t) {
  radice.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#12161d' : '#1f6f8b');
  for (const f of ascolto) f(t === 'dark');
}

// --- colori ---------------------------------------------------------------------------------
function inRgba(c) {
  let m;
  if ((m = /^#([0-9a-f]{3,8})$/i.exec(c))) {
    let h = m[1]; if (h.length < 6) h = [...h].map(x => x + x).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1];
  }
  if ((m = /^rgba?\(([^)]+)\)$/i.exec(c))) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat); return [v[0], v[1], v[2], v[3] ?? 1]; }
  if ((m = /^hsla?\(([^)]+)\)$/i.exec(c))) {
    const v = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat); const h = v[0] / 360, s = v[1] / 100, l = v[2] / 100;
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { t = (t + 1) % 1; return 255 * (t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p); };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3), v[3] ?? 1];
  }
  return null;
}
function scura(c, prop) {
  const v = inRgba(c); if (!v) return c;
  const [r, g, b, a] = v.map((x, i) => i < 3 ? x / 255 : x);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  }
  const L = prop === 'text-color' ? .55 + .4 * (1 - l) : prop === 'text-halo-color' ? .08 + .1 * (1 - l) : .08 + .3 * (1 - l);
  return `hsla(${Math.round(h * 60)},${Math.round(s * 60)}%,${Math.round(L * 100)}%,${a})`;
}
const mappa = (v, prop) => typeof v === 'string' ? scura(v, prop) : Array.isArray(v) ? v.map(x => mappa(x, prop)) : v;

// Ricolora i soli livelli della mappa di base (quelli presenti al caricamento); gli originali restano in memoria.
const originali = new Map();
export function mappaBase(map) {
  for (const l of map.getStyle().layers) {
    const p = l.paint || {};
    originali.set(l.id, Object.fromEntries(PROP.filter(k => p[k] !== undefined).map(k => [k, p[k]])));
  }
  const ric = sc => {
    for (const [id, pr] of originali) {
      if (!map.getLayer(id)) continue;
      for (const [k, v] of Object.entries(pr)) map.setPaintProperty(id, k, sc ? mappa(v, k) : v);
    }
  };
  if (scuro()) ric(true);
  sulCambio(sc => ric(sc));
}

// --- scelta -------------------------------------------------------------------------------
export const LUNA = '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>';
export const SOLE = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
export function alterna() { const n = scuro() ? 'light' : 'dark'; try { localStorage.setItem(CHIAVE, n); } catch {} applica(n); }
export function iniziaTema() {
  const q = matchMedia('(prefers-color-scheme: dark)');
  applica(leggi() || (q.matches ? 'dark' : 'light'));
  q.addEventListener('change', e => { if (!leggi()) applica(e.matches ? 'dark' : 'light'); });
}
