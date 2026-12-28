# L'Iliade sulla mappa

Atlante interattivo per studiare l'Iliade. I contenuti sono basati sulle **pp. 72–75** del libro di testo («UNITÀ 2 – L'epica classica – Iliade»).

È un progetto di studio, non un sito ufficiale del libro né un riassunto di film come _Troy_.

## Cosa fa

- Mostra l'antefatto sulla mappa dell'Egeo e i giorni della guerra sulla mappa di Troia.
- Permette di avanzare e tornare indietro tra le tappe.
- Apre schede dei personaggi, l'elenco e le relazioni.
- Ha una modalità ripasso con domande lampo.

Ogni voce dei dati indica la pagina di provenienza. I fatti e le scelte di contenuto sono in [CONTENT_NOTES.md](CONTENT_NOTES.md).

## Come aprirlo

Serve un piccolo server locale, perché la pagina carica i dati e i moduli JavaScript.

```bash
python3 -m http.server 4173
```

Poi apri [http://127.0.0.1:4173](http://127.0.0.1:4173).

In alternativa: `npm start`.

## Controlli

```bash
npm ci
npm run lint
npm test
npm run smoke
```

Lo smoke test usa Chrome o Chromium già installato.

## Privacy

Sito statico, senza backend, cookie, analytics o richieste a terzi. I caratteri sono ospitati nel repository. La Content-Security-Policy è nel tag meta della pagina.

## Pubblicazione

Il workflow Pages è pronto per `iliade.barbera.me`, ma la pubblicazione resta una decisione separata: questo repository non attiva GitHub Pages da solo.
