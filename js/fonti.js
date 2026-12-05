import { creaGalleria } from './galleria.js';
// Modale «Fonti e documenti»: legge data/fonti.json e costruisce l'elenco senza innerHTML.
const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };

// Sigle di licenza riconosciute nel testo di «licenza» → pagina ufficiale del testo
const LICENZE = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/deed.it',
  'ODbL': 'https://opendatacommons.org/licenses/odbl/1-0/',
  'BSD 3-Clause': 'https://opensource.org/license/bsd-3-clause',
  'MIT': 'https://opensource.org/license/mit',
};
const RE_LICENZE = new RegExp(`(${Object.keys(LICENZE).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
function rigaLicenza(testo) {
  const div = el('div', 'fonti-licenza');
  div.append('Licenza: ');
  testo.split(RE_LICENZE).forEach(pezzo => {
    if (LICENZE[pezzo]) { const a = el('a', '', pezzo); a.href = LICENZE[pezzo]; a.target = '_blank'; a.rel = 'noopener noreferrer'; div.append(a); }
    else if (pezzo) div.append(pezzo);
  });
  return div;
}

export function creaFonti(base = '') {
  const dlg = document.getElementById('fonti');
  const corpo = document.getElementById('fonti-corpo');
  let caricato = false;

  async function carica() {
    if (caricato) return;
    try {
      const d = await (await fetch(`${base}data/fonti.json`)).json();
      corpo.replaceChildren(el('p', 'fonti-nota', d.nota), ...d.gruppi.map(g => {
        const sez = el('section', 'fonti-gruppo');
        sez.append(el('h3', '', g.titolo));
        const ul = el('ul', 'fonti-elenco');
        for (const v of g.voci) {
          const li = el('li');
          const nome = el('div', 'fonti-nome');
          if (v.url && /^https?:\/\//.test(v.url)) {
            const a = el('a', '', v.nome); a.href = v.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; nome.append(a);
          } else nome.textContent = v.nome;
          li.append(nome, el('div', 'fonti-ente', v.ente), el('div', 'fonti-uso', v.uso), rigaLicenza(v.licenza));
          ul.append(li);
        }
        sez.append(ul);
        return sez;
      }));
      caricato = true;
    } catch (e) {
      corpo.replaceChildren(el('p', 'fonti-nota', 'Elenco delle fonti non disponibile.'));
    }
  }

  creaGalleria(document.getElementById('info-guida'));
  // Indice in due colonne, costruito dai titoli della guida (così non resta indietro); niente href: l'indirizzo della pagina porta la posizione della mappa
  const guida = document.getElementById('info-guida');
  const titoli = [...guida.querySelectorAll('h3')];
  const indice = document.createElement('nav');
  indice.className = 'guida-indice'; indice.setAttribute('aria-label', 'Indice della guida');
  const elenco = document.createElement('ol');
  titoli.forEach((h, n) => {
    h.id = `guida-${n + 1}`; h.tabIndex = -1;
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.textContent = h.textContent.replace(/^\d+(\s*bis)?\.\s*/, '');
    b.addEventListener('click', () => {
      h.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      h.focus({ preventScroll: true });
    });
    li.append(b); elenco.append(li);
  });
  indice.append(elenco);
  const lead = guida.querySelector('.guida-lead');
  if (lead && titoli.length) lead.after(indice);
  const corpoInfo = document.getElementById('corpo-info');
  const cima = document.getElementById('info-cima');
  corpoInfo.addEventListener('scroll', () => { cima.hidden = corpoInfo.scrollTop <= 120; }, { passive: true });
  cima.addEventListener('click', () => {
    corpoInfo.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    corpoInfo.focus({ preventScroll: true });  // il bottone sta per sparire: il fuoco passa al contenuto
  });
  const schede = [...document.querySelectorAll('#schede-info button')];
  const scheda = (quale) => {
    for (const b of schede) {
      b.setAttribute('aria-pressed', String(b.dataset.info === quale));
      document.getElementById(`info-${b.dataset.info}`).hidden = b.dataset.info !== quale;
    }
    corpoInfo.scrollTop = 0;
    cima.hidden = true;
  };
  // prima si apre, poi si sceglie la scheda: a finestra chiusa lo scorrimento non si può riportare in cima
  const apri = (quale = 'guida') => { carica(); if (dlg.open) dlg.close(); dlg.showModal(); scheda(quale); };
  const chiudi = () => dlg.close();
  for (const b of document.querySelectorAll('[data-apri-fonti]')) b.addEventListener('click', () => apri('fonti'));
  for (const b of schede) b.addEventListener('click', () => scheda(b.dataset.info));
  document.getElementById('fonti-chiudi').addEventListener('click', chiudi);
  // un clic sullo sfondo chiude; quello sul margine interno della finestra no
  dlg.addEventListener('click', e => {
    const r = dlg.getBoundingClientRect();
    if (e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) chiudi();
  });
  return { apri, chiudi };
}
