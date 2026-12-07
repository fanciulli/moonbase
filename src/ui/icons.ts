/** Pixel art icons for the DOM UI, from the same canvases the map uses. */

/**
 * Copy of `src` cropped to its content and scaled by the largest integer factor
 * that fits a `box` x `box` square, so pixels stay crisp and square. With
 * `shrink`, an image too big for the box at 1x is halved (or quartered...)
 * instead of overflowing. The returned canvas keeps its native size; its CSS
 * size carries the scale.
 */
export function pixelIcon(
  src: HTMLCanvasElement,
  box: number,
  className: string,
  shrink = false,
): HTMLCanvasElement {
  const canvas = cropToContent(src);
  const side = Math.max(canvas.width, canvas.height);
  const scale = side <= box || !shrink ? Math.max(1, Math.floor(box / side)) : 1 / Math.ceil(side / box);
  canvas.className = className;
  canvas.style.width = `${canvas.width * scale}px`;
  canvas.style.height = `${canvas.height * scale}px`;
  return canvas;
}

/** Copy of the canvas cropped to the bounding box of its non-transparent pixels. */
export function cropToContent(src: HTMLCanvasElement): HTMLCanvasElement {
  const { data } = src.getContext('2d')!.getImageData(0, 0, src.width, src.height);
  let minX = src.width, minY = src.height, maxX = -1, maxY = -1;
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (data[(y * src.width + x) * 4 + 3] === 0) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const out = document.createElement('canvas');
  if (maxX < 0) {
    out.width = src.width;
    out.height = src.height;
    out.getContext('2d')!.drawImage(src, 0, 0);
    return out;
  }
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d')!.drawImage(src, -minX, -minY);
  return out;
}
