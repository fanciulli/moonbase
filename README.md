# Moonbase

Isometric pixel art lunar base simulator, in the style of Sim City.

## Development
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

## Controls
- Drag or two-finger scroll: move the view
- Pinch or `+` / `-`: zoom
- Arrows or WASD: move the view
- **Build** (top right): open the building catalog; pick a building, then click a tile to place it
- Esc or right-click: cancel placement
- Tile info (bottom left): what is on the tile under the pointer, with its figures
- **Help** (top right): the game rules, also in [`docs/game-rules.md`](docs/game-rules.md)
- **Save / Load** (top right): download the game as a JSON file, or load one
- Speed selector (top right): pause, normal (1 day every 5 s), fast (2.5 s), max (1 s); the current date is shown next to it
- Credits (top left): you start with 1000; each building has a cost; every month colonists pay 0.1 credits each in taxes
- Colony triangle (bottom right): colonists and power consumption (residences and commercial units use power).
  Red border = alarm (not enough housing, or more power used than produced), yellow = warning (jobs for
  less than 60% of the colonists). Click it for the colony status. The game is over at 30% over the housing
  capacity, or when there are jobs for less than half of the colonists

Project context for Claude lives in [`.claude/`](.claude/CLAUDE.md).
