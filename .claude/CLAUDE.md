# Moonbase: context for Claude

This file is the project's shared memory across Claude sessions (chat on
claude.ai, Claude in VS Code, etc.). **Read it at the start of every session and
update it** when you make decisions, complete roadmap steps or learn something
useful. Details live in `.claude/docs/`:

- `docs/game-design.md`: initial analysis and game design ideas
- `docs/roadmap.md`: phases, progress, next steps
- `docs/decisions.md`: log of technical decisions and their rationale

Player-facing rules live in **`docs/game-rules.md`** (repo root, not `.claude/`: it is bundled
into the game and `.claude/` is excluded from the Docker build). **Keep it up to date whenever a
game rule changes** (costs, capacities, taxes, growth, game over, controls).

## The project
A Sim City-style video game for the MacBook set on the Moon: build and manage a
lunar base, isometric view, **pixel art** graphics.
Personal project of Massimiliano (experienced backend/cloud developer: no basic
explanations, get straight to the point).

## Language
- **Everything in the game and in the documentation is in English:** UI labels,
  HUD text, docs, README, code comments, test names, identifiers.
- Conversation with Massimiliano is in Italian.

## Development environment
- The code lives on the **remote Mac mini**; Massimiliano uses VS Code over SSH.
- The Vite dev server runs on the Mac mini (`npm run dev`, port 5173, `host: true`)
  and is opened from the MacBook through VS Code port forwarding.
- Planned distribution: Docker container (static build served by nginx);
  possibly a macOS app with Tauri later on.

## Stack
- TypeScript (strict) + **PixiJS v8** (WebGL), built with **Vite**, tested with **Vitest**.
- No game engine: hand-written architecture.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | dev server with hot reload |
| `npm test` | unit tests (vitest) |
| `npm run typecheck` | type checking |
| `npm run build` | typecheck + build into `dist/` |
| `docker build -t moonbase .` / `docker run -p 8080:80 moonbase` | image and run on http://localhost:8080 |

Note: in Claude's cloud environment `npm install` with npm 10 failed with an
arborist bug (`reading 'edgesOut'`); `npx npm@11 install` works. `npm ci` with npm 10 is fine.

## Architecture (src/)
- `core/`: pure logic, **no dependencies on PixiJS or the DOM**, covered by tests.
  - `iso.ts`: 2:1 isometric projection, 32x16 px tiles. `tileToWorld(x,y)` returns
    the top vertex of the diamond; `worldToTile` is its inverse. x goes bottom-right,
    y goes bottom-left.
  - `buildings.ts`: catalog of buildable buildings (id, name, footprint, cost in credits:
    Small 10, Medium 100, Large 500; housing capacity: Small 20, Medium 100, Large 1000).
  - `calendar.ts`: game calendar from 1 Jan 2050, 12 months x 30 days; time is an integer
    day count since the start (`dateFromDays`/`daysFromDate`, `formatDate` → "1 Jan 2050").
  - `GameClock.ts`: real time → whole game days by speed (`paused`, `normal` 5 s/day,
    `fast` 2.5 s, `max` 1 s); at most 3 days per update.
  - `Colony.ts`: daily births (each colonist 1%/30 per day, binomial,
    **not** capped by housing; `Rng` injectable), `monthlyTax` = floor(colonists / 10),
    `isOvercrowded` (colonists > places), `isOverpopulated` (≥ 30% over the places: game over).
  - `Simulation.ts`: game state advanced one day at a time (`advanceDay()`: births, then
    taxes into the wallet when a month ends). Holds `map`, `wallet`, `day`, `colonists`;
    `overcrowded` / `gameOver` getters; `advanceDay()` does nothing once the game is over.
  - `newGame.ts`: start state: 64x64 map with a Medium Residential at the center,
    1000 credits, 100 colonists, day 0.
  - `Wallet.ts`: player's credits (`STARTING_CREDITS` = 1000), `canAfford`/`spend`/`earn`, `onChange`.
  - `saveGame.ts`: versioned JSON save format (`format: 'moonbase-save'`, `version: 2`,
    credits, date `{year,month,day}`, colonists, map width/height, row-major terrain,
    buildings `{type,x,y}`); `parseSave` validates everything and rebuilds the `GameMap`
    (building ids are reassigned). v1 saves (no date/colonists) still load. Saves already
    past the overcrowding limit are rejected.
  - `GameMap.ts`: map state. Every tile is a `Tile { terrain, building }`;
    `canPlace`/`place` handle the footprint (origin = tile with minimum x and y).
    `housingCapacity`: running total of the places, updated by `place` (O(1) to read; also
    right after a new game or a loaded save, since both build the map through `place`).
