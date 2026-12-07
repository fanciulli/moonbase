# Roadmap

## Phase 1: Prototype (IN PROGRESS)
- [x] Project setup: Vite + TypeScript + PixiJS, Vitest, Dockerfile
- [x] Empty isometric pixel art grid (64x64 regolith tiles)
- [x] Camera: pan (drag, scroll, keyboard) and integer zoom (pinch, +/-)
- [x] Highlight of the tile under the cursor + HUD with coordinates
- [x] "Build" button and catalog panel with the first building (Residential)
- [x] Map data model in `core/` (terrain and building for every tile)
- [x] Placement of a 1x1 building with a semi-transparent preview
- [x] Three residential buildings (Small, Medium, Large), all 1x1
- [x] Credits: 1000 at start, building costs, error message when credits are short
- [x] Save/load the game to/from a JSON file
- [x] Game time: calendar from 1 Jan 2050 (12 x 30 days), speed selector (pause, 5 s, 2.5 s, 1 s per day)
- [x] Colonists: 100 at start in a Medium Residential, housing capacity, daily growth (1%/month)
- [x] Monthly taxes: 0.1 credits per colonist, rounded down
- [x] Overcrowding warning (Colonists button) and game over at 30% over the housing capacity
- [x] Game rules document (`docs/game-rules.md`) and in-game Help panel
- [ ] Multi-tile buildings (footprint larger than 1x1, depth sorting)
- [ ] Terrain: craters, rocks, elevation

## Phase 2: Basic simulation
- [x] Fixed-tick simulation loop, pause/speed (one step per game day)
- [ ] Power and oxygen as networks
- [ ] Lunar day/night cycle

## Phase 3: Colonists
## Phase 4: Economy and events
## Phase 5: Polish (graphics, audio, saves, balancing, final package)
