// Raggio a piedi: Dijkstra a sorgente singola con budget di tempo sul grafo di data/router_rete.json (creaGrafo in js/percorso.js).
// Funzioni pure, testate con node --test. Il tempo di un arco = lunghezza / (velocità · fattore pendenza · fattore scala), più l'attesa ai semafori.
import { Heap, vTobler, pendenzaArco } from './percorso.js';

export const ATTESA_SEMAFORO_S = 20;   // media: scelta editoriale, non misurata
export const FATTORE_SCALE = 0.6;      // sulle scale si va al 60% della velocità di base
// Velocità entro 0,8–1,8 m/s (Giannoulaki e Christoforou, 2024); sono preset editoriali, non misure.
export const PROFILI = {
  medio: { nome: 'Medio', v: 1.4, scale: true },
  bambino: { nome: 'Bambino', v: 1.1, scale: true },
  borse: { nome: 'Incinta / bagagli', v: 1.1, scale: true },
  anziano: { nome: 'Anziano', v: 0.9, scale: true },
  carrozzina: { nome: 'Carrozzina*', v: 1.2, scale: false },
};

// Nodi raggiungibili da `nodo` entro `budget_s`. `semafori`: Set di nodi o null.
// tempi[i] = secondi (Infinity se non raggiunto); dist[i] = metri lungo il cammino più rapido; archi = [[k, t_u, t_v]] per ogni arco con almeno un estremo raggiunto entro il budget.
export function raggio(g, nodo, { budget_s, v, scale, salite, semafori }) {
  const tempi = new Float64Array(g.n).fill(Infinity), dist = new Float64Array(g.n).fill(Infinity), h = new Heap();
  const v0 = vTobler(0);
  tempi[nodo] = 0; dist[nodo] = 0; h.push([0, nodo]);
  while (h.size) {
    const [d, u] = h.pop();
    if (d > tempi[u]) continue;
    for (let i = g.inizio[u]; i < g.inizio[u + 1]; i++) {
      const k = g.voce[i] >> 1, verso = (g.voce[i] & 1) ? -1 : 1, a = g.archi[k];
      if (a[6] === 1 && !scale) continue;
      const w = verso === 1 ? a[1] : a[0];
      const fs = salite ? vTobler(pendenzaArco(a, verso)) / v0 : 1;
      const costo = a[2] / (v * fs * (a[6] === 1 ? FATTORE_SCALE : 1)) + (semafori?.has(w) ? ATTESA_SEMAFORO_S : 0);
      const nd = d + costo;
      if (nd <= budget_s && nd < tempi[w]) { tempi[w] = nd; dist[w] = dist[u] + a[2]; h.push([nd, w]); }
    }
  }
  const archi = [];
  let nodiRaggiunti = 0;
  for (let i = 0; i < g.n; i++) if (tempi[i] !== Infinity) nodiRaggiunti++;
  g.archi.forEach((a, k) => { const tu = tempi[a[0]], tv = tempi[a[1]]; if (tu !== Infinity || tv !== Infinity) archi.push([k, tu, tv]); });
  return { tempi, dist, archi, nodiRaggiunti };
}
