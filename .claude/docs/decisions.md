# Decision log

| Date | Decision | Rationale |
|---|---|---|
| 2026-12-07 | TypeScript + PixiJS + Vite stack (no Godot, no SpriteKit) | Development happens over SSH on the Mac mini: the dev server with port forwarding shows the game on the MacBook right away. Packaging as a Docker container is simple. |
| 2026-12-07 | Pixel art graphics | Massimiliano's choice. |
| 2026-12-07 | 32x16 tiles, 2:1 projection | Standard for isometric pixel art: lines of 2 horizontal pixels per 1 vertical stay clean. |
| 2026-12-07 | Textures generated procedurally on canvas | No external assets for now; they can later be replaced by hand-drawn spritesheets (e.g. made with Aseprite). |
| 2026-12-07 | Integer-only zoom, rounded position | Crisp pixel art. |
| 2026-12-07 | Grid edges: each tile draws only its two upper sides | Avoids doubled lines between adjacent tiles; the lower map perimeter uses dedicated edge sprites. |
| 2026-12-07 | UI (buttons, panels) in DOM/CSS on top of the canvas, not in PixiJS | Layout, text and accessibility for free; events on panels never reach the camera. Colors stay in `palette.ts` and reach CSS as variables. |
| 2026-12-07 | Catalog icons = the same procedural building sprites, cropped and scaled by an integer factor into identical square frames, `image-rendering: pixelated` | A single graphics source for map and UI; same-size icons, crisp pixels. |
| 2026-12-07 | The map state (`GameMap`) is the source of truth; rendering is updated after `place()` | core/render separation: the future simulation will work on `GameMap` only. |
| 2026-12-07 | The placement preview sits above all buildings, not depth-sorted | It must always stay visible, even behind an existing building. |
| 2026-12-07 | Game labels and documentation in English | Massimiliano's choice. Conversation stays in Italian. |
| 2026-12-07 | Grid assets leave a small gap from the tile edges (buildings: 24x12 footprint inside the 32x16 tile) | Massimiliano's rule: adjacent assets must show some space between them. |
| 2026-12-07 | Residential sizes differ in height and shape, not footprint: all 1x1 | Keeps depth sorting trivial for now; multi-tile buildings are a separate roadmap step. |
| 2026-12-07 | Shared scale for building details (2x3 px windows, 6 px storeys) | Massimiliano's rule: buildings must stay in proportion with each other. |
| 2026-12-07 | Small Residential is a cluster of three small modules in a triangle (miniature Medium blocks), replacing the earlier habitat dome | Massimiliano's choice; same windows and storey height as the other buildings, gaps kept between modules and from the tile edges. |
| 2026-12-07 | Save files: versioned JSON (`moonbase-save` v1) downloaded by the browser, loaded with a file picker | Works the same in the browser, in Docker and later in Tauri; the version field allows migrations. |
| 2026-12-07 | Loading validates the whole file and rebuilds the map through `GameMap.place` | A corrupt or hand-edited file can never produce an inconsistent map. |
| 2026-12-07 | Placing an unaffordable building shows an error toast and ends placement mode | The player gets a clear message and is not stuck holding a building they can't pay for. |
| 2026-12-07 | Simulation step = one game day; `GameClock` turns real time into whole days, keeping the progress through the day when the speed changes | Fixed time step separate from rendering; switching speed never skips or repeats a day. |
| 2026-12-07 | At most 3 days simulated per frame | After a stall (e.g. a background tab) the game skips ahead a little instead of fast-forwarding through all the lost time. |
| 2026-12-07 | ~~Colonist growth is capped by housing capacity~~ (superseded, see below) | First version. |
| 2026-12-07 | Births are random: each day, each colonist has a rate/30 chance of generating a new one (binomial draw, approximated for large populations) | Spreads the monthly growth over the month as Massimiliano asked; the cost per day stays constant whatever the population. |
| 2026-12-07 | Taxes computed in integer tenths of a credit (`floor(colonists / 10)`) | Credits are always integers; no floating point error in the rounding. |
| 2026-12-07 | Save format v2 adds the game date (`{year, month, day}`) and colonists; v1 files still load (start date, starting colonists up to the housing capacity) | Saves made before the time feature keep working. Colonists above the housing capacity are rejected. |
| 2026-12-07 | Monthly birth rate lowered from 5% to 1% (`MONTHLY_BIRTH_RATE`) | Massimiliano's choice: slower growth. |
| 2026-12-07 | Growth is not capped by housing: the colony can become overcrowded (red border on the Colonists button, click for a message); at 30% over the places the game is over and a click starts a new game | Massimiliano's rule: housing is a pressure the player must manage, not a hard limit. |
| 2026-12-07 | Overpopulation check in integers: `colonists * 100 >= capacity * 130`, and only when colonists > capacity | Exact at the boundary (130 with 100 places); an empty base (0/0) is not game over. |
| 2026-12-07 | Saves past the overcrowding limit are rejected on load | Such a save can only be hand-made (the game stops at game over); it would end the game immediately. |
| 2026-12-07 | Housing capacity is a running total kept by `GameMap.place`, not recomputed from the buildings | It is read every frame (game over check) and every day: O(1) instead of O(buildings). `place` is the only way to add buildings (game, new game, loading), so the total is always right. |
| 2026-12-07 | Game rules written once in `docs/game-rules.md` and shown in game by the Help panel (Markdown imported with `?raw`, rendered with the `marked` library) | One source for the document and the in-game help: they can't drift apart. `marked` (~40 KB) instead of a hand-written parser, since the rules use tables and nested lists. |
