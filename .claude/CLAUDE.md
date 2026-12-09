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
  - `buildings.ts`: catalog of buildable buildings, 3 categories (`CATEGORIES`) x 3 sizes:
    `residential` (housing + power consumption), `power` (solar generators: power generation),
    `commercial` (jobs + power consumption). Ids `${size}-${residential|solar|commercial}`. Per size: cost 10 / 100 / 500,
    main figure 20 / 100 / 1000 (places, kW or jobs). Every type has `housing`,
    `powerGeneration`, `powerConsumption`, `jobs` (0 when not relevant).
  - `calendar.ts`: game calendar from 1 Jan 2050, 12 months x 30 days; time is an integer
    day count since the start (`dateFromDays`/`daysFromDate`, `formatDate` → "1 Jan 2050").
  - `GameClock.ts`: real time → whole game days by speed (`paused`, `normal` 5 s/day,
    `fast` 2.5 s, `max` 1 s); at most 3 days per update.
  - `Colony.ts`: daily births (each colonist 1%/30 per day, binomial,
    **not** capped by housing; `Rng` injectable), `monthlyTax` = floor(colonists / 10),
    `isOvercrowded` (colonists > places), `isOverpopulated` (≥ 30% over the places: game over),
    `overpopulationThreshold`, `isPowerShortage` (consumption > generation, alarm),
    `jobsPercent`, `isJobShortage` (jobs < `JOBS_WARNING_PERCENT` 60% of colonists, warning),
    `isMassUnemployment` (jobs < `MIN_JOBS_PERCENT` 50% of colonists: game over).
  - `Damage.ts`: power cut damage rules: `DAILY_DAMAGE_PROBABILITY` (1/10 per month spread over 30 days),
    `DAMAGE_DEADLINE_DAYS` (3 months = 90), `daysBeforeExplosion`, `explosionDeaths` (0..100, ≤ colonists).
  - `ColonyShip.ts`: yearly colony ship for the first `SHIP_YEARS` (100): `isShipAnnouncementDay` (1 Jan),
    `scheduleShip(yearStart, colonists, rng)` → `ScheduledShip` {arrivalDay (1 Mar..30 Dec), colonists},
    `shipColonists` (500 below 500, 1000 below 5000, 5000 up to 10000, 10000 above). `Simulation.ship` + `announceShip()`
    (called by `advanceDay` and by `main.ts` on day 0 / new game / load); `advanceDay` lands the ship (colonists
    added) before announcing; `DayReport.shipAnnounced` / `shipArrived`. Saved as `ship` (save v4).
  - `Meteor.ts`: meteorite rules: `DAILY_METEOR_PROBABILITY` 1%, `meteorTarget` (uniform random tile),
    `meteorDeaths` (0..50, ≤ colonists; only residential/commercial hits), `meteorCount` (1, or a meteor
    shower of 5..20 with probability 1/20). Craters are saved in `terrain`.
  - `PowerGrid.ts`: load shedding. `shedLoad(buildings, generation, previous, rng)` returns the ids of
    the consumers to disconnect so that the connected consumption is ≤ the generation: keeps `previous`,
    disconnects extra consumers if needed (the ones in `first` before any other, then random), reconnects
    disconnected ones that fit the spare power (damaged first, then random, `first` last). Ruins consume nothing.
  - `Simulation.ts`: game state advanced one day at a time (`advanceDay()`: births, then
    taxes into the wallet when a month ends). Holds `map`, `wallet`, `day`, `colonists`;
    `overcrowded` / `gameOver` / `gameOverReason` ('overpopulation' | 'unemployment', null while
    playing) / `powerShortage` / `jobShortage` getters (plus `powerGeneration`,
    `powerConsumption`, `jobs`); `advanceDay()` does nothing once the game is over.
    `unpowered` (ids of the disconnected buildings) is updated by `updatePower({ reset?, first? })` (called in
    the constructor, by `build`/`demolish`, after explosions and by `main.ts` on new game/load).
    `build(type, x, y)`: `map.place` + `updatePower({ first: new building })`, returns `{ building, repaired }` or
    null (the caller pays);
    `poweredConsumption` is the consumption of the connected buildings. `demolish(x, y)`: `map.remove` +
    `updatePower`, free of charge, returns `{ building, repaired }` or null.
    `updatePower` returns `{ changed, repaired }`: a damaged building that gets power back is repaired
    (`reset` starts from the damaged buildings). `advanceDay` (after births) runs `powerCutDamage`: unpowered
    working buildings may get damaged, damaged ones past the deadline explode (`map.destroy`, colonists die,
    power rebalanced); then a meteorite may fall (`meteorStrike`: the tile hit becomes a crater, own injectable `meteorRng`, 6th constructor
    argument, so tests can switch meteorites off): the building on the target tile becomes ruins (`map.destroy`),
    colonists die, power rebalanced. `DayReport` has `damaged`, `exploded` ({building, deaths}), `repaired`,
    `meteors` (`MeteorStrike[]` {x, y, building, destroyed, deaths}) and `meteorShower`. `main.ts` `reportDays`
    joins meteorite (`meteorAlert`, one `showerAlert` per shower), explosion and damage alerts in one toast
    (red unless nothing was hit).
    `damagedBuildings`, `daysBeforeExplosion(b)`.
  - `newGame.ts`: start state: 64x64 map with a Medium Residential at the center (32,32), a
    Medium Commercial in front of it at (32,34) and a Large Solar Generator at (27,32) (x 27..30),
    one free column away
    (100 places, 100 jobs, 200 kW used of 1000 produced), 5000 credits, 100 colonists, day 0.
  - `Wallet.ts`: player's credits (`STARTING_CREDITS` = 5000), `canAfford`/`spend`/`earn`, `onChange`.
  - `saveGame.ts`: versioned JSON save format (`format: 'moonbase-save'`, `version: 4`,
    credits, date `{year,month,day}`, colonists, `ship` ({arrival, colonists} or null; v1-v3 load without one), map width/height, row-major terrain,
    buildings `{type,x,y,condition?,damagedOn?}` (condition omitted when ok; v2 = all ok)); `parseSave` validates everything and rebuilds the `GameMap`
    (building ids are reassigned). v1 saves (no date/colonists) still load. Saves already
    past the overcrowding limit or below the employment limit (game over) are rejected.
  - `GameMap.ts`: map state. Every tile is a `Tile { terrain, building }`;
    `canPlace`/`place` handle the footprint (origin = tile with minimum x and y): every tile must
    be on the map and free. Footprints by size (`FOOTPRINT_SIDE` in `buildings.ts`): small 1x1,
    medium 2x2, large 4x4. `footprintOrigin(fx, fy, w, h)`: origin of a footprint centered on a
    fractional tile position (the pointer). `depthKey(x, y, w, h)`: drawing order.
    `remove(x, y)` demolishes the building on any tile of its footprint (tiles back to free regolith,
    totals decreased). Every `PlacedBuilding` has a `condition` ('ok' | 'damaged' | 'destroyed') and
    `damagedOn` (day); terrain is 'regolith' | 'crater' (`setTerrain`; `remove` leaves the terrain as it is);
    `damage`/`repair`/`destroy` change it and update the totals by `countedFigures(type,
    condition)`: damaged buildings count only for power (no housing, no jobs), ruins keep their tiles but count
    for nothing. `totals` (housing, powerGeneration, powerConsumption, jobs) and `housingCapacity`: running
    totals updated by `place` and `remove` (O(1) to read; also right after a new game or a loaded save, since
    both build the map through `place`).
