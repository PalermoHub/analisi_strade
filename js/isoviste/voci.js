// Le voci 0–100 di un punto e il voto. Puro: i dati mancanti arrivano come null e restano «n.d.», mai zero.
import { breve } from './luoghi.js?v=4';
import { VOCI, SOGLIE, GIUDIZI, CATEGORIE, HW_PEDONE, HW_AUTO } from './config.js?v=7';

const cento = x => Math.max(0, Math.min(100, x));
const quota = a => a.reduce((s, v) => s + (v ? 1 : 0), 0) / a.length;

// Rapporto altezza/distanza: pieno tra 0,5 e 3, nullo sotto 0,1, metà da 6 in su.
export function scalaRaggio(r) {
  if (r <= 0.1) return 0;
  if (r < 0.5) return (r - 0.1) / 0.4;
  if (r <= 3) return 1;
  if (r < 6) return 1 - (r - 3) / 6;
  return 0.5;
}

export function scala(d, h, raggio) {
  let somma = 0, n = 0;
  d.forEach((v, k) => { if (v < raggio && h[k] > 0) { somma += scalaRaggio(h[k] / Math.max(v, 0.1)); n++; } });
  return n ? somma / n * 100 : null;
}

export function quiete(strada) {
  if (strada?.q == null) return null;
  return cento(strada.bz == null ? strada.q : 0.6 * strada.q + 0.4 * (100 - strada.bz));
}

export function negozi(luoghi) {
  if (!luoghi) return null;
  const categorie = new Set(luoghi.map(l => l.cat)).size;
  return 60 * Math.min(1, luoghi.length / SOGLIE.luoghiPieni) + 40 * Math.min(1, categorie / SOGLIE.categoriePiene);
}

export function votoPesato(voci) {
  let somma = 0, pesi = 0;
  for (const { id, peso } of VOCI) if (voci[id] != null && peso) { somma += peso * voci[id]; pesi += peso; }
  return pesi ? somma / pesi : null;
}

export const giudizio = voto => (voto == null ? null : [...GIUDIZI].reverse().find(g => voto >= g.da));

// `punto` = {d, h} dell'isovista; il resto viene dai dati attorno (null = dato non disponibile).
export function vociPunto({ d, h }, { raggio, alberiPer100, toccaVerde, strada, luoghi, acqua }) {
  const voci = {
    verde: alberiPer100 == null || !toccaVerde ? null
      : 60 * Math.min(1, alberiPer100 / SOGLIE.alberi) + 40 * Math.min(1, quota(toccaVerde) / SOGLIE.verdeRaggi),
    quiete: quiete(strada),
    scala: scala(d, h, raggio),
    chiusura: d.reduce((s, v) => s + (v < raggio ? 1 : 0), 0) / d.length * 100,
    acqua: acqua ? 100 * Math.min(1, quota(acqua) / SOGLIE.acquaRaggi) : null,
    psico: null,
    negozi: negozi(luoghi),
  };
  return { voci, voto: votoPesato(voci) };
}

// «Cosa dice la bussola»: frasi da regole sui dati. `luoghi` = quelli visibili (null = dato non disponibile).
export const COME = { sopra: 'sopra i tetti', ingresso: 'l’ingresso' };

export function frasi(p, luoghi, segnalati = []) {
  const out = [p.voto == null ? 'Dati insufficienti per un giudizio.'
    : `Per una passeggiata in città il punto risulta di qualità ${giudizio(Math.round(p.voto)).testo} (${Math.round(p.voto)}/100).`];
  if (HW_PEDONE.includes(p.hw)) out.push('Strada pedonale o sentiero: lo spazio è per chi cammina.');
  else if (p.hw === 'living_street') out.push('Strada a precedenza pedonale, aperta anche alle auto.');
  else if (HW_AUTO.includes(p.hw)) out.push('Strada carrabile: lo spazio si condivide con le auto.');
  if (!luoghi) out.push('Negozi e servizi: dato non disponibile.');
  else if (!luoghi.length) out.push(`Nessun negozio o servizio visibile entro ${SOGLIE.luoghi} m.`);
  else {
    const tipi = Object.entries(CATEGORIE).map(([k, c]) => [luoghi.filter(l => l.cat === +k).length, c.nome]).filter(x => x[0]).map(x => x.join(' '));
    out.push(`${luoghi.length === 1 ? '1 luogo visibile' : `${luoghi.length} luoghi visibili`} entro ${SOGLIE.luoghi} m: ${tipi.join(', ')}.`);
  }
  const chiusura = p.apertura < 10 ? 'Spazio chiuso' : p.apertura < 35 ? 'Spazio parzialmente chiuso' : 'Spazio aperto';
  out.push(`${chiusura}: vedi il ${Math.round(p.apertura)}% del cerchio di 100 m.`);
  if (p.voci.verde != null && p.voci.verde < 10) out.push('Poco verde mappato: OpenStreetMap è incompleto, alberi e aiuole possono mancare.');
  if (p.voci.acqua > 0) out.push('Da questo punto si vede il mare.');
  for (const [classe, titolo] of [['monumenti', 'Monumenti e luoghi in vista'], ['uffici', 'Uffici comunali in vista']]) {
    const nomi = segnalati.filter(s => s.classe === classe).map(s => breve(s.nome) + (COME[s.modo] ? ` (${COME[s.modo]})` : ''));
    if (nomi.length) out.push(`${titolo}: ${nomi.slice(0, 5).join(', ')}${nomi.length > 5 ? ` e altri ${nomi.length - 5}` : ''}.`);
  }
  return out;
}
