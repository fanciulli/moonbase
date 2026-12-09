# Roadmap

## Phase 1: Prototype (IN PROGRESS)
- [x] Project setup: Vite + TypeScript + PixiJS, Vitest, Dockerfile
- [x] Empty isometric pixel art grid (64x64 regolith tiles)
- [x] Camera: pan (drag, scroll, keyboard) and integer zoom (pinch, +/-)
- [x] Highlight of the tile under the cursor; tile info triangle (bottom left) replaces the coordinates line
- [x] "Build" button and catalog panel with the first building (Residential)
- [x] Map data model in `core/` (terrain and building for every tile)
- [x] Placement of a building with a semi-transparent preview
- [x] Three residential buildings (Small, Medium, Large)
- [x] Credits: 1000 at start, building costs, error message when credits are short
- [x] Save/load the game to/from a JSON file
- [x] Game time: calendar from 1 Jan 2050 (12 x 30 days), speed selector (pause, 5 s, 2.5 s, 1 s per day)
- [x] Colonists: 100 at start in a Medium Residential, housing capacity, daily growth (1%/month)
- [x] Monthly taxes: 0.1 credits per colonist, rounded down
- [x] Overcrowding warning (Colonists button) and game over at 30% over the housing capacity
- [x] Game rules document (`docs/game-rules.md`) and in-game Help panel
- [x] Solar generators (Small/Medium/Large: 20/100/1000 kW), residences use power; power shortage alarm
- [x] Commercial units (Small/Medium/Large: 20/100/1000 jobs); warning when jobs < 60% of colonists, game over (unemployment) below 50%
- [x] Full-screen colony status (Housing, Power, Jobs) from the colony triangle (bottom right)
- [x] Window animation: lights switching on and off in residences and commercial units (sign lights too)
- [x] Power shortage load shedding: random buildings disconnected (dark, lights off) until consumption fits the generation
- [x] Power cut damage: unpowered buildings get damaged (1/10 per month), explode after 3 months (ruins, 0-100 deaths); repaired when power is back
- [x] Meteorites: 1% per day on a random tile, the building hit becomes ruins, 0-50 deaths on residential/commercial; 1 in 20 is a meteor shower of 5-20
- [x] Messages panel: last 50 messages with game date and time
- [x] Colony ships: one a year for 100 years, announced on 1 Jan, 1000/5000/10000 colonists by colony size
- [x] Demolish tool (lunar bulldozer in the Build panel): removes a whole building, tiles back to regolith
- [x] Multi-tile buildings: small 1x1, medium 2x2, large 4x4; depth sorting by footprint center
- [ ] Terrain: craters, rocks, elevation

## Phase 2: Basic simulation
- [x] Fixed-tick simulation loop, pause/speed (one step per game day)
- [ ] Power and oxygen as networks
- [ ] Lunar day/night cycle

## Phase 3: Colonists
## Phase 4: Economy and events
## Phase 5: Polish (graphics, audio, saves, balancing, final package)
