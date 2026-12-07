import type { Application, Container, FederatedPointerEvent } from 'pixi.js';

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const PAN_SPEED = 600; // pixel schermo al secondo (tastiera)
const PINCH_STEP = 40; // deltaY accumulato necessario per un livello di zoom

/**
 * Camera 2D per la vista isometrica.
 *
 * Lo zoom è sempre intero (1x..8x) e la posizione è arrotondata al pixel,
 * così la pixel art resta nitida senza artefatti di campionamento.
 *
 * Controlli (pensati per MacBook):
 * - trascinamento con il mouse / trackpad -> pan
 * - scroll a due dita -> pan
 * - pinch (wheel con ctrlKey) oppure tasti +/- -> zoom attorno al cursore
 * - frecce / WASD -> pan
 */
export class Camera {
  private zoom = 2;
  private dragging = false;
  private dragStart = { x: 0, y: 0 };
  private worldStart = { x: 0, y: 0 };
  private pinchAccumulator = 0;
  private readonly keys = new Set<string>();
  private lastPointer = { x: 0, y: 0 };

  constructor(
    private readonly app: Application,
    private readonly world: Container,
  ) {
    world.scale.set(this.zoom);
    this.bindEvents();
  }

  get zoomLevel(): number {
    return this.zoom;
  }

  /** Centra la camera su un punto in coordinate mondo. */
  centerOn(wx: number, wy: number) {
    this.world.position.set(
      this.app.screen.width / 2 - wx * this.zoom,
      this.app.screen.height / 2 - wy * this.zoom,
    );
    this.snap();
  }

  /** Imposta lo zoom mantenendo fermo il punto schermo (sx, sy). */
  setZoom(level: number, sx = this.app.screen.width / 2, sy = this.app.screen.height / 2) {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(level)));
    if (next === this.zoom) return;
    const wx = (sx - this.world.x) / this.zoom;
    const wy = (sy - this.world.y) / this.zoom;
    this.zoom = next;
    this.world.scale.set(next);
    this.world.position.set(sx - wx * next, sy - wy * next);
    this.snap();
  }

  /** Aggiornamento per frame (pan da tastiera). dt in secondi. */
  update(dt: number) {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('a')) dx += 1;
    if (this.keys.has('ArrowRight') || this.keys.has('d')) dx -= 1;
    if (this.keys.has('ArrowUp') || this.keys.has('w')) dy += 1;
    if (this.keys.has('ArrowDown') || this.keys.has('s')) dy -= 1;
    if (dx || dy) {
      this.world.x += dx * PAN_SPEED * dt;
      this.world.y += dy * PAN_SPEED * dt;
      this.snap();
    }
  }

  private snap() {
    this.world.position.set(Math.round(this.world.x), Math.round(this.world.y));
  }

  private bindEvents() {
    const stage = this.app.stage;
    stage.eventMode = 'static';
    stage.hitArea = this.app.screen;

    stage.on('pointerdown', (e: FederatedPointerEvent) => {
      this.dragging = true;
      this.dragStart = { x: e.global.x, y: e.global.y };
      this.worldStart = { x: this.world.x, y: this.world.y };
    });
    stage.on('pointermove', (e: FederatedPointerEvent) => {
      this.lastPointer = { x: e.global.x, y: e.global.y };
      if (!this.dragging) return;
      this.world.position.set(
        this.worldStart.x + (e.global.x - this.dragStart.x),
        this.worldStart.y + (e.global.y - this.dragStart.y),
      );
      this.snap();
    });
    const stop = () => (this.dragging = false);
    stage.on('pointerup', stop);
    stage.on('pointerupoutside', stop);

    const canvas = this.app.canvas;
    canvas.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (e.ctrlKey) {
          // Pinch sul trackpad (o ctrl + rotella del mouse): zoom a scatti interi.
          this.pinchAccumulator += e.deltaY;
          if (Math.abs(this.pinchAccumulator) >= PINCH_STEP) {
            this.setZoom(this.zoom + (this.pinchAccumulator < 0 ? 1 : -1), sx, sy);
            this.pinchAccumulator = 0;
          }
        } else {
          // Scroll a due dita: pan.
          this.world.x -= e.deltaX;
          this.world.y -= e.deltaY;
          this.snap();
        }
      },
      { passive: false },
    );

    window.addEventListener('keydown', (e) => {
      if (e.key === '+' || e.key === '=') this.setZoom(this.zoom + 1, this.lastPointer.x, this.lastPointer.y);
      else if (e.key === '-') this.setZoom(this.zoom - 1, this.lastPointer.x, this.lastPointer.y);
      else this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    window.addEventListener('blur', () => this.keys.clear());
  }
}
