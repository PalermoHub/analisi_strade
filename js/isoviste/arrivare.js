// Link che apre il navigatore del telefono (o Google Maps sul web) col percorso a piedi fino al luogo.
// Senza `origin` la partenza è la posizione di chi tocca, non il punto dell'isovista.
export function comeArrivare({ lonlat, porte }) {
  const [lon, lat] = porte?.[0] ?? lonlat;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}&travelmode=walking`;
}