- `render/`: everything that uses PixiJS (or canvas to generate textures).
  - `palette.ts`: **all** the game's colors.
  - `pixelTiles.ts`: pixel art textures generated procedurally on canvas
    (diamond with 2:1 lines, regolith variants, highlight outline, map edges).
  - `buildingSprites.ts`: pixel art building sprites built from helpers: `Block` (inset
    diamond extruded into walls), `walls`/`flatRoof`, `onWall`, `windowGrid` (windows, doors,
    bands following the wall slope). `anchor` is the point to align with `tileToWorld(x,y)`.
    Buildings: Small Residential (three small modules in a triangle: miniature Medium blocks, 8x4 px
    footprints, `Block.cx` sets each module's horizontal axis), Medium
    Residential (3 storeys), Large Residential (glass tower with setback and spire). All 1x1 for now.
  - `BuildingLayer.ts`: building sprites (zIndex = x+y depth of the front corner)
    and the 50% "ghost" preview (tinted red if the tile can't be built on).
  - `IsoGrid.ts`: depth-sorted (x+y) sprite grid, tile layer + overlay.
  - `Camera.ts`: pan and zoom.
- `ui/`: DOM UI on top of the canvas. Colors come from the palette as `--ui-*` CSS variables
  set by `theme.ts` (`applyUiColors()`); each module imports its own CSS file (`*.css`).
  - `layout.ts`: `topBar('left'|'right')`, the fixed flex bars at the top; `main.ts` puts the
    HUD elements and the panel buttons in them. `.stat-hud` is the shared status box style.
  - Top left: `CreditsHud.ts` (credits), `ColonistsHud.ts` (colonists count, a button:
    red border when overcrowded, click → toast with the housing state).
  - Top right, in order: `TimeControls.ts` (date + speed selector ❚❚ ▶ ▶▶ ▶▶▶),
    `HelpPanel.ts` button, `SavePanel.ts` button, `BuildPanel.ts` button.
  - `HelpPanel.ts`: "Help" button + panel showing `docs/game-rules.md`, imported with `?raw`
    and rendered with `marked` (styles in `help.css`). `Toast.ts`: transient messages, top center.
  - `GameOver.ts`: full-screen game over message above everything; click (or Enter/Space/Esc)
    calls `onRestart`.
  - `SavePanel.ts`: "Save / Load" button + panel: download the save as JSON,
    load it from a file (errors shown in the panel).
  - Panels (Build, Save / Load, Help) are mutually exclusive: `main.ts` keeps them in `panels`.
  - `BuildPanel.ts`: "Build" button + building catalog panel (Esc closes it).
    Cards show the cost and a "Houses N" badge inside the icon frame; `setCredits` dims
    the ones the player can't afford.
    Icons: sprite cropped to its content, scaled by the largest integer factor that fits
    a square frame of `ICON_BOX` px, identical for every building. `ICON_FILL` lets a building
    use only part of the frame (Small Residential: half per axis).
- `main.ts`: app bootstrap; wires grid, camera, HUD and placement mode
  (pick in the panel → preview under the cursor → click to build; Esc or right-click cancels).
  A click only counts if the pointer moved less than 4 px (`camera.wasDrag`), so panning never builds.
  Placing checks `wallet.canAfford(cost)` first: if credits are short, an error toast is shown,
  nothing is built and placement mode ends. Loading a game replaces `map` (rebuilding the
  ground grid if the size differs), the building sprites and the credits. One panel open at a time.
  The ticker runs `clock.update(dt)` and calls `sim.advanceDay()` for every whole day,
  then refreshes date and colonists; taxes show a toast. When `sim.gameOver` becomes true the
  simulation stops, placement and panels close and the game over message appears; dismissing
  it starts `newGame()` (`startGame(state, message)` is shared with loading).
  Exposes `window.moonbase` for debugging from the console.

## Conventions
- **Pixel perfect:** `TextureStyle.defaultOptions.scaleMode = 'nearest'`, integer-only
  zoom (1x..8x), camera position rounded to the pixel, `roundPixels: true`.
- **Gap around grid assets:** every asset placed on the grid (buildings, and in the
  future any other object) must leave a small margin from its tile/footprint edges,
  so neighbouring assets always show some ground between them. Buildings use an
  inset footprint diamond (`Block.by`/`fh` in `buildingSprites.ts`: at least 2 px vertical /
  4 px horizontal from the tile edges).
- **Consistent scale between assets:** all buildings share the same proportions:
  windows `WIN_W` x `WIN_H` (2x3 px), storeys `FLOOR_H` (6 px) in `buildingSprites.ts`.
  Size differences come from more storeys/wider blocks, never from bigger or smaller details.
- **Lunar theme:** assets must look like a Moon base (domes, modules, airlocks, antennas),
  not like Earth buildings.
- The simulation lives in `core/` (`Simulation.ts`), one fixed step per game day, separate
  from rendering. New per-day or per-month rules go in `advanceDay()`.
- Small commits with descriptive messages.
- Controls designed for the MacBook trackpad: drag or two-finger scroll to pan,
  pinch (wheel + ctrlKey) or +/- to zoom, arrows/WASD to pan.
