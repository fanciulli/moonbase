/**
 * CSS clip-path of a right triangle `height` px tall and twice as wide, with the
 * right angle in the bottom-left or bottom-right corner. The hypotenuse is a 2:1
 * pixel line like the edges of the map tiles (2 px across for every 1 px up),
 * so it stays crisp. Clicks outside the clipped shape go through to what is below.
 */
export function isoTriangle(height: number, corner: 'left' | 'right'): string {
  const w = 2 * height;
  const pts: [number, number][] =
    corner === 'left' ? [[0, 0], [0, height], [w, height]] : [[w, 0], [w, height], [0, height]];
  for (let y = height; y > 0; y--) {
    // From the far bottom corner up to the top one: up 1 px, then 2 px towards it.
    if (corner === 'left') pts.push([2 * y, y - 1], [2 * y - 2, y - 1]);
    else pts.push([w - 2 * y, y - 1], [w - 2 * y + 2, y - 1]);
  }
  return `polygon(${pts.map(([x, y]) => `${x}px ${y}px`).join(', ')})`;
}
