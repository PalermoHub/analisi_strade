// Circoscrizione, quartiere e UPL di un punto: point-in-polygon sui poligoni di data/territori.geojson (solo Polygon).
const inAnello = (a, { lng, lat }) => {
  let d = false;
  for (let j = 0, k = a.length - 1; j < a.length; k = j++) {
    const [xi, yi] = a[j], [xk, yk] = a[k];
    if ((yi > lat) !== (yk > lat) && lng < (xk - xi) * (lat - yi) / (yk - yi) + xi) d = !d;
  }
  return d;
};

export function territorioDi(features, ll) {
  const trova = livello => features.find(f => {
    if (f.properties.livello !== livello) return false;
    const [fuori, ...buchi] = f.geometry.coordinates;
    return inAnello(fuori, ll) && !buchi.some(b => inAnello(b, ll));
  })?.properties.nome;
  return { circ: trova('circ'), quart: trova('quart'), upl: trova('upl') };
}
