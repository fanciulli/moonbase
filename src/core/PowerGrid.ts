import { buildingType, type PlacedBuilding } from './GameMap';
import type { Rng } from './Colony';

/**
 * Load shedding: when the buildings use more power than the generators produce,
 * some consumers are disconnected (unpowered) so that the power used by the
 * ones still connected fits in the generation. Pure logic: no PixiJS, no DOM.
 */

/** Power used by the building, in kW (0 for generators and ruins). */
function consumption(b: PlacedBuilding): number {
  return b.condition === 'destroyed' ? 0 : buildingType(b.type).powerConsumption;
}

/** Reconnection priority (lowest first): damaged, then the others, then the ones in `first`. */
function reconnectRank(b: PlacedBuilding, first: ReadonlySet<number>): number {
  if (b.condition === 'damaged') return 0;
  return first.has(b.id) ? 2 : 1;
}

/** Random permutation (Fisher-Yates) of `items`. */
function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * New set of disconnected building ids, starting from `previous` so that the
 * choice stays stable when nothing changes:
 * 1. buildings in `previous` that no longer exist are forgotten;
 * 2. while the connected buildings use more than `generation`, consumers are
 *    disconnected: the ones in `first` (e.g. a building just placed) before any
 *    other, then random connected ones;
 * 3. disconnected buildings are reconnected whenever their consumption fits in
 *    the spare power: damaged ones first (reconnecting them is what repairs
 *    them), then the others in random order, the ones in `first` last.
 * The result always satisfies: connected consumption <= generation.
 */
export function shedLoad(
  buildings: readonly PlacedBuilding[],
  generation: number,
  previous: ReadonlySet<number> = new Set(),
  rng: Rng = Math.random,
  first: ReadonlySet<number> = new Set(),
): Set<number> {
  const off = new Set<number>();
  let used = 0;
  for (const b of buildings) {
    if (consumption(b) === 0) continue;
    if (previous.has(b.id)) off.add(b.id);
    else used += consumption(b);
  }

  if (used > generation) {
    const on = buildings.filter((b) => consumption(b) > 0 && !off.has(b.id));
    const order = [...on.filter((b) => first.has(b.id)), ...shuffled(on.filter((b) => !first.has(b.id)), rng)];
    for (const b of order) {
      if (used <= generation) break;
      off.add(b.id);
      used -= consumption(b);
    }
  }

  const disconnected = shuffled(
    buildings.filter((b) => off.has(b.id)),
    rng,
  ).sort((a, b) => reconnectRank(a, first) - reconnectRank(b, first));
  for (const b of disconnected) {
    if (used + consumption(b) <= generation) {
      off.delete(b.id);
      used += consumption(b);
    }
  }
  return off;
}
