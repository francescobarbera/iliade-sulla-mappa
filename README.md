# L'Iliade sulla mappa

Atlante interattivo per studiare l'Iliade. I contenuti sono basati sulle **pp. 72–75** del libro di testo («UNITÀ 2 – L'epica classica – Iliade»).

È un progetto di studio, non un sito ufficiale del libro né un riassunto di film come _Troy_.

## Cosa fa

- Mostra l'antefatto e i 51 giorni su una mappa a schermo intero.
- Alla prima visita spiega, in tre frasi, cosa si vede e cosa si può fare.
- Mostra una didascalia «Cosa vedi» per ogni tappa, senza aprire i dettagli.
- Lascia scorrere la linea del tempo: le pedine si spostano da una tappa all'altra.
- Spiega i collegamenti «Perché succede», nella forma «X, quindi Y», con la pagina.
- Ferma il racconto su quattro domande «Fermati e rifletti», poi mostra cosa dice il libro.
- Apre i dettagli della tappa e le schede dei personaggi.
- Il pulsante «?» riapre le istruzioni. La chiusura del benvenuto e il suggerimento sul cursore restano nel browser, senza cookie.

Ogni voce dei dati indica la pagina di provenienza. I fatti e le scelte di contenuto sono in [CONTENT_NOTES.md](CONTENT_NOTES.md).

L'indirizzo può indicare lo stato: `?day=N&why=1&ask=ID`.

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
npm run build
```

Lo smoke test usa Chrome o Chromium già installato.

## Privacy

Sito statico, senza backend, cookie, analytics o richieste a terzi. Il browser può ricordare solo che il benvenuto è stato chiuso e che il suggerimento sul cursore è già comparso. I caratteri sono ospitati nel repository. La Content-Security-Policy è nel tag meta della pagina.

## Pubblicazione

Il workflow Pages è pronto per `iliade.barbera.me`, ma la pubblicazione resta una decisione separata: questo repository non attiva GitHub Pages da solo.
