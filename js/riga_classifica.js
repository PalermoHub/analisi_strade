// Riga di classifica a tre livelli, uguale in tutti i tab: nome + valore grande · barra con scala · riga secondaria.
// `nome` è un nodo o un testo; `barra` è un nodo (di norma la barra .acc-barra, o la serie per anno).
const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };

export function barraPiena(frazione, colore) {
  const b = el('span', 'acc-barra'), i = el('i'); i.style.width = `${Math.round(Math.min(Math.max(frazione, 0), 1) * 100)}%`; if (colore) i.style.background = colore; b.append(i); return b;
}

export function contenutoRiga({ nome, grande, barra, scala, riga }) {
  const testa = el('span', 'acc-testa'), n = typeof nome === 'string' ? el('span', 'acc-nome', nome) : nome;
  testa.append(n, el('span', 'acc-grande', grande));
  const sotto = el('span', 'acc-sotto'); sotto.append(barra, el('span', 'acc-scala', '← ' + scala));
  return [testa, sotto, el('span', 'acc-et', riga)];
}
