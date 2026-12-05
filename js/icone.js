// Icone a tratto (24×24, currentColor) per i pulsanti del pannello destro: si scorrono più in fretta del testo.
const svg = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const RUOTE = '<circle cx="6" cy="16.5" r="3.2"/><circle cx="18" cy="16.5" r="3.2"/><path d="M6 16.5l3.5-7h5l3.5 7M9.5 9.5l3 7M13.5 6.5h2.5"/>';
const PIN = '<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>';

export const ICONE = Object.fromEntries(Object.entries({
  // mezzi
  piedi: '<circle cx="13" cy="4.5" r="1.7"/><path d="M9.5 21l2.3-6-2.3-3 1.2-5 3.3 1 2.3 3.2 2.2.8M11.8 15l3.2 2.2.6 3.8"/>',
  carrozzina: '<circle cx="10" cy="4.5" r="1.7"/><path d="M10 8v6h5l3 5M10 11h5M7.5 11.5a5 5 0 1 0 6.5 6.5"/>',
  bici: RUOTE,
  ebike: RUOTE + '<path d="M14 1.5l-2.5 3.5h3L12 8.5"/>',
  camion: '<path d="M2 7h11v9H2zM13 10h4l3 3v3h-7"/><circle cx="6.5" cy="18" r="1.7"/><circle cx="16.5" cy="18" r="1.7"/>',
  // servizi
  fermata: '<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11h14M8 20v-3M16 20v-3"/><circle cx="8.5" cy="14" r=".6"/><circle cx="15.5" cy="14" r=".6"/>',
  scuola: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5"/>',
  ps: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
  uffici: '<path d="M3 9l9-5 9 5M5 9v10M9 9v10M15 9v10M19 9v10M3 20h18"/>',
  monumenti: '<path d="M12 3l3 4v13H9V7zM6 20h12"/>',
  // persone
  gente: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M16 5.500a3 3 0 0 1 0 5.500M18 14.500c2 .7 3.500 2.700 3.500 5.500"/>',
  anziano: '<circle cx="11" cy="4.500" r="1.700"/><path d="M10 21l1-7-2-3 2-4 3 2 1.500 3M16.500 11.500V21"/>',
  bambino: '<circle cx="12" cy="6" r="2"/><path d="M12 9v6M8 11l4-1 4 1M10 21l2-6 2 6"/>',
  borse: '<path d="M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0"/>',
  custom: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4"/>',
  // misure e viste
  orologio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  piano: '<path d="M3 12h18M15 8l4 4-4 4"/>',
  pendenza: '<path d="M3 18L21 7M3 18h18"/>',
  perso: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
  quota: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.200"/><circle cx="17" cy="17" r="2.200"/>',
  senza: '<circle cx="12" cy="12" r="9"/><path d="M5.700 5.700l12.600 12.600"/>',
  barriera: '<path d="M12 3l10 18H2zM12 10v5M12 18h.01"/>',
  bersaglio: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  righello: '<path d="M3 9h18v6H3zM7 9v3M11 9v2M15 9v3M19 9v2"/>',
  somma: '<path d="M18 5H6l7 7-7 7h12"/>',
  // territorio
  circ: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/>',
  quart: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
  upl: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/>',
  // strade
  strade: '<path d="M8 3L5 21M16 3l3 18M12 4v3M12 11v3M12 18v3"/>',
  principali: '<path d="M3 7h18M3 17h18M5 12h3M11 12h3M17 12h2"/>',
  locali: '<path d="M12 21v-8M12 13L6 6M12 13l6-7"/>',
  // azioni
  partenza: PIN,
  arrivo: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  inverti: '<path d="M7 4l-4 4 4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  azzera: '<path d="M3 12a9 9 0 1 0 3-6.700M3 4v5h5"/>',
  spunta: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  scarica: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  elenco: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  mappa: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
}).map(([k, v]) => [k, svg(v)]));

// Antepone l'icona a un pulsante di solo testo; il testo resta in un contenitore che si accorcia con «…» senza spingere fuori l'icona.
export function conIcona(b, nome) {
  if (!ICONE[nome]) return b;
  const t = document.createElement('span'); t.className = 'ico-t'; t.textContent = b.textContent;
  const i = document.createElement('span'); i.className = 'ico'; i.innerHTML = ICONE[nome];
  b.replaceChildren(i, t); return b;
}
export const icona = nome => { const i = document.createElement('span'); i.className = 'ico'; i.innerHTML = ICONE[nome]; return i; };
