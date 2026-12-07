# Registro delle decisioni

| Data | Decisione | Motivazione |
|---|---|---|
| 2026-12-07 | Stack TypeScript + PixiJS + Vite (niente Godot né SpriteKit) | Lo sviluppo avviene via SSH sul Mac mini: il dev server con port forwarding permette di vedere il gioco subito sul MacBook. Il pacchetto in un container Docker è semplice. |
| 2026-12-07 | Grafica in pixel art | Scelta di Massimiliano. |
| 2026-12-07 | Tile 32x16, proiezione 2:1 | Standard della pixel art isometrica: le linee a 2 pixel orizzontali per 1 verticale restano pulite. |
| 2026-12-07 | Texture generate proceduralmente su canvas | Per ora nessun asset esterno; in seguito si potranno sostituire con spritesheet disegnati a mano (es. con Aseprite). |
| 2026-12-07 | Zoom solo intero, posizione arrotondata | Nitidezza della pixel art. |
| 2026-12-07 | Bordo della griglia: ogni tile disegna solo i due lati superiori | Evita linee doppie tra tile adiacenti; il perimetro inferiore della mappa usa sprite di bordo dedicati. |
