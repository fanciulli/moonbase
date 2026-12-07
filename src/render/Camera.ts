import type { Application, Container, FederatedPointerEvent } from 'pixi.js';

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const PAN_SPEED = 600; // screen pixels per second (keyboard)
const PINCH_STEP = 40; // accumulated deltaY needed for one zoom level
const CLICK_TOLERANCE = 4; // screen pixels within which a drag still counts as a click

/**
 * 2D camera for the isometric view.
 *
 * Zoom is always an integer (1x..8x) and the position is rounded to the pixel,
 * so pixel art stays crisp without sampling artifacts.
 *
 * Controls (designed for the MacBook):
 * - mouse / trackpad drag -> pan
 * - two-finger scroll -> pan
 * - pinch (wheel with ctrlKey) or +/- keys -> zoom around the cursor
 * - arrows / WASD -> pan
 */
export class Camera {
  private zoom = 2;
  private dragging = false;
  private dragStart = { x: 0, y: 0 };
  private worldStart = { x: 0, y: 0 };
  private pinchAccumulator = 0;
  private readonly keys = new Set<string>();
  private lastPointer = { x: 0, y: 0 };
  private dragDistance = 0;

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

  /** True if the last pointer press turned into a drag (pan) rather than a click. */
  get wasDrag(): boolean {
    return this.dragDistance > CLICK_TOLERANCE;
  }

  /** Centers the camera on a point in world coordinates. */
  centerOn(wx: number, wy: number) {
    this.world.position.set(
      this.app.screen.width / 2 - wx * this.zoom,
      this.app.screen.height / 2 - wy * this.zoom,
    );
    this.snap();
  }

  /** Sets the zoom keeping the screen point (sx, sy) fixed. */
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

  /** Per-frame update (keyboard pan). dt in seconds. */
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
      this.dragDistance = 0;
    });
    stage.on('pointermove', (e: FederatedPointerEvent) => {
      this.lastPointer = { x: e.global.x, y: e.global.y };
      if (!this.dragging) return;
      this.dragDistance = Math.max(
        this.dragDistance,
        Math.hypot(e.global.x - this.dragStart.x, e.global.y - this.dragStart.y),
      );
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
          // Trackpad pinch (or ctrl + mouse wheel): zoom in integer steps.
          this.pinchAccumulator += e.deltaY;
          if (Math.abs(this.pinchAccumulator) >= PINCH_STEP) {
            this.setZoom(this.zoom + (this.pinchAccumulator < 0 ? 1 : -1), sx, sy);
            this.pinchAccumulator = 0;
          }
        } else {
          // Two-finger scroll: pan.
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
