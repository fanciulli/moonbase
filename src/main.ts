import { Application, Container, TextureStyle } from 'pixi.js';
import type { BuildingId } from './core/buildings';
import {
  JOBS_WARNING_PERCENT,
  jobsPercent,
  MIN_JOBS_PERCENT,
  OVERCROWDING_LIMIT_PERCENT,
  overpopulationThreshold,
} from './core/Colony';
import { GameClock } from './core/GameClock';
import { buildingType, footprintOrigin } from './core/GameMap';
import { mapBounds, worldToTileFloat } from './core/iso';
import { newGame } from './core/newGame';
import type { GameState } from './core/saveGame';
import { Simulation } from './core/Simulation';
import { Wallet } from './core/Wallet';
import { BuildingLayer } from './render/BuildingLayer';
import { Camera } from './render/Camera';
import { IsoGrid, regolithVariant } from './render/IsoGrid';
import { PALETTE } from './render/palette';
import { createTileTextures } from './render/pixelTiles';
import { BuildPanel } from './ui/BuildPanel';
import { ColonyHud } from './ui/ColonyHud';
import { CreditsHud, formatCredits } from './ui/CreditsHud';
import { formatNumber } from './ui/format';
import { GameOver } from './ui/GameOver';
import type { ColonyStatus } from './ui/colonyStatus';
import { HelpPanel } from './ui/HelpPanel';
import { StatusPanel } from './ui/StatusPanel';
import { topBar } from './ui/layout';
import { SavePanel } from './ui/SavePanel';
import { TileInfo } from './ui/TileInfo';
import { TimeControls } from './ui/TimeControls';
import { Toast } from './ui/Toast';

// Pixel art: no linear filtering on textures.
TextureStyle.defaultOptions.scaleMode = 'nearest';

