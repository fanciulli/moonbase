# Moonbase

Simulatore isometrico in pixel art di una base lunare, in stile Sim City.

## Sviluppo
```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

## Docker
```bash
docker build -t moonbase .
docker run --rm -p 8080:80 moonbase   # http://localhost:8080
```

## Controlli
- Trascinamento o scroll a due dita: sposta la visuale
- Pinch o `+` / `-`: zoom
- Frecce o WASD: sposta la visuale

Il contesto di progetto per Claude è in [`.claude/`](.claude/CLAUDE.md).
