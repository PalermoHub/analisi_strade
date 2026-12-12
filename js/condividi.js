// «Condividi quello che vedi»: stato della vista ⇄ parametro `?v=` dell'indirizzo. Funzioni pure, provate con node --test.
// Online l'app sta in un iframe di palermohub.opendatasicilia.it/analisi_strade.html: il link punta a quella pagina,
// che passa `?v=` all'iframe. Chi riceve il link riceve testo scritto da altri: ogni campo passa solo se ammesso e nei limiti.
export const PAGINA_OSPITE = 'https://palermohub.opendatasicilia.it/analisi_strade.html';
const LIMITE = 6000;   // un parametro più lungo non viene nemmeno decodificato

const num = (v, mn, mx) => (typeof v === 'number' && Number.isFinite(v) && v >= mn && v <= mx ? v : undefined);
const testo = (v, max = 80) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined);
const unoDi = (...ok) => v => (ok.includes(v) ? v : undefined);
const flag = v => (v === 1 ? 1 : v === 0 ? 0 : undefined);
const oggetto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const coppia = (v, f) => (Array.isArray(v) && v.length === 2 ? (() => { const a = f(v[0], 0), b = f(v[1], 1); return a === undefined || b === undefined ? undefined : [a, b]; })() : undefined);
const lonlat = v => coppia(v, (x, i) => (i ? num(x, -90, 90) : num(x, -180, 180)));
// prende solo le chiavi ammesse, ognuna col suo controllo; un oggetto senza campi buoni non esiste
const campi = forma => v => {
  if (!oggetto(v)) return undefined;
  const out = {};
  for (const [k, f] of Object.entries(forma)) { const x = f(v[k]); if (x !== undefined) out[k] = x; }
  return Object.keys(out).length ? out : undefined;
};

export const TAB = ['scheda', 'vista', 'accessibilita', 'raggio', 'isocrone', 'percorso', 'incidenti', 'misura'];
const FILTRI = ['circ', 'quart', 'upl', 'via', 'classe', 'tipo', 'strada', 'ciclo', 'barr', 'senso', 'verso'];

const CAMPI = {
  c: lonlat, z: v => num(v, 0, 24), b: v => num(v, -360, 360), p: v => num(v, 0, 85),
  f: v => { const o = campi(Object.fromEntries(FILTRI.map(k => [k, testo])))(v); return o; },
  via: v => (typeof v === 'string' && /^[\w.-]{1,40}$/.test(v) ? v : undefined),
  tr: v => coppia(v, x => num(x, 0, 1e6)),
  d3: flag, es: v => num(v, 1, 10), sat: flag, ril: flag, ar: flag, sm: flag, vs: flag, ci: flag, pa: flag,
  t: unoDi(...TAB),
  rag: campi({ c: lonlat, t: v => num(v, 1, 30), v: v => num(v, 0.8, 1.8), s: flag, p: testo, ar: flag }),
  per: campi({ a: lonlat, b: lonlat, l: v => num(v, 3, 12), m: unoDi('carrozzina', 'bici', 'ebike') }),
  iso: campi({ mezzo: unoDi('piedi', 'carrozzina', 'bici', 'ebike'), classe: v => (Number.isInteger(v) && v >= 0 && v <= 4 ? v : undefined),
    cat: unoDi('fermata', 'scuola', 'ps', 'uffici', 'monumenti'), gruppo: unoDi('tot', 'o65', 'u15'), soglia: unoDi(5, 10, 15),
    livello: unoDi('circ', 'quart', 'upl'), vista: unoDi('p', 'c', 'x'), criterio: unoDi('quota', 'persone', 'senza') }),
  acc: campi({ vista: unoDi('B', 'C', 'R'), livello: unoDi('circ', 'quart', 'upl'), uso: unoDi('pedoni_bici', 'pesanti'), gruppo: unoDi('tot', 'o65', 'u15') }),
  inc: campi({ gruppo: unoDi('tutte', 'principali', 'locali'), ordine: unoDi('km', 'totale') }),
};

// Tiene solo i campi ammessi e ben formati.
export function validaStato(s) {
  if (!oggetto(s)) return null;
  const out = {};
  for (const [k, f] of Object.entries(CAMPI)) { const x = f(s[k]); if (x !== undefined) out[k] = x; }
  return Object.keys(out).length ? out : null;
}

const arrotonda = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dab64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export function codifica(stato) {
  const s = validaStato(stato) || {};
  return b64(new TextEncoder().encode(JSON.stringify(s)));
}
export function decodifica(parametro) {
  if (typeof parametro !== 'string' || !parametro || parametro.length > LIMITE || !/^[\w-]+$/.test(parametro)) return null;
  try { return validaStato(JSON.parse(new TextDecoder().decode(dab64(parametro)))); } catch { return null; }
}
// Vista della mappa con precisione da link (5 decimali ≈ 1 m).
export const vista = m => ({ c: [arrotonda(m.lng, 5), arrotonda(m.lat, 5)], z: arrotonda(m.zoom, 2), b: arrotonda(m.bearing, 1), p: arrotonda(m.pitch, 1) });

// Dove punta il link: online la pagina che ospita l'iframe, in locale la pagina stessa (per provarlo).
export function paginaLink(loc) {
  if (/^(localhost|127\.|\[::1\]|)$/.test(loc.hostname)) return loc.origin + loc.pathname;
  return PAGINA_OSPITE;
}
export const linkCondivisione = (stato, loc) => `${paginaLink(loc)}?v=${codifica(stato)}`;
export const statoDaIndirizzo = search => decodifica(new URLSearchParams(search || '').get('v'));
