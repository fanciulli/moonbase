# Moonbase: contesto per Claude

Questo file è la memoria condivisa del progetto tra le sessioni di Claude
(chat su claude.ai, Claude dentro VS Code, ecc.). **Leggilo all'inizio di ogni
sessione e aggiornalo** quando prendi decisioni, completi passi della roadmap o
scopri qualcosa di utile. I dettagli stanno in `.claude/docs/`:

- `docs/game-design.md`: analisi iniziale e idee di game design
- `docs/roadmap.md`: fasi, stato di avanzamento, prossimi passi
- `docs/decisioni.md`: registro delle decisioni tecniche con la motivazione

## Il progetto
Videogioco per MacBook in stile Sim City ambientato sulla Luna: costruzione e
gestione di una base lunare, vista isometrica, grafica **pixel art**.
Progetto personale di Massimiliano (sviluppatore backend/cloud esperto: niente
spiegazioni di base, si può andare dritti al punto). Si lavora in italiano.

## Ambiente di sviluppo
- Il codice vive sul **Mac mini remoto**; Massimiliano usa VS Code collegato via SSH.
- Il dev server Vite gira sul Mac mini (`npm run dev`, porta 5173, `host: true`)
  e si apre dal MacBook grazie al port forwarding di VS Code.
- Distribuzione prevista: container Docker (build statica servita da nginx);
  in futuro eventualmente app macOS con Tauri.

## Stack
- TypeScript (strict) + **PixiJS v8** (WebGL), build con **Vite**, test con **Vitest**.
- Nessun motore di gioco: architettura scritta a mano.

## Comandi
| Comando | Cosa fa |
|---|---|
| `npm run dev` | dev server con ricarica automatica |
| `npm test` | test unitari (vitest) |
| `npm run typecheck` | controllo dei tipi |
| `npm run build` | typecheck + build in `dist/` |
| `docker build -t moonbase .` / `docker run -p 8080:80 moonbase` | immagine e avvio su http://localhost:8080 |

Nota: nell'ambiente cloud di Claude `npm install` con npm 10 falliva con un bug
di arborist (`reading 'edgesOut'`); `npx npm@11 install` funziona. `npm ci` con npm 10 va bene.

## Architettura (src/)
- `core/`: logica pura, **senza dipendenze da PixiJS o dal DOM**, coperta da test.
  - `iso.ts`: proiezione isometrica 2:1, tile 32x16 px. `tileToWorld(x,y)` restituisce
    il vertice superiore del rombo; `worldToTile` è l'inversa. x va verso destra-basso,
    y verso sinistra-basso.
- `render/`: tutto ciò che usa PixiJS.
  - `palette.ts`: **tutti** i colori del gioco.
  - `pixelTiles.ts`: texture pixel art generate proceduralmente su canvas
    (rombo con linea 2:1, varianti di regolite, contorno di evidenziazione, bordi della mappa).
  - `IsoGrid.ts`: griglia di sprite in ordine di profondità (x+y), layer tile + overlay.
  - `Camera.ts`: pan e zoom.
- `main.ts`: bootstrap dell'app, collega griglia, camera e HUD.
  Espone `window.moonbase` per il debug da console.

## Convenzioni
- **Pixel perfect:** `TextureStyle.defaultOptions.scaleMode = 'nearest'`, zoom solo
  intero (1x..8x), posizione della camera arrotondata al pixel, `roundPixels: true`.
- La simulazione (in futuro) va in `core/`, a passi fissi e separata dal rendering.
- Commenti e testi dell'interfaccia in italiano; identificatori in inglese.
- Commit piccoli con messaggi descrittivi in italiano.
- Controlli pensati per il trackpad del MacBook: trascinamento o scroll a due dita
  per il pan, pinch (wheel + ctrlKey) o +/- per lo zoom, frecce/WASD per il pan.
