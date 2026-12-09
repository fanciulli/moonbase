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
import { dateFromDays, formatDate } from './core/calendar';
import type { ScheduledShip } from './core/ColonyShip';
import { DAMAGE_DEADLINE_MONTHS } from './core/Damage';
import { buildingType, footprintOrigin, type PlacedBuilding } from './core/GameMap';
import { mapBounds, worldToTileFloat } from './core/iso';
import { newGame } from './core/newGame';
import type { GameState } from './core/saveGame';
import { Simulation, type DayReport, type MeteorStrike } from './core/Simulation';
import { Wallet } from './core/Wallet';
import { BuildingLayer } from './render/BuildingLayer';
import { Camera } from './render/Camera';
import { craterVariant, IsoGrid, regolithVariant } from './render/IsoGrid';
import { PALETTE } from './render/palette';
import { createTileTextures } from './render/pixelTiles';
import { BuildPanel } from './ui/BuildPanel';
import { ColonyHud } from './ui/ColonyHud';
import { CreditsHud, formatCredits } from './ui/CreditsHud';
import { formatNumber } from './ui/format';
import { GameOver } from './ui/GameOver';
import type { ColonyStatus } from './ui/colonyStatus';
import { HelpPanel } from './ui/HelpPanel';
import { MessageLog } from './ui/MessageLog';
import { MessagesPanel } from './ui/MessagesPanel';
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
  buildingLayer.refresh(map.buildings, sim.unpowered);
  const clock = new GameClock('normal');

  const creditsHud = new CreditsHud();
  const colonyHud = new ColonyHud();
  const timeControls = new TimeControls();
  const toast = new Toast();
  const buildPanel = new BuildPanel();
  const gameOver = new GameOver();
  const helpPanel = new HelpPanel();
  const statusPanel = new StatusPanel(colonyHud.element);
  // Every message shown is also kept in the log of the Messages panel.
  const messageLog = new MessageLog();
  const messagesPanel = new MessagesPanel(messageLog);
  toast.onShow = (text, kind) => messageLog.add({ text, kind, date: sim.date, at: new Date() });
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
      unpoweredBuildings: sim.unpowered.size,
      damaged: sim.damagedBuildings.map((b) => ({
        name: buildingType(b.type).name,
        x: b.x,
        y: b.y,
        daysLeft: sim.daysBeforeExplosion(b),
      })),
      ruins: map.buildings.filter((b) => b.condition === 'destroyed').length,
      damageDeadlineMonths: DAMAGE_DEADLINE_MONTHS,
      jobs: sim.jobs,
      jobShortage: sim.jobShortage,
      jobsPercent: jobsPercent(sim.jobs, sim.colonists),
      jobsWarningPercent: JOBS_WARNING_PERCENT,
      minJobsPercent: MIN_JOBS_PERCENT,
      nextShip: sim.ship && { colonists: sim.ship.colonists, date: formatDate(dateFromDays(sim.ship.arrivalDay)) },
    };
    colonyHud.set(status);
    statusPanel.set(status);
  }
  // A new game starts on 1 January: this year's colony ship is announced right away.
  const firstShip = sim.announceShip();
  updateStatus();
  if (firstShip) toast.show(shipAnnouncement(firstShip), 'info', 8000);

  const savePanel = new SavePanel({
    getState: () => ({ map, credits: wallet.credits, day: sim.day, colonists: sim.colonists, ship: sim.ship }),
    onLoad: (state) => startGame(state, 'Game loaded'),
  });

  // Top bars: status on the left; date, speed and panel buttons on the right.
  topBar('left').append(creditsHud.element, messagesPanel.button);
  topBar('right').append(timeControls.element, helpPanel.button, savePanel.button, buildPanel.button);

  /** Draws every ground tile with its terrain (craters of a loaded game, plain regolith otherwise). */
  function syncTerrain() {
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) grid.setTerrain(x, y, map.tileAt(x, y)!.terrain);
    }
  }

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
    syncTerrain();
    buildingLayer.clear();
    for (const b of map.buildings) buildingLayer.addBuilding(b);
    wallet.credits = state.credits;
    sim.map = map;
    sim.day = state.day;
    sim.colonists = state.colonists;
    sim.ship = state.ship ?? null;
    const announced = sim.announceShip(); // a new game (or a save made on 1 January without one)
    sim.updatePower({ reset: true });
    buildingLayer.refresh(map.buildings, sim.unpowered);
    updateStatus();
    hovered = null;
    grid.setHighlight(null);
    updateTileInfo();
    if (announced) toast.show(`${message}  ·  ${shipAnnouncement(announced)}`, 'info', 8000);
    else toast.show(message);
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
  const panels = [buildPanel, savePanel, helpPanel, statusPanel, messagesPanel];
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
  /** Demolish tool active (chosen in the Build panel): a click demolishes the building under the pointer. */
  let demolishing = false;

  /** Origin of the footprint of the building being placed, centered on the pointer. */
  function placementOrigin(type: BuildingId) {
    const { w, h } = buildingType(type).footprint;
    return footprintOrigin(pointerTile.x, pointerTile.y, w, h);
  }

  function updateGhost() {
    // Demolish tool: bulldozer on the hovered tile, the building there tinted red.
    const target = demolishing && hovered ? (map.tileAt(hovered.x, hovered.y)?.building ?? null) : null;
    buildingLayer.setDemolish(demolishing ? hovered : null, target?.id ?? null);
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
    if (b) {
      const type = buildingType(b.type);
      if (b.condition === 'destroyed') {
        tileInfo.showBuilding(type, hovered.x, hovered.y, 'destroyed', 'Exploded: demolish to clear');
      } else if (b.condition === 'damaged') {
        const days = sim.daysBeforeExplosion(b);
        tileInfo.showBuilding(type, hovered.x, hovered.y, 'damaged', `⚠ Damaged, out of use: explodes in ${days} ${days === 1 ? 'day' : 'days'}`);
      } else if (sim.unpowered.has(b.id)) {
        tileInfo.showBuilding(type, hovered.x, hovered.y, 'unpowered', 'No power: disconnected');
      } else {
        tileInfo.showBuilding(type, hovered.x, hovered.y);
      }
    }
    else {
      const { x, y } = hovered;
      const terrain = map.tileAt(x, y)!.terrain;
      tileInfo.showEmpty(terrain, terrain === 'crater' ? craterVariant(x, y) : regolithVariant(x, y), x, y);
    }
  }

  function cancelPlacement() {
    placing = null;
    demolishing = false;
    updateGhost();
    grid.setHighlight(hovered);
  }

  buildPanel.onSelect = (id, pointer) => {
    placing = id;
    demolishing = false;
    // The panel closes under the pointer: show the preview there right away.
    const rect = app.canvas.getBoundingClientRect();
    hoverAt(pointer.x - rect.left, pointer.y - rect.top);
  };
  buildPanel.onDemolish = (pointer) => {
    placing = null;
    demolishing = true;
    const rect = app.canvas.getBoundingClientRect();
    hoverAt(pointer.x - rect.left, pointer.y - rect.top);
  };
  for (const panel of panels) {
    panel.button.addEventListener('click', () => {
      if (panel.isOpen) cancelPlacement();
    });
  }

  app.stage.on('pointermove', (e) => hoverAt(e.global.x, e.global.y));

  /**
   * Demolish tool click: demolishes the building on the hovered tile (all of its
   * footprint), releasing its housing, jobs and power. The tool stays active.
   */
  function demolishHovered() {
    if (!hovered) return;
    const result = sim.demolish(hovered.x, hovered.y);
    if (!result) return;
    const b = result.building;
    buildingLayer.removeBuilding(b.id);
    const name = buildingType(b.type).name;
    toast.show(b.condition === 'destroyed' ? `Ruins of ${name} cleared` : `${name} demolished`);
    refreshPower(result.repaired);
    updateStatus();
    updateTileInfo();
    updateGhost();
  }

  /**
   * Building looks after a power grid update; a toast for damaged buildings
   * repaired because they got power back.
   */
  function refreshPower(repaired: readonly PlacedBuilding[]) {
    buildingLayer.refresh(map.buildings, sim.unpowered);
    if (repaired.length > 0) {
      toast.show(
        repaired.length === 1
          ? `${buildingType(repaired[0].type).name} repaired: power is back`
          : `${repaired.length} damaged buildings repaired: power is back`,
      );
    }
  }

  /** Name and origin tile of a building, for messages. */
  function buildingAt(b: PlacedBuilding) {
    return `${buildingType(b.type).name} (${b.x}, ${b.y})`;
  }

  function colonistsDied(n: number) {
    return `${formatNumber(n)} ${n === 1 ? 'colonist' : 'colonists'} died`;
  }

  /** Message announcing this year's colony ship. */
  function shipAnnouncement(ship: ScheduledShip): string {
    return (
      `🚀 A colony ship with ${formatNumber(ship.colonists)} colonists will land on ` +
      `${formatDate(dateFromDays(ship.arrivalDay))}: get housing and jobs ready`
    );
  }

  /** Message for a single meteorite. */
  function meteorAlert(m: MeteorStrike): string {
    if (!m.building) return '☄ A meteorite fell on the base: no buildings were hit';
    if (!m.destroyed) return `☄ A meteorite fell on the ruins of ${buildingAt(m.building)}: no further damage`;
    const victims = buildingType(m.building.type).category === 'power' ? '' : `, ${colonistsDied(m.deaths)}`;
    return `☄ A meteorite destroyed ${buildingAt(m.building)}${victims}`;
  }

  /** One message for a whole meteor shower: how many fell, what they destroyed, how many died. */
  function showerAlert(strikes: readonly MeteorStrike[]): string {
    const destroyed = strikes.filter((m) => m.destroyed).map((m) => m.building!);
    const deaths = strikes.reduce((sum, m) => sum + m.deaths, 0);
    const head = `☄ Meteor shower: ${strikes.length} meteorites fell on the base`;
    if (destroyed.length === 0) return `${head}, no buildings were hit`;
    const what =
      destroyed.length <= 3
        ? `destroyed ${destroyed.map(buildingAt).join(', ')}`
        : `${destroyed.length} buildings destroyed`;
    return `${head}: ${what}` + (deaths > 0 ? `, ${colonistsDied(deaths)}` : '');
  }

  /**
   * Toasts for what happened during the simulated days: meteorites, explosions and
   * damage (red, together), otherwise repairs, otherwise taxes.
   */
  function reportDays(reports: readonly DayReport[]) {
    const meteors = reports.flatMap((r) => r.meteors);
    const exploded = reports.flatMap((r) => r.exploded);
    const damaged = reports.flatMap((r) => r.damaged);
    const repaired = reports.flatMap((r) => r.repaired);
    const tax = reports.reduce((sum, r) => sum + r.tax, 0);
    if (meteors.length + exploded.length + damaged.length + repaired.length > 0) {
      buildingLayer.refresh(map.buildings, sim.unpowered);
    }
    const alerts: string[] = [];
    for (const m of meteors) grid.setTerrain(m.x, m.y, 'crater');
    for (const r of reports) {
      if (r.meteorShower) alerts.push(showerAlert(r.meteors));
      else for (const m of r.meteors) alerts.push(meteorAlert(m));
    }
    if (exploded.length > 0) {
      const deaths = exploded.reduce((sum, e) => sum + e.deaths, 0);
      const what = exploded.length === 1 ? `${buildingAt(exploded[0].building)} exploded` : `${exploded.length} buildings exploded`;
      alerts.push(`💥 ${what}: ${colonistsDied(deaths)}`);
    }
    if (damaged.length > 0) {
      const one = damaged.length === 1;
      const what = one ? `${buildingAt(damaged[0])} was` : `${damaged.length} buildings were`;
      alerts.push(
        `⚠ ${what} damaged by the power cut: restore power within ${DAMAGE_DEADLINE_MONTHS} months ` +
          `or ${one ? 'it' : 'they'} will explode`,
      );
    }
    // Colony ships: news, shown with the alerts if any.
    for (const r of reports) {
      if (r.shipArrived) {
        alerts.push(`🚀 The colony ship has landed: ${formatNumber(r.shipArrived.colonists)} new colonists joined the base`);
      }
      if (r.shipAnnounced) alerts.push(shipAnnouncement(r.shipAnnounced));
    }
    if (alerts.length > 0) {
      // Ships and meteorites that hit no building are news, not an alarm.
      const harmless = exploded.length === 0 && damaged.length === 0 && meteors.every((m) => !m.destroyed);
      toast.show(alerts.join('  ·  '), harmless ? 'info' : 'error', 8000);
    } else if (repaired.length > 0) {
      refreshPower(repaired);
    } else if (tax > 0) {
      toast.show(`Taxes collected: +${formatCredits(tax)} credits`);
    }
  }

  app.stage.on('pointerup', (e) => {
    if (demolishing) {
      if (camera.wasDrag || e.button !== 0) return;
      hoverAt(e.global.x, e.global.y);
      demolishHovered();
      return;
    }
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
    // Power balance changed: the new building is the first to go dark if power is short.
    const built = sim.build(placing, origin.x, origin.y)!;
    wallet.spend(type.cost);
    buildingLayer.addBuilding(built.building);
    refreshPower(built.repaired);
    updateStatus();
    updateTileInfo();
    cancelPlacement();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (placing || demolishing)) cancelPlacement();
  });
  app.canvas.addEventListener('contextmenu', (e) => {
    if (!placing && !demolishing) return;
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
    const reports: DayReport[] = [];
    for (let i = 0; i < days && !sim.gameOver; i++) reports.push(sim.advanceDay());
    if (days > 0) {
      reportDays(reports);
      updateStatus();
      updateTileInfo(); // countdown of a damaged building under the pointer
    }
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
    messagesPanel,
    messageLog,
    tileInfo,
    toast,
  };
}

main();
