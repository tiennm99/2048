/** Outlines of the board cells and tiles of every shape, in tiles, around the centre of a cell. */

/** @typedef {NonNullable<import('../modes/contract.js').ViewCell['shape']>} Shape */
/** @typedef {[number, number]} Point */
/**
 * @typedef {object} Outline
 * @property {Point[]} points Rounded outline, clockwise.
 * @property {Point[]} corners Corners before rounding.
 * @property {number} left Left edge of the box around the outline.
 * @property {number} top Top edge.
 * @property {number} width Width of the box.
 * @property {number} height Height of the box.
 * @property {string} clip The outline as a CSS clip-path of that box.
 */

/** Distance from the centre of a hexagon to its corners, and from the centroid of a triangle to its own. */
const REACH = 1 / Math.sqrt(3);
/** The centre of a triangular cell is the middle of its height; its centroid lies this far below or above. */
export const CENTROID = REACH / 4;
/** Empty rim between the edge of a cell and its tile. */
const RIM = 0.04;
/** Length cut from both sides of a corner to round it. */
const ROUNDING = 0.1;

/**
 * @param {number} count Number of corners.
 * @param {number} reach Distance of the corners from the centre.
 * @param {number} first Angle of the first corner in degrees, 0 right and 90 down.
 * @returns {Point[]} Corners of a regular polygon.
 */
function polygon(count, reach, first) {
  return Array.from({ length: count }, (_, index) => {
    const angle = ((first + (index * 360) / count) * Math.PI) / 180;
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  });
}

/**
 * Replaces each corner by a short curve.
 * @param {Point[]} corners Corners of a polygon.
 * @returns {Point[]} Points of the rounded polygon.
 */
function round(corners) {
  return corners.flatMap((corner, index) => {
    const [before, after] = [corners.at(index - 1), corners[(index + 1) % corners.length]].map((other) => {
      const [dx, dy] = [/** @type {Point} */ (other)[0] - corner[0], /** @type {Point} */ (other)[1] - corner[1]];
      const part = ROUNDING / Math.hypot(dx, dy);
      return [corner[0] + dx * part, corner[1] + dy * part];
    });
    return [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const at = (/** @type {0 | 1} */ axis) =>
        (1 - t) ** 2 * before[axis] + 2 * t * (1 - t) * corner[axis] + t ** 2 * after[axis];
      return /** @type {Point} */ ([at(0), at(1)]);
    });
  });
}

/**
 * @param {Point[]} corners Corners.
 * @param {Point[]} points Outline.
 * @returns {Outline} The outline with its box.
 */
function outline(corners, points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const percent = points.map(([x, y]) => `${(((x - left) / width) * 100).toFixed(2)}% ${(((y - top) / height) * 100).toFixed(2)}%`);
  return { points, corners, left, top, width, height, clip: `polygon(${percent.join(',')})` };
}

/**
 * @param {Point[]} corners Corners of the whole cell, around the middle of the polygon.
 * @param {number} inner Distance from there to the sides.
 * @param {number} [lower] How far the middle of the polygon lies below the centre of the cell.
 * @returns {Outline} Outline inside the rim.
 */
function rounded(corners, inner, lower = 0) {
  const scale = 1 - RIM / inner;
  const inset = corners.map(([x, y]) => /** @type {Point} */ ([x * scale, y * scale + lower]));
  return outline(inset, round(inset));
}

/** @type {Readonly<Record<Shape, Outline>>} */
export const SHAPES = Object.freeze({
  square: rounded(polygon(4, Math.SQRT1_2, -135), 0.5),
  hex: rounded(polygon(6, REACH, -90), 0.5),
  'hex-flat': rounded(polygon(6, REACH, -120), 0.5),
  'tri-up': rounded(polygon(3, REACH, -90), REACH / 2, CENTROID),
  'tri-down': rounded(polygon(3, REACH, -150), REACH / 2, -CENTROID),
  round: outline(polygon(4, 0.5 - RIM, -135), polygon(40, 0.5 - RIM, 0)),
});

/**
 * Writes an outline as an SVG path.
 * @param {Shape | undefined} shape Shape of the cell, square when left out.
 * @param {number} x Centre.
 * @param {number} y Centre.
 * @param {number} [scale] Size, 1 for a normal cell.
 * @returns {string} Path data.
 */
export function shapePath(shape, x, y, scale = 1) {
  const points = SHAPES[shape ?? 'square'].points.map(
    ([dx, dy]) => `${(x + dx * scale).toFixed(3)} ${(y + dy * scale).toFixed(3)}`,
  );
  return `M${points.join('L')}Z`;
}

/**
 * Tells whether a point lies in a cell.
 * @param {import('../modes/contract.js').ViewCell} cell Cell.
 * @param {number} x Point, in tiles.
 * @param {number} y Point, in tiles.
 * @returns {boolean} Whether the point is inside its corners, the rim not included.
 */
export function isInside(cell, x, y) {
  const { corners } = SHAPES[cell.shape ?? 'square'];
  const [px, py] = [(x - cell.x) / (cell.size ?? 1), (y - cell.y) / (cell.size ?? 1)];
  return corners.every(([ax, ay], index) => {
    const [bx, by] = corners[(index + 1) % corners.length];
    return (bx - ax) * (py - ay) >= (by - ay) * (px - ax);
  });
}