async function main() {
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: PALETTE.space,
    antialias: false,
    roundPixels: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });
  document.body.appendChild(app.canvas);

  const world = new Container();
  app.stage.addChild(world);

  const tileTextures = createTileTextures();
  const start = newGame();
  let map = start.map;
  let grid = new IsoGrid(map.width, map.height, tileTextures);
  const buildingLayer = new BuildingLayer();
  for (const b of map.buildings) buildingLayer.addBuilding(b);
  world.addChild(grid, buildingLayer);

  const camera = new Camera(app, world);
  function centerCamera() {
    const b = mapBounds(map.width, map.height);
    camera.centerOn((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);
  }
  centerCamera();

  const wallet = new Wallet(start.credits);
  const sim = new Simulation(map, wallet, start.day, start.colonists);
  const clock = new GameClock('normal');

  const creditsHud = new CreditsHud();
  const colonyHud = new ColonyHud();
  const timeControls = new TimeControls();
  const toast = new Toast();
  const buildPanel = new BuildPanel();
  const gameOver = new GameOver();
  const helpPanel = new HelpPanel();
  const statusPanel = new StatusPanel(colonyHud.element);
  wallet.onChange = (credits) => {
    creditsHud.set(credits);
    buildPanel.setCredits(credits);
  };
  creditsHud.set(wallet.credits);
  buildPanel.setCredits(wallet.credits);
  timeControls.setSpeed(clock.speed);
  timeControls.onSpeedChange = (speed) => (clock.speed = speed);

  /** Refreshes the date, the Colonists button and the status panel. */
  function updateStatus() {
    timeControls.setDate(sim.date);
    const status: ColonyStatus = {
      colonists: sim.colonists,
      housing: sim.capacity,
      overcrowded: sim.overcrowded,
      overpopulationAt: overpopulationThreshold(sim.capacity),
      powerGeneration: sim.powerGeneration,
      powerConsumption: sim.powerConsumption,
      powerShortage: sim.powerShortage,
      jobs: sim.jobs,
      jobShortage: sim.jobShortage,
      jobsPercent: jobsPercent(sim.jobs, sim.colonists),
      jobsWarningPercent: JOBS_WARNING_PERCENT,
      minJobsPercent: MIN_JOBS_PERCENT,
    };
    colonyHud.set(status);
    statusPanel.set(status);
  }
  updateStatus();

  const savePanel = new SavePanel({
    getState: () => ({ map, credits: wallet.credits, day: sim.day, colonists: sim.colonists }),
    onLoad: (state) => startGame(state, 'Game loaded'),
  });

  // Top bars: status on the left; date, speed and panel buttons on the right.
  topBar('left').append(creditsHud.element);
  topBar('right').append(timeControls.element, helpPanel.button, savePanel.button, buildPanel.button);

  /** Replaces the current game with `state` (a loaded save or a new game). */
  function startGame(state: GameState, message: string) {
    cancelPlacement();
    const resized = state.map.width !== map.width || state.map.height !== map.height;
    map = state.map;
    if (resized) {
      // The ground grid depends on the map size: rebuild it.
      world.removeChild(grid);
      grid.destroy({ children: true });
      grid = new IsoGrid(map.width, map.height, tileTextures);
      world.addChildAt(grid, 0);
    }
    if (resized || state.day === 0) centerCamera();
    buildingLayer.clear();
    for (const b of map.buildings) buildingLayer.addBuilding(b);
    wallet.credits = state.credits;
    sim.map = map;
    sim.day = state.day;
    sim.colonists = state.colonists;
    updateStatus();
    hovered = null;
    grid.setHighlight(null);
    updateTileInfo();
    toast.show(message);
  }

  /** Game over (overpopulation or unemployment): stops the game and shows why; a click starts a new game. */
  function endGame() {
    cancelPlacement();
    for (const panel of panels) panel.close();
    toast.hide();
    if (sim.gameOverReason === 'unemployment') {
      gameOver.show(
        'Unemployment',
        `Only ${formatNumber(sim.jobs)} jobs for ${formatNumber(sim.colonists)} colonists: ` +
          `fewer than ${MIN_JOBS_PERCENT}% of the colonists have work. ` +
          `The economy collapsed and the colony had to be abandoned.`,
      );
      return;
    }
    gameOver.show(
      'Overpopulation',
      `The base has ${formatNumber(sim.colonists)} colonists but housing for only ` +
        `${formatNumber(sim.capacity)}: ${OVERCROWDING_LIMIT_PERCENT}% or more over capacity. ` +
        `Life support could not cope and the colony had to be evacuated.`,
    );
  }
  gameOver.onRestart = () => startGame(newGame(), 'New game started');

  // Only one panel open at a time.
  const panels = [buildPanel, savePanel, helpPanel, statusPanel];
  for (const panel of panels) {
    panel.button.addEventListener('click', () => {
      if (!panel.isOpen) return;
      for (const other of panels) if (other !== panel) other.close();
    });
  }

  const tileInfo = new TileInfo();
  /** Tile under the pointer, null when the pointer is off the map. */
  let hovered: { x: number; y: number } | null = null;
  /** Fractional tile position of the pointer, to center multi-tile footprints on it. */
  let pointerTile = { x: 0, y: 0 };
  /** Building chosen in the Build panel, waiting to be placed. */
  let placing: BuildingId | null = null;

  /** Origin of the footprint of the building being placed, centered on the pointer. */
  function placementOrigin(type: BuildingId) {
    const { w, h } = buildingType(type).footprint;
    return footprintOrigin(pointerTile.x, pointerTile.y, w, h);
  }

  function updateGhost() {
    if (!placing || !hovered) {
      buildingLayer.setGhost(null);
      return;
    }
    const o = placementOrigin(placing);
    // Red when any tile of the footprint is taken or off the map.
    buildingLayer.setGhost({ type: placing, ...o, valid: map.canPlace(placing, o.x, o.y) });
  }

  /** Updates the tile under the pointer from screen (canvas) coordinates. */
  function hoverAt(sx: number, sy: number) {
    const local = world.toLocal({ x: sx, y: sy });
    pointerTile = worldToTileFloat(local.x, local.y);
    const t = { x: Math.floor(pointerTile.x), y: Math.floor(pointerTile.y) };
    hovered = grid.isInside(t.x, t.y) ? t : null;
    updateTileInfo();
    // While placing, the preview shows the footprint: no single-tile highlight.
    grid.setHighlight(placing ? null : hovered);
    updateGhost();
  }

  /** Shows what is on the tile under the pointer in the bottom-left triangle. */
  function updateTileInfo() {
    if (!hovered) return tileInfo.showNothing();
    const b = map.tileAt(hovered.x, hovered.y)?.building;
    if (b) tileInfo.showBuilding(buildingType(b.type), hovered.x, hovered.y);
    else tileInfo.showEmpty(regolithVariant(hovered.x, hovered.y), hovered.x, hovered.y);
  }

  function cancelPlacement() {
    placing = null;
    updateGhost();
    grid.setHighlight(hovered);
  }

  buildPanel.onSelect = (id, pointer) => {
    placing = id;
    // The panel closes under the pointer: show the preview there right away.
    const rect = app.canvas.getBoundingClientRect();
    hoverAt(pointer.x - rect.left, pointer.y - rect.top);
  };
  for (const panel of panels) {
    panel.button.addEventListener('click', () => {
      if (panel.isOpen) cancelPlacement();
    });
  }

  app.stage.on('pointermove', (e) => hoverAt(e.global.x, e.global.y));

  app.stage.on('pointerup', (e) => {
    // A drag is a camera pan, not a placement click.
    if (!placing || camera.wasDrag || e.button !== 0) return;
    hoverAt(e.global.x, e.global.y);
    const origin = placementOrigin(placing);
    // Footprint not free (or not all on the map): nothing is built, stay in placement mode.
    if (!hovered || !map.canPlace(placing, origin.x, origin.y)) return;
    const type = buildingType(placing);
    if (!wallet.canAfford(type.cost)) {
      toast.show(
        `Not enough credits: ${type.name} costs ${formatCredits(type.cost)}, ` +
          `you have ${formatCredits(wallet.credits)}`,
        'error',
      );
      cancelPlacement();
      return;
    }
    const b = map.place(placing, origin.x, origin.y)!;
    wallet.spend(type.cost);
    buildingLayer.addBuilding(b);
    updateStatus();
    updateTileInfo();
    cancelPlacement();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && placing) cancelPlacement();
  });
  app.canvas.addEventListener('contextmenu', (e) => {
    if (!placing) return;
    e.preventDefault();
    cancelPlacement();
  });

  const WINDOW_ANIMATION_MS = 1000;
  let windowTimer = 0;
  app.ticker.add((ticker) => {
    camera.update(ticker.deltaMS / 1000);

    // Simulation: whole days, at the pace of the selected speed.
    // Stopped while the game over message is shown.
    const days = gameOver.isOpen ? 0 : clock.update(ticker.deltaMS);
    for (let i = 0; i < days && !sim.gameOver; i++) {
      const report = sim.advanceDay();
      if (report.tax > 0) toast.show(`Taxes collected: +${formatCredits(report.tax)} credits`);
    }
    if (days > 0) updateStatus();
    if (sim.gameOver && !gameOver.isOpen) endGame();

    // Window lights: a few buildings change lighting every second, while time runs.
    if (clock.speed !== 'paused' && !gameOver.isOpen) {
      windowTimer += ticker.deltaMS;
      if (windowTimer >= WINDOW_ANIMATION_MS) {
        windowTimer %= WINDOW_ANIMATION_MS;
        buildingLayer.animateWindows();
      }
    }

  });

  // Handy for debugging from the browser console.
  (window as unknown as { moonbase: unknown }).moonbase = {
    app,
    camera,
    get grid() {
      return grid;
    },
    get map() {
      return map;
    },
    wallet,
    sim,
    clock,
    gameOver,
    buildingLayer,
    buildPanel,
    savePanel,
    helpPanel,
    statusPanel,
    tileInfo,
    toast,
  };
}

main();