- `render/`: everything that uses PixiJS (or canvas to generate textures).
  - `palette.ts`: **all** the game's colors.
  - `pixelTiles.ts`: pixel art textures generated procedurally on canvas
    (diamond with 2:1 lines, regolith variants, highlight outline, map edges). `craterCanvas(variant)`
    (`CRATER_VARIANTS` 3): regolith with a meteorite crater (bowl shaded with light from the left, raised rim,
    ejecta), `TileTextures.crater`.
  - `buildingSprites.ts`: pixel art building sprites built from helpers: `Block` (inset
    diamond extruded into walls), `walls`/`flatRoof`, `onWall`, `windowGrid` (windows, doors,
    bands following the wall slope). `anchor` is the point to align with `tileToWorld(x,y)` of the
    origin tile. `sprite(above, paint, n)` makes an n x n footprint canvas (n * 32 px wide, axis at
    x = n * 16) and first draws `foundationPad`: dark worked ground over the whole footprint (inset
    1 px), under every building, on the map and in the Build icons; `footBlock(n, …)` is a block on the whole footprint with the usual gap;
    `faceColumns(b, step)` spreads window columns along both faces.
    Small (1x1): Small Residential (three small modules in a triangle, 8x4 px footprints, `Block.cx`
    sets each module's axis), Small Solar (1 row of panels), Small Commercial (1-storey shop).
    Medium (2x2): Residential (4-storey block, flat roof), Solar (3 rows of panels),
    Commercial (one row of shop windows, a billboard on each face, flat roof).
    Large (4x4): Residential (16-storey glass tower, same 28 px section from the ground up, centered
    on the footprint, spire; kept under 160 px tall so its icon fits the Build frame at 1x), Solar
    (solar farm: 7 rows of panels), Commercial (cube on the whole footprint, 3 rows of shop windows at the bottom, a big billboard on each face).
    Solar generators (`solarFarm`): rows of panels facing the viewer (`panelRow`), each a
    rectangle with a silver frame, a grid of blue cells (2 rows, 4 px pitch), diagonal reflections,
    a dark edge and supports; rows are `ROW_PITCH` (9 px) apart, centered on the footprint and as
    wide as the footprint diamond allows at their depth.
    Commercial: teal sign band, lit shop windows (`shopWindows`: 2x3 windows set 3 px apart),
    rooftop signs (`signBoard`, Small only). Medium and Large have facade billboards (`facadeAds`):
    fake ads drawn into a pixel image (`billboard` + `drinkAd` red can / `burgerAd` burger, `ad*`
    colors) and sheared onto the wall by `decal` (image column i on canvas column x0 + i, rows from
    the wall top), so they follow the 2:1 slope; drink on the left face, burger on the right.
    Window animation: `createBuildingFrames(id)` paints `LIGHT_FRAMES` (4) lighting frames; frame 0
    is the base look (`createBuildingSprite`, used by the icons), frames 1+ flip ~12% of the windows
    (`lit` → `flicker`) and of the shop windows, and switch off ~35% of the commercial sign lights. Buildings that paint no
    light (solar generators) get a single frame. `createLookSprite(id, look)` (`BuildingLook`:
    'unpowered' | 'damaged' | 'destroyed'; `createUnpoweredSprite` is a shortcut): every light and beacon off, the
    building painted on its own layer, then damaged (`wreckage.ts` `damageLayer`: scorches, holes, cracks) or
    ruined (`ruinLayer`: jagged stump ~25% of the height, charred edge; `blastSite` scorches the pad and adds
    debris), multiplied by `PALETTE.unpoweredShade`. Effects are seeded by the type id (deterministic).
  - `wreckage.ts`: pixel effects on ImageData (`Pixels`), `seededRandom` (mulberry32), `seedOf`.
  - `toolSprites.ts`: tool sprites built from iso boxes in tile space (`box`: u along map x, v along
    map y, z up, 8 units per tile side, faces top/left/right rasterized per pixel). `createBulldozerSprite()`:
    lunar bulldozer (tracks, white hull, glass cab, orange blade facing bottom left, antenna + beacon), one tile.
  - `BuildingLayer.ts`: building sprites (zIndex = `depthKey`: twice the x+y of the footprint
    center, correct for mixed sizes) one shared texture per type and lighting frame;
    `removeBuilding(id)`; `setDemolish(tile, targetId)` shows the bulldozer on the hovered tile and
    tints the target building `PALETTE.demolishTarget`; `refresh(buildings, unpowered)` picks each building's texture: ruins, damaged, unpowered or its
    lighting frame; `animateWindows()` skips unlit buildings and gives a new random frame to `animationBatch(n)` random buildings (15% of the
    animated ones, 1..64), and the 50% "ghost" preview (always frame 0) (tinted red if any tile of the
    footprint is taken or off the map).
  - `IsoGrid.ts`: depth-sorted (x+y) sprite grid, tile layer + overlay. `setTerrain(x, y, terrain)` swaps a
    ground tile to regolith or crater (`craterVariant(x, y)`); `main.ts` `syncTerrain()` on new game/load,
    `reportDays` on a meteorite. The tile info shows "Meteorite crater" on a free crater tile.
  - `Camera.ts`: pan and zoom.
- `ui/`: DOM UI on top of the canvas. Colors come from the palette as `--ui-*` CSS variables
  set by `theme.ts` (`applyUiColors()`); each module imports its own CSS file (`*.css`).
  - `layout.ts`: `topBar('left'|'right')`, the fixed flex bars at the top; `main.ts` puts the
    HUD elements and the panel buttons in them. `.stat-hud` is the shared status box style.
  - Top left: `CreditsHud.ts` (credits), then the `MessagesPanel.ts` button ("Messages" + unread badge,
    `messages.css`): full panel with the last 50 toasts, newest first, each with game date and real time
    (`formatClock`), alarms in red. The log is `MessageLog.ts` (no DOM, `MESSAGE_LOG_SIZE` 50); `main.ts` feeds
    it through `Toast.onShow`, so every toast is logged. Not saved with the game.
  - Bottom right: `ColonyHud.ts` (`colonyHud.css`), the colony triangle (200 x 400 px, same 2:1
    hypotenuse as the tile info, `shapes.ts` `isoTriangle`): colonists, power consumption,
    "⚠ Jobs below 60%" line; outline red on an alarm, yellow on a warning. Only the triangle takes
    clicks (clip-path limits hit testing); a click (or Enter/Space) opens `StatusPanel.ts`,
    full-screen colony status with Housing / Power / Jobs sections, OK / WARNING / ALARM and the
    reason. Both take a `ColonyStatus` (`colonyStatus.ts`) built in `main.ts`.
  - Top right, in order: `TimeControls.ts` (date + speed selector ❚❚ ▶ ▶▶ ▶▶▶),
    `HelpPanel.ts` button, `SavePanel.ts` button, `BuildPanel.ts` button.
  - `HelpPanel.ts`: "Help" button + panel showing `docs/game-rules.md`, imported with `?raw`
    and rendered with `marked` (styles in `help.css`). `Toast.ts`: transient messages, top center.
  - `TileInfo.ts`: triangular panel in the bottom-left corner (260 x 520 px: the hypotenuse is a
    2:1 pixel line like the tile edges, via `clip-path` from `shapes.ts`; outline via `drop-shadow` filters,
    `tileInfo.css`), replacing the old coordinates line: icon on top, then name + figures (`buildingFacts`) of the building on the hovered tile, or the tile's
    own regolith variant (`regolithCanvas`, `regolithVariant` in IsoGrid) when free. Updated by
    `main.ts` on pointer move, after building and after loading.
  - `icons.ts`: `pixelIcon` (crop + integer scale, optional halving for big sprites) and
    `cropToContent`, shared by the Build panel and the tile info.
  - `GameOver.ts`: full-screen game over message above everything; click (or Enter/Space/Esc)
    calls `onRestart`.
  - `SavePanel.ts`: "Save / Load" button + panel: download the save as JSON,
    load it from a file (errors shown in the panel).
  - Panels (Build, Save / Load, Help, Status, Messages) are mutually exclusive: `main.ts` keeps them in `panels`.
  - `BuildPanel.ts`: "Build" button + building catalog panel (Esc closes it).
    One section per category, then a **Tools** section with the Demolish card (bulldozer icon sized like a small building, `ICON_FILL.small`, "Free",
    `onDemolish`). Cards show a badge inside the icon frame with the main figure
    ("Houses N", "+N kW", "Jobs N"), then the name, the power use ("Uses N kW", consumers only) and the cost; `setCredits` dims the ones the player
    can't afford.
    Icons: sprite cropped to its content, scaled by the largest integer factor that fits
    a square frame of `ICON_BOX` (160) px, identical for every building. `ICON_FILL` (by size) lets a
    building use only part of the frame (small buildings: half per axis).
- `main.ts`: app bootstrap; wires grid, camera, HUD and placement mode
  (pick in the panel → preview centered on the cursor (`footprintOrigin` of the fractional
  pointer tile) → click to build; Esc or right-click cancels).
  Demolish mode (`demolishing`, from the Build panel): click → `sim.demolish` on the hovered tile, sprite
  removed, power rebalanced, toast; the tool stays active until Esc / right-click.
  A click only counts if the pointer moved less than 4 px (`camera.wasDrag`), so panning never builds.
  Placing checks `wallet.canAfford(cost)` first: if credits are short, an error toast is shown,
  nothing is built and placement mode ends. Loading a game replaces `map` (rebuilding the
  ground grid if the size differs), the building sprites and the credits. One panel open at a time.
  The ticker runs `clock.update(dt)` and calls `sim.advanceDay()` for every whole day,
  then refreshes date and colonists; taxes show a toast. Every second of real time, while time runs
  (not paused, no game over), it calls `buildingLayer.animateWindows()`. When `sim.gameOver` becomes true the
  simulation stops, placement and panels close and the game over message for `sim.gameOverReason`
  (Overpopulation / Unemployment) appears; dismissing
  it starts `newGame()` (`startGame(state, message)` is shared with loading).
  Exposes `window.moonbase` for debugging from the console.

## Conventions
- **Pixel perfect:** `TextureStyle.defaultOptions.scaleMode = 'nearest'`, integer-only
  zoom (1x..8x), camera position rounded to the pixel, `roundPixels: true`.
- **Gap around grid assets:** every asset placed on the grid (buildings, and in the
  future any other object) must leave a small margin from its tile/footprint edges,
  so neighbouring assets always show some ground between them. Buildings use an
  inset footprint diamond (`Block.by`/`fh` in `buildingSprites.ts`: at least 2 px vertical /
  4 px horizontal from the tile edges). The space between the building and the edges is
  covered by the dark foundation pad (`pad*` colors), itself inset 1 px so adjacent pads
  show a thin line of regolith.
- **Consistent scale between assets:** all buildings share the same proportions:
  windows `WIN_W` x `WIN_H` (2x3 px), storeys `FLOOR_H` (6 px) in `buildingSprites.ts`.
  Size differences come from more storeys/wider blocks, never from bigger or smaller details.
- **Lunar theme:** assets must look like a Moon base (domes, modules, airlocks, antennas),
  not like Earth buildings.
- The simulation lives in `core/` (`Simulation.ts`), one fixed step per game day, separate
  from rendering. New per-day or per-month rules go in `advanceDay()`.
- Test rngs: `() => 1` (the tests' `never`) is outside [0, 1): fine for small colonies, but with more than
  1000 colonists `sampleBinomial` uses Knuth's Poisson loop, which never ends with rng 1. Use e.g. 0.5 there.
- Small commits with descriptive messages.
- Controls designed for the MacBook trackpad: drag or two-finger scroll to pan,
  pinch (wheel + ctrlKey) or +/- to zoom, arrows/WASD to pan.
