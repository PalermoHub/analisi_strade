# Salite e discese di Palermo

Mappa interattiva dei **profili altimetrici di strade e sentieri di Palermo**: si clicca una via e il profilo compare sulla mappa, come una fascia raddrizzata accanto al percorso, con lunghezza, salita, discesa e pendenza di ogni tratto.

**Sito online:** <https://palermohub.github.io/analisi_strade/>

Un progetto di [OpenDataSicilia](https://www.opendatasicilia.it/) · PalermoHub.

<img width="1920" height="1080" alt="2026-12-05_18h33_23" src="https://github.com/user-attachments/assets/f04f158d-d600-478c-a838-c10aa6fb07d1" />
---
<img width="1920" height="1080" alt="2026-12-05_18h31_47" src="https://github.com/user-attachments/assets/b49a0a78-c025-4671-a332-a8df3524013e" />

## Cosa si può fare

- **Scheda**: profilo di una via, con due cerchi da trascinare per scegliere un tratto (lunghezza, salita, discesa, pendenza media e massima) e una sonda che legge la quota. Le strade sono colorate per pendenza media (soglie 5 / 8 / 12 %).
- **Vista 3D**: terreno dal modello digitale a 5 m, rilievo ombreggiato e profilo come «tenda» lungo il tracciato.
- **Vista (isoviste)**: che cosa si vede ogni 5 m lungo la via, fino a 100 m tra gli edifici; bussola con verde, quiete, scala umana, chiusura, mare, negozi e le direzioni in cui si prosegue, voto 0–100 punto per punto. Trascinando il punto su un’altra strada, tutta l’analisi passa a quella via. In mappa i simboli di negozi, servizi, monumenti e uffici comunali in vista, con tooltip e scheda (monumenti e uffici fuori dal voto). Calcolo nel browser.
- **Accessibilità**: indice di accessibilità universale per via (pendenza, fondo stradale) e priorità pesata per residenti piccoli e anziani e per i luoghi vicini.
- **Dove arrivo**: si tocca un punto e si colorano le strade raggiungibili a piedi entro un tempo scelto.
- **Isocrone**: persone entro 5, 10, 15 minuti a piedi da fermate, scuole, pronto soccorso, con e senza pendenza (tempi di Tobler).
- **Percorso**: percorso in carrozzina o con il passeggino tra due punti, con pendenza massima regolabile.
- **Incidenti**: incidenti stradali 2015–2023 per classe di pendenza.
- **Come è stato misurato**: metodo, limiti e fonti, anche dentro l'app.
- Ricerca per circoscrizione, quartiere, UPL, via, sentiero e numero civico; filtro per classe di pendenza dalla legenda; posizione della mappa e vista nell'indirizzo, con pulsante **Condividi**.

## Aprirlo in locale

È un sito statico, senza build:

```
python3 -m http.server 8765
```

poi `http://localhost:8765/`. Serve una connessione per la mappa base.

## Cosa c'è nel repository

| Cartella | Contenuto |
| --- | --- |
| `index.html`, `css/`, `js/` | l'app (MapLibre GL JS, JavaScript senza framework) |
| `data/` | strade, sentieri e profili (`data/profili/`, un file per via, caricato al click), indici, isocrone, incidenti, fonti |
| `tiles/` | tile del terreno (`terrain/`, Terrarium) e del rilievo ombreggiato (`dem/`), zoom 8–15 |
| `img/` | logo e immagini della guida |

Gli script di elaborazione (Python), i dati grezzi e le note di lavoro non sono pubblicati qui.

## Dati e fonti

| Dato | Fonte | Licenza |
| --- | --- | --- |
| Strade, sentieri, aree pedonali | © contributori OpenStreetMap | ODbL |
| Quote | HR-DTM-5m, modello digitale del terreno a 5 m (Panza et al. 2026) | CC BY 4.0 |
| Alberi, aree verdi, costa (isoviste) | © contributori OpenStreetMap | ODbL |
| Monumenti e sedi degli uffici comunali (isoviste) | Portale del Turismo e sito del Comune di Palermo, mappa monumentale di M. Petrucci, via [Palermo Digital Twin](https://palermodigitaltwin.opendatasicilia.it/) | da verificare |
| Edifici per le isoviste | `edificato.pmtiles` del progetto [palermo_popolazione](https://github.com/gbvitrano/palermo_popolazione) | da verificare |
| Qualità delle strade, negozi e servizi (isoviste) | [Palermo Digital Twin](https://palermodigitaltwin.opendatasicilia.it/), camminabilità Walkably e luoghi OSM | ODbL |
| Numeri civici | ANNCSU (Agenzia delle Entrate e ISTAT) | CC BY 4.0 |
| Residenti | ISTAT, Censimento permanente 2021 | CC BY 4.0 |
| Incidenti stradali 2015–2023 | open data | CC BY 4.0 |
| Mappa base | OpenFreeMap (Positron), © OpenMapTiles, dati OpenStreetMap | ODbL / CC BY 4.0 |

L'elenco completo, con gli enti e le licenze ancora **da verificare** (fermate, scuole, pronto soccorso, confini), è in `data/fonti.json` e nella finestra «Fonti e documenti» dell'app. Le soglie di pendenza seguono il DM 236/1989, il DM 557/1999 e il DM 6792/2001.

## Limiti da conoscere

- Il modello del terreno è «nudo»: ponti, viadotti e sottopassi risultano appiattiti sul terreno.
- Fuori dalla copertura del modello le quote mancano e il profilo si interrompe.
- Non c'è una quota di riferimento indipendente (GNSS, caposaldi): il profilo coincide con il modello, non è detto che il modello sia esatto.
- Le strade con lo stesso nome formano una sola via nel grafico; le carreggiate parallele contano una volta.
- Indici e priorità sono stime di supporto alla lettura, non misure ufficiali; pesi e soglie vanno concordati con chi li usa.
- Le isoviste sono in pianta: muri di cinta, vegetazione, auto e terreno non bloccano la vista (solo per monumenti e uffici si controlla anche se l’edificio spunta sopra i tetti, con la quota del suolo dal DTM, o se se ne vede un ingresso noto, da `data/isoviste_accessi.json`); il voto è un modello nostro, non verificato sul posto. Gli edifici, la qualità delle strade e i luoghi si leggono in linea da altri progetti.
- Verificato solo con Chromium a 1280 e 375 px; il tocco su dispositivo reale non è stato provato.

## Licenza

Codice sotto [licenza MIT](LICENSE). I dati restano sotto le licenze delle rispettive fonti (vedi sopra).
