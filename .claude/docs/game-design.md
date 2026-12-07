# Game design: analisi iniziale (7 dicembre 2026)

## Concetto
Gestionale/city builder isometrico: si costruisce una base lunare autosufficiente.

## Elementi lunari distintivi
- **Risorse:** energia, ossigeno, acqua (dal ghiaccio nei crateri polari), cibo,
  regolite (materiale da costruzione), elio-3 (risorsa pregiata o da esportare).
- **Ciclo giorno/notte lunare:** circa 14 giorni terrestri di luce e 14 di buio.
  Il solare si ferma di notte: servono accumulo, reattori o un sito vicino ai poli.
  È il cuore della strategia.
- **Edifici:** habitat, moduli/corridoi pressurizzati (al posto delle strade), pannelli
  solari, reattore, serre idroponiche, estrattori, raffinerie, depositi, piattaforma di
  atterraggio, laboratori.
- **Coloni:** bisogni (aria, cibo, spazio, morale), ruoli lavorativi, crescita.
- **Economia:** rifornimenti dalla Terra costosi e lenti; obiettivo autosufficienza ed export.
- **Rischi:** micrometeoriti, brillamenti solari (servono rifugi), guasti, depressurizzazione.

## Sistemi tecnici previsti
1. Mappa a tile isometrica (FATTO: griglia vuota)
2. Camera e input (FATTO: pan/zoom)
3. Simulazione a passi fissi separata dal rendering (velocità/pausa)
4. Reti di distribuzione (energia, ossigeno) come grafi di edifici collegati
5. Agenti e pathfinding A* sulla griglia
6. UI/HUD: barre risorse, menu costruzione, pannelli info, grafici
7. Salvataggio/caricamento (stato serializzato in JSON)
8. Audio

## Domande ancora aperte
- Tono: realistico "hard sci-fi" o più arcade?
- Modalità: sandbox libera e/o scenari con obiettivi?
