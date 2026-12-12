// Rilievo colorato: acceso di default solo nel tab «Scheda»; negli altri tab solo se l'utente lo chiede. Scelta per tab, puro.
export const predefinitoRilievo = tab => tab === 'scheda';

export function creaSceltaRilievo() {
  const scelte = new Map();
  const acceso = tab => scelte.get(tab) ?? predefinitoRilievo(tab);
  return {
    acceso,
    imposta: (tab, on) => { scelte.set(tab, !!on); },
    perLink: tab => (acceso(tab) === predefinitoRilievo(tab) ? undefined : acceso(tab) ? 1 : 0),
  };
}
