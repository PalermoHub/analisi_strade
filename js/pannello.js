// Pannello a destra: si apre e si chiude con la linguetta (o con S) e si regola fra 400 e 500 px.
// Il pannello toglie larghezza alla mappa (non la copre): un ResizeObserver chiama map.resize(),
// cosi' controlli, scala, ricerca e fascia restano sempre visibili.
export const MIN_W = 400, MAX_W = 500;
const CH_APERTO = 'analisi-strade-scheda', CH_W = 'analisi-strade-scheda-w';
export const limita = w => Math.min(Math.max(Math.round(w) || 440, MIN_W), MAX_W);

export function creaPannello({ area, mappaWrap, linguetta, grip, chiudi, onCambio }) {
  const mobile = () => matchMedia('(max-width:640px)').matches;
  let aperto, w = 440;
  try { w = limita(+localStorage.getItem(CH_W)); aperto = localStorage.getItem(CH_APERTO) ?? (mobile() ? 'no' : 'si'); aperto = aperto === 'si'; }
  catch { aperto = !mobile(); }

  function applica(salva = true) {
    area.style.setProperty('--pw-w', `${w}px`);
    area.style.setProperty('--pw', aperto ? `${w}px` : '0px');
    area.classList.toggle('dx-aperto', aperto);
    linguetta.setAttribute('aria-expanded', String(aperto));
    grip.setAttribute('aria-valuenow', String(w));
    document.getElementById('dx').inert = !aperto;
    if (salva) try { localStorage.setItem(CH_APERTO, aperto ? 'si' : 'no'); localStorage.setItem(CH_W, String(w)); } catch { /* memoria non disponibile */ }
    onCambio?.(aperto);
  }
  const imposta = a => { aperto = a; applica(); };
  linguetta.addEventListener('click', () => imposta(!aperto));
  if (chiudi) chiudi.addEventListener('click', () => { imposta(false); linguetta.focus(); });
  addEventListener('keydown', e => {
    if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { imposta(!aperto); }
  });
  let trascina = false;
  grip.addEventListener('pointerdown', e => { trascina = true; grip.setPointerCapture(e.pointerId); area.classList.add('trascina'); });
  grip.addEventListener('pointermove', e => { if (!trascina) return; w = limita(area.getBoundingClientRect().right - e.clientX); applica(false); });
  const fine = () => { if (!trascina) return; trascina = false; area.classList.remove('trascina'); applica(); };
  grip.addEventListener('pointerup', fine); grip.addEventListener('pointercancel', fine);
  grip.addEventListener('keydown', e => {
    const d = e.key === 'ArrowLeft' ? 10 : e.key === 'ArrowRight' ? -10 : 0;
    if (d) { e.preventDefault(); w = limita(w + d); applica(); }
  });
  // la mappa segue la larghezza che resta
  new ResizeObserver(() => onCambio?.(aperto, true)).observe(mappaWrap);
  area.addEventListener('transitionend', () => onCambio?.(aperto, true));
  applica(false);
  return { get aperto() { return aperto; }, imposta, get larghezza() { return w; } };
}
