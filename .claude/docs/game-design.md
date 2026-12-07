# Game design: initial analysis (December 7, 2026)

## Concept
Isometric management game / city builder: build a self-sufficient lunar base.

## Distinctive lunar elements
- **Resources:** power, oxygen, water (from ice in polar craters), food,
  regolith (building material), helium-3 (valuable resource, or for export).
- **Lunar day/night cycle:** about 14 Earth days of light and 14 of darkness.
  Solar power stops at night: you need storage, reactors or a site near the poles.
  This is the core of the strategy.
- **Buildings:** habitats, pressurized modules/corridors (instead of roads), solar
  panels, reactor, hydroponic greenhouses, extractors, refineries, depots, landing
  pad, laboratories.
- **Colonists:** needs (air, food, space, morale), job roles, growth.
  Implemented so far: 100 colonists at start, housing capacity (Small 20, Medium 100,
  Large 1000), 1% monthly growth per colonist (drawn daily), not limited by housing.
  Overcrowding (more colonists than places) is signalled on the colony triangle (bottom right);
  at 30% over the places the game is lost (overpopulation) and a new game starts.
- **Time (implemented):** the game starts on 1 January 2050; game calendar of 12 months
  of 30 days. A day lasts 5 s (normal), 2.5 s (fast) or 1 s (max); the game can be paused.
- **Taxes (implemented):** at the end of every month, 0.1 credits per colonist, rounded down.
- **Economy:** supplies from Earth are expensive and slow; the goal is self-sufficiency and export.
- **Hazards:** micrometeorites, solar flares (shelters required), failures, depressurization.

## Planned technical systems
1. Isometric tile map (DONE: empty grid, data model, building placement)
2. Camera and input (DONE: pan/zoom)
3. Fixed-step simulation separate from rendering (STARTED: one step per game day, speed/pause)
4. Distribution networks (power, oxygen) as graphs of connected buildings
5. Agents and A* pathfinding on the grid
6. UI/HUD: resource bars, build menu (STARTED), info panels, charts
7. Save/load (DONE: state serialized to JSON)
8. Audio

## Open questions
- Tone: realistic "hard sci-fi" or more arcade?
- Mode: free sandbox and/or scenarios with goals?
