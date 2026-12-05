// Galleria delle immagini della Guida: un clic sull'immagine la apre a schermo intero, con frecce, contatore e didascalia.
// Tastiera: ← → per scorrere, Esc per chiudere (chiude solo la galleria, non la guida sotto).
export function creaGalleria(radice) {
  const dlg = document.getElementById('galleria');
  const img = dlg.querySelector('img'), did = dlg.querySelector('figcaption'), cont = dlg.querySelector('.gal-cont');
  const figure = [...radice.querySelectorAll('figure')];
  let i = 0;
  const mostra = n => {
    i = (n + figure.length) % figure.length;
    const f = figure[i], src = f.querySelector('img');
    img.src = src.currentSrc || src.src; img.alt = src.alt;
    did.textContent = f.querySelector('figcaption')?.textContent || '';
    cont.textContent = `${i + 1} / ${figure.length}`;
  };
  figure.forEach((f, n) => {
    const im = f.querySelector('img');
    im.tabIndex = 0; im.setAttribute('role', 'button'); im.title = 'Clic per ingrandire';
    const apri = () => { mostra(n); if (!dlg.open) dlg.showModal(); };
    im.addEventListener('click', apri);
    im.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apri(); } });
  });
  dlg.querySelector('.gal-prec').addEventListener('click', () => mostra(i - 1));
  dlg.querySelector('.gal-succ').addEventListener('click', () => mostra(i + 1));
  dlg.querySelector('.gal-x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.tagName === 'FIGURE') dlg.close(); });
  dlg.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { mostra(i - 1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { mostra(i + 1); e.preventDefault(); }
  });
  dlg.addEventListener('close', () => { img.removeAttribute('src'); });
}
