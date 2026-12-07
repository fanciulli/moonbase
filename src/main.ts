import { Application, Container, TextureStyle } from 'pixi.js';
import type { BuildingId } from './core/buildings';
import { OVERCROWDING_LIMIT_PERCENT } from './core/Colony';
import { GameClock } from './core/GameClock';
import { buildingType } from './core/GameMap';
import { mapBounds, worldToTile } from './core/iso';
import { newGame } from './core/newGame';
import type { GameState } from './core/saveGame';
import { Simulation } from './core/Simulation';
import { Wallet } from './core/Wallet';
import { BuildingLayer } from './render/BuildingLayer';
import { Camera } from './render/Camera';
import { IsoGrid } from './render/IsoGrid';
import { PALETTE } from './render/palette';
import { createTileTextures } from './render/pixelTiles';
import { BuildPanel } from './ui/BuildPanel';
import { ColonistsHud } from './ui/ColonistsHud';
import { CreditsHud, formatCredits } from './ui/CreditsHud';
import { formatNumber } from './ui/format';
import { GameOver } from './ui/GameOver';
import { HelpPanel } from './ui/HelpPanel';
import { topBar } from './ui/layout';
import { SavePanel } from './ui/SavePanel';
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
  const colonistsHud = new ColonistsHud();
  const timeControls = new TimeControls();
  const toast = new Toast();
  const buildPanel = new BuildPanel();
  const gameOver = new GameOver();
  const helpPanel = new HelpPanel();
  wallet.onChange = (credits) => {
    creditsHud.set(credits);
    buildPanel.setCredits(credits);
  };
  creditsHud.set(wallet.credits);
  buildPanel.setCredits(wallet.credits);
  timeControls.setSpeed(clock.speed);
  timeControls.onSpeedChange = (speed) => (clock.speed = speed);

  /** Refreshes the date and colonists display. */
  function updateStatus() {
    timeControls.setDate(sim.date);
    colonistsHud.set(sim.colonists, sim.overcrowded);
  }

  colonistsHud.onClick = () => {
    const free = sim.capacity - sim.colonists;
    if (sim.overcrowded) {
      toast.show(
        `Not enough housing: ${formatNumber(sim.colonists)} colonists for ${formatNumber(sim.capacity)} places. ` +
          `Build new residences!`,
        'error',
        4000,
      );
    } else {
      toast.show(`Housing: ${formatNumber(free)} free places (${formatNumber(sim.capacity)} in total)`);
    }
  };
  updateStatus();

  const savePanel = new SavePanel({
    getState: () => ({ map, credits: wallet.credits, day: sim.day, colonists: sim.colonists }),
    onLoad: (state) => startGame(state, 'Game loaded'),
  });

  // Top bars: status on the left; date, speed and panel buttons on the right.
  topBar('left').append(creditsHud.element, colonistsHud.element);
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
    toast.show(message);
  }

  /** Overpopulation: stops the game and shows the message; a click starts a new game. */
  function endGame() {
    cancelPlacement();
    for (const panel of panels) panel.close();
    toast.hide();
    gameOver.show(
      'Overpopulation',
      `The base has ${formatNumber(sim.colonists)} colonists but housing for only ` +
        `${formatNumber(sim.capacity)}: ${OVERCROWDING_LIMIT_PERCENT}% or more over capacity. ` +
        `Life support could not cope and the colony had to be evacuated.`,
    );
  }
  gameOver.onRestart = () => startGame(newGame(), 'New game started');

  // Only one panel open at a time.
  const panels = [buildPanel, savePanel, helpPanel];
  for (const panel of panels) {
    panel.button.addEventListener('click', () => {
      if (!panel.isOpen) return;
      for (const other of panels) if (other !== panel) other.close();
    });
  }

  const hud = document.getElementById('hud')!;
  let hovered: { x: number; y: number } | null = null;
  /** Building chosen in the Build panel, waiting to be placed. */
  let placing: BuildingId | null = null;

  function updateGhost() {
    buildingLayer.setGhost(
      placing && hovered
        ? { type: placing, ...hovered, valid: map.canPlace(placing, hovered.x, hovered.y) }
        : null,
    );
  }

  /** Updates the tile under the pointer from screen (canvas) coordinates. */
  function hoverAt(sx: number, sy: number) {
    const local = world.toLocal({ x: sx, y: sy });
    const t = worldToTile(local.x, local.y);
    hovered = grid.isInside(t.x, t.y) ? t : null;
    grid.setHighlight(hovered);
    updateGhost();
  }

  function cancelPlacement() {
    placing = null;
    updateGhost();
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
    if (!hovered || !map.canPlace(placing, hovered.x, hovered.y)) return; // stay in placement mode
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
    const b = map.place(placing, hovered.x, hovered.y)!;
    wallet.spend(type.cost);
    buildingLayer.addBuilding(b);
    updateStatus();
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

    hud.textContent =
      `Tile: ${hovered ? `${hovered.x}, ${hovered.y}` : '—'}  ·  Zoom: ${camera.zoomLevel}x  ·  ` +
      (placing
        ? 'Click to build, Esc or right-click to cancel'
        : 'Drag or scroll to move, pinch or +/- to zoom');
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
    toast,
  };
}

main();
