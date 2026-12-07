import { Application, Container, TextureStyle } from 'pixi.js';
import { mapBounds, worldToTile } from './core/iso';
import { Camera } from './render/Camera';
import { IsoGrid } from './render/IsoGrid';
import { PALETTE } from './render/palette';
import { createTileTextures } from './render/pixelTiles';

const MAP_WIDTH = 64;
const MAP_HEIGHT = 64;

// Pixel art: niente filtraggio lineare sulle texture.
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

  const grid = new IsoGrid(MAP_WIDTH, MAP_HEIGHT, createTileTextures());
  world.addChild(grid);

  const camera = new Camera(app, world);
  const b = mapBounds(MAP_WIDTH, MAP_HEIGHT);
  camera.centerOn((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);

  const hud = document.getElementById('hud')!;
  let hovered: { x: number; y: number } | null = null;

  app.stage.on('pointermove', (e) => {
    const local = world.toLocal(e.global);
    const t = worldToTile(local.x, local.y);
    hovered = grid.isInside(t.x, t.y) ? t : null;
    grid.setHighlight(hovered);
  });

  app.ticker.add((ticker) => {
    camera.update(ticker.deltaMS / 1000);
    hud.textContent =
      `Tile: ${hovered ? `${hovered.x}, ${hovered.y}` : '—'}  ·  Zoom: ${camera.zoomLevel}x  ·  ` +
      `Trascina o scroll per muoverti, pinch o +/- per lo zoom`;
  });

  // Utile per debug dalla console del browser.
  (window as unknown as { moonbase: unknown }).moonbase = { app, camera, grid };
}

main();
