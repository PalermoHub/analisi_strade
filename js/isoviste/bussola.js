// La bussola, in metri attorno al punto (x = est, y = nord). La stessa geometria va in mappa e nel pannello.
import { VOCI } from './config.js?v=6';
import { scalaRaggio } from './voci.js?v=5';

const RAD = Math.PI / 180;

// Disegni 24×24 a tratto, per le icone delle aperture.
export const ICONE = {
  auto: 'M5 16v-3l2-5h10l2 5v3M5 13h14M7 16v2M17 16v2M5 16h14',
  pedone: 'M13 4.5a1.4 1.4 0 1 1-.1 0zM12 8l-1 6 4 3 1 4M11 14l-3 7M11.5 9L8 11v3M12.5 9.5l2 3 3 1',
};
// Le stesse icone delle voci servono al pannello e alla legenda.
export const DISEGNI = {
  verde: 'M12 3a6 6 0 0 1 4 10.5A4.5 4.5 0 0 1 12 16a4.5 4.5 0 0 1-4-2.5A6 6 0 0 1 12 3zM12 16v5',
  quiete: 'M4 10v4h4l5 4V6L8 10H4zM17 9l4 6M21 9l-4 6',
  scala: ICONE.pedone,
  chiusura: 'M4 21V6l7-3v18M11 9h9v12M3 21h18M7 8v0M7 12v0M7 16v0M15 13v0M15 17v0',
  acqua: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
  psico: 'M8 9a3 3 0 1 1 .1 0zM16 10a2.5 2.5 0 1 1 .1 0zM2 20a6 6 0 0 1 12 0M14 20a5 5 0 0 1 8-4',
  negozi: 'M4 9l2-5h12l2 5M4 9h16M5 9v11h14V9M10 20v-6h4v6',
};

const BUCO = 18, SPICCHI = 60;   // centro lasciato libero (m) e raggi disegnati: con tutti i 180 la figura si impasta
const polare = (az, r) => [r * Math.sin(az * RAD), r * Math.cos(az * RAD)];

// Quanto vale (0–1) una voce in quella direzione.
function inDirezione(voce, k, p, raggio) {
  const colpito = p.d[k] < raggio;
  if (p.voci[voce] == null) return 0;
  if (voce === 'quiete') return p.voci.quiete / 100;
  if (voce === 'scala') return colpito && p.h[k] > 0 ? scalaRaggio(p.h[k] / Math.max(p.d[k], 0.1)) : 0;
  if (voce === 'chiusura') return colpito ? 1 : 0;
  return p.dir[voce]?.[k] ? 1 : 0;
}

export function bussola(p, { raggio }) {
  const passo = 360 / p.d.length;
  const salto = Math.max(1, Math.round(p.d.length / SPICCHI));
  const raggi = Array.from({ length: Math.ceil(p.d.length / salto) }, (_, n) => {
    // di ogni settore si disegna il raggio che vede più lontano: un vicolo stretto non sparisce tra due facciate
    let k = n * salto;
    for (let j = k + 1; j < Math.min(p.d.length, (n + 1) * salto); j++) if (p.d[j] > p.d[k]) k = j;
    const d = p.d[k], da = Math.min(BUCO, d * 0.6);
    const parti = VOCI.map(v => ({ voce: v.id, x: v.peso * inDirezione(v.id, k, p, raggio) })).filter(x => x.x > 0);
    const somma = parti.reduce((s, x) => s + x.x, 0);
    let r = da;
    const segmenti = parti.map(x => { const r0 = r; r += (d - da) * x.x / somma; return { voce: x.voce, r0, r1: r }; });
    if (segmenti.length) segmenti.at(-1).r1 = d;
    return { az: (n * salto + (salto - 1) / 2) * passo, segmenti: segmenti.length ? segmenti : [{ voce: null, r0: da, r1: d }] };
  });
  return {
    passo: passo * salto, raggi,
    anelli: [25, 50].map(r => ({ r, punti: Array.from({ length: 73 }, (_, i) => polare(i * 5, r)) })),
    tacche: Array.from({ length: 36 }, (_, i) => [polare(i * 10, raggio + 4), polare(i * 10, raggio + (i % 9 ? 7 : 10))]),
    cardinali: ['N', 'E', 'S', 'O'].map((t, i) => ({ t, xy: polare(i * 90, raggio + 28) })),
    icone: (p.uscite || []).map(a => ({ tipo: a.tipo, az: a.azimut, xy: polare(a.azimut, raggio + 14) })),
  };
}

// Un poligono per segmento (spicchio largo poco meno del passo tra i raggi).
export function spicchi(b) {
  const meta = b.passo * 0.37;
  return b.raggi.flatMap(({ az, segmenti }) => segmenti.map(s => {
    const anello = [polare(az - meta, s.r0), polare(az - meta, s.r1), polare(az + meta, s.r1), polare(az + meta, s.r0)];
    anello.push(anello[0]);
    return { voce: s.voce, anello };
  }));
}

// Da che parte si esce, a piedi o in auto: dove le strade attraversano il cerchio di `anello` metri attorno al punto
// (la via stessa nei due versi e le traverse). Solo se fin lì si vede; al massimo sei, distanti almeno 35° (15° se una è in auto e l'altra a piedi).
export function uscite(p, d, strade, tipo, anello = 35) {
  const n = d.length, trovate = [];
  for (const s of strade) {
    const t = tipo(s.hw), l = s.anelli[0];
    if (!t) continue;
    for (let i = 1; i < l.length; i++) {
      const ax = l[i - 1][0] - p[0], ay = l[i - 1][1] - p[1], ex = l[i][0] - l[i - 1][0], ey = l[i][1] - l[i - 1][1];
      const a = ex * ex + ey * ey, b = 2 * (ax * ex + ay * ey), c = ax * ax + ay * ay - anello * anello, delta = b * b - 4 * a * c;
      if (!a || delta < 0) continue;
      for (const q of [(-b - Math.sqrt(delta)) / (2 * a), (-b + Math.sqrt(delta)) / (2 * a)]) {
        if (q < 0 || q > 1) continue;
        const azimut = (Math.atan2(ax + q * ex, ay + q * ey) / RAD + 360) % 360;
        if (d[Math.round(azimut * n / 360) % n] >= anello * 0.9) trovate.push({ azimut, tipo: t });
      }
    }
  }
  const scelte = [], scarto = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  for (const u of trovate.sort((a, b) => (a.tipo === 'auto' ? 0 : 1) - (b.tipo === 'auto' ? 0 : 1) || a.azimut - b.azimut))
    if (scelte.length < 6 && scelte.every(v => scarto(u.azimut, v.azimut) >= (u.tipo === v.tipo ? 35 : 15))) scelte.push(u);
  return scelte;
}
