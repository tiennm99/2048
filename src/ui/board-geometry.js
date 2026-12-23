/** Where things are on a board: which cell a pointer is over, which one comes next, where a swipe goes. */
import { isInside } from './shapes.js';

/** @typedef {import('../modes/contract.js').ViewCell} ViewCell */
/** @typedef {import('../modes/contract.js').Direction} Direction */
/** @typedef {{ x: number, cells: ViewCell[] }} Column */

/** How far beside a cell, in tiles from its centre, a press still counts for it. */
const NEAR = 0.72;
/** A dragged path enters a cell only this close to its centre, so that a diagonal misses the corners. */
const CORE = 0.4;
/** Cells this close to each other, in tiles, can follow one another in a path; a diagonal is 1.42. */
const STEP = 1.5;
/** A swipe this far from every direction, in degrees, means none of them. */
const SWIPE_SPREAD = 60;

/** @type {(cell: ViewCell, x: number, y: number) => number} Distance from the centre, in sizes of the cell. */
const distance = (cell, x, y) => Math.hypot(cell.x - x, cell.y - y) / (cell.size ?? 1);

/**
 * Indexes things by a property.
 * @template {object} T
 * @template {keyof T} K
 * @param {readonly T[]} items Things.
 * @param {K} key Name of the property, different for each of them.
 * @returns {Map<T[K], T>} The things by its value.
 */
export function indexBy(items, key) {
  return new Map(items.map((item) => [item[key], item]));
}

/**
 * Finds the cell under a point.
 * @param {readonly ViewCell[]} cells Cells.
 * @param {number} x Point, in tiles.
 * @param {number} y Point, in tiles.
 * @returns {ViewCell | null} The cell, or null when the point is on none that can be chosen.
 */
export function cellAt(cells, x, y) {
  const open = cells.filter((cell) => cell.kind !== 'blocked' && distance(cell, x, y) <= NEAR);
  open.sort((a, b) => distance(a, x, y) - distance(b, x, y));
  return open.find((cell) => isInside(cell, x, y)) ?? open[0] ?? null;
}

/**
 * Finds the cells whose middle a pointer passes on its way.
 * @param {readonly ViewCell[]} cells Cells.
 * @param {{ x: number, y: number }} from Start, in tiles.
 * @param {{ x: number, y: number }} to End, in tiles.
 * @returns {ViewCell[]} Cells in the order they are entered.
 */
export function cellsAlong(cells, from, to) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.2));
  /** @type {ViewCell[]} */
  const passed = [];
  for (let step = 1; step <= steps; step += 1) {
    const [x, y] = [from.x + ((to.x - from.x) * step) / steps, from.y + ((to.y - from.y) * step) / steps];
    const cell = cells.find((one) => one.kind !== 'blocked' && distance(one, x, y) <= CORE);
    if (cell && cell !== passed.at(-1)) passed.push(cell);
  }
  return passed;
}

/**
 * Tells whether two cells are next to each other, corners included.
 * @param {ViewCell | undefined} a A cell.
 * @param {ViewCell | undefined} b Another cell.
 * @returns {boolean} Whether they touch.
 */
export function areClose(a, b) {
  return !!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) <= (STEP * ((a.size ?? 1) + (b.size ?? 1))) / 2;
}

/**
 * Finds the cell an arrow key leads to.
 * @param {readonly ViewCell[]} cells Cells.
 * @param {ViewCell} from Present cell.
 * @param {number} dx -1 left, 1 right, else 0.
 * @param {number} dy -1 up, 1 down, else 0.
 * @returns {ViewCell} The nearest cell that way, or the present one at the edge.
 */
export function cellTowards(cells, from, dx, dy) {
  let best = from;
  let least = Infinity;
  for (const cell of cells) {
    const ahead = (cell.x - from.x) * dx + (cell.y - from.y) * dy;
    const aside = Math.abs((cell.x - from.x) * dy) + Math.abs((cell.y - from.y) * dx);
    // Hexagons have no cell straight above, so anything less than 45 degrees off the line will do.
    if (cell.kind === 'blocked' || ahead < 0.1 || aside > ahead) continue;
    const cost = ahead + 2 * aside;
    if (cost < least) [best, least] = [cell, cost];
  }
  return best;
}

/**
 * Splits a board into columns.
 * @param {readonly ViewCell[]} cells Cells.
 * @returns {Column[]} Columns from the left, each with its cells from the top.
 */
export function columnsOf(cells) {
  /** @type {Map<number, ViewCell[]>} */
  const columns = new Map();
  for (const cell of cells) columns.set(cell.x, [...(columns.get(cell.x) ?? []), cell]);
  return [...columns]
    .sort(([a], [b]) => a - b)
    .map(([x, column]) => ({ x, cells: column.sort((a, b) => a.y - b.y) }));
}

/**
 * Finds the direction a swipe is meant for.
 * @param {readonly Direction[]} directions Directions of the mode.
 * @param {number} dx Movement to the right.
 * @param {number} dy Movement down.
 * @returns {Direction | null} The direction nearest in angle, or null when none is near.
 */
export function swipeDirection(directions, dx, dy) {
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  /** @type {Direction | null} */
  let best = null;
  let least = SWIPE_SPREAD;
  for (const direction of directions) {
    if (direction.angle === null) continue;
    const off = Math.abs(((((angle - direction.angle) % 360) + 540) % 360) - 180);
    if (off <= least) [best, least] = [direction, off];
  }
  return best;
}

/**
 * Places the button of a direction around the middle of the direction pad.
 * @param {number} angle Angle of the direction, 0 right and 90 down.
 * @param {boolean} [inCircle] Whether the buttons stand in a circle, not on the edge of a square.
 * @returns {{ x: number, y: number }} Place, -1 to 1 on both axes.
 */
export function padPlace(angle, inCircle = false) {
  const [x, y] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const reach = inCircle ? 1 : Math.max(Math.abs(x), Math.abs(y));
  return { x: x / reach, y: y / reach };
}
