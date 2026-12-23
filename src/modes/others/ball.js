/**
 * The surface of a football as a board: 12 pentagons and 20 hexagons, drawn as a flat map. Ten columns
 * run around the ball, each with three faces, and the two poles lie above and below them.
 *
 * On the map every hexagonal place has its six neighbours around it as on the ball, except at the edges:
 * the first and the last column touch, and each pole touches the five faces next to it, which form a ring.
 */

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').ViewCell} ViewCell */
/** @typedef {import('../core/boards.js').Board} Board */
/**
 * @typedef {object} Face
 * @property {CellId} id Id: 'column,row', or 'n' and 's' for the poles.
 * @property {boolean} isPentagon Whether it has five sides.
 * @property {CellId[]} ring Neighbours, clockwise as seen from outside.
 * @property {[number, number, number]} centre Direction of its middle from the centre of the ball, of length 1.
 */

const COLUMNS = 10;
const ROWS = 3;
/** Distance between two columns, and from the edge to the middle of the first one, in tiles. */
const COLUMN_WIDTH = Math.sqrt(3) / 2;
const MARGIN = 1 / Math.sqrt(3);
/** Room for a pole above or below the columns. */
const POLE_ROOM = 1.05;

const COLUMN_LIST = Array.from({ length: COLUMNS }, (_, column) => column);
/** @type {(column: number, row: number) => CellId} The face there; columns go around the ball. */
function at(column, row) {
  return `${(column + COLUMNS) % COLUMNS},${row}`;
}

/**
 * Lists the neighbours of a face that is not a pole. Even columns lie half a row lower than odd ones.
 * @param {number} column Column.
 * @param {number} row Row.
 * @returns {CellId[]} Neighbours, clockwise from the one above.
 */
function ringOf(column, row) {
  const isOdd = column % 2 === 1;
  const [upper, lower] = isOdd ? [row - 1, row] : [row, row + 1];
  // Beside a pole the next face of the same row takes the place that the map leaves empty.
  const side = (/** @type {number} */ step, /** @type {number} */ other) =>
    other >= 0 && other < ROWS ? at(column + step, other) : at(column + 2 * step, row);
  const above = row > 0 ? [at(column, row - 1)] : isOdd ? ['n'] : [];
  const below = row < ROWS - 1 ? [at(column, row + 1)] : isOdd ? [] : ['s'];
  return [...above, side(1, upper), side(1, lower), ...below, side(-1, lower), side(-1, upper)];
}

/**
 * @param {number} column Column of a face.
 * @param {number} slope Height over distance from the axis.
 * @returns {Face['centre']} Its direction.
 */
function direction(column, slope) {
  const [angle, length] = [(column * Math.PI) / 5, Math.hypot(1, slope)];
  return [Math.cos(angle) / length, Math.sin(angle) / length, slope / length];
}

/** A pentagon beside the equator lies as high as half its distance from the axis. */
const PENTAGON_SLOPE = 1 / 2;
/** The slopes of the hexagons, from three pentagons around each: one at the pole, or all beside the equator. */
const [PENTAGON_HEIGHT, PENTAGON_REACH] = [1 / Math.sqrt(5), 2 / Math.sqrt(5)];
const PAIR_REACH = 2 * PENTAGON_REACH * Math.cos(Math.PI / 5);
const HIGH_SLOPE = (1 + 2 * PENTAGON_HEIGHT) / PAIR_REACH;
const LOW_SLOPE = PENTAGON_HEIGHT / (PAIR_REACH + PENTAGON_REACH);
/** Slopes by row, for odd and for even columns. */
const ODD_SLOPES = [HIGH_SLOPE, LOW_SLOPE, -PENTAGON_SLOPE];
const EVEN_SLOPES = [PENTAGON_SLOPE, -LOW_SLOPE, -HIGH_SLOPE];

/** @type {Face[]} */
const PLACES = COLUMN_LIST.flatMap((column) =>
  Array.from({ length: ROWS }, (_, row) => {
    const ring = ringOf(column, row);
    const slope = (column % 2 === 1 ? ODD_SLOPES : EVEN_SLOPES)[row];
    return { id: at(column, row), isPentagon: ring.length === 5, ring, centre: direction(column, slope) };
  }),
);

/** All 32 faces by id. */
export const FACES = new Map(
  [
    { id: 'n', isPentagon: true, ring: [9, 7, 5, 3, 1].map((column) => at(column, 0)), centre: /** @type {Face['centre']} */ ([0, 0, 1]) },
    ...PLACES,
    { id: 's', isPentagon: true, ring: [0, 2, 4, 6, 8].map((column) => at(column, ROWS - 1)), centre: /** @type {Face['centre']} */ ([0, 0, -1]) },
  ].map((face) => [face.id, face]),
);

/** @type {(id: CellId) => Face} */
export const faceAt = (id) => /** @type {Face} */ (FACES.get(id));

/** @type {ReadonlyMap<CellId, CellId[]>} Neighbours by face. */
export const NEAR = new Map([...FACES.values()].map(({ id, ring }) => [id, ring]));

/**
 * Finds the face that lies straight on. Behind a hexagon that is the opposite side; behind a pentagon two
 * sides lie equally straight, and the way goes to the right.
 * @param {CellId} from Face before.
 * @param {CellId} to Its neighbour that is being crossed.
 * @returns {CellId} The next face.
 */
export function straightOn(from, to) {
  const { ring } = faceAt(to);
  return ring[(ring.indexOf(from) + 3) % ring.length];
}

/**
 * @param {CellId} a A face.
 * @param {CellId} b Another face.
 * @returns {number} Square of the distance between their middles on a ball of radius 1.
 */
export function squaredDistance(a, b) {
  const [from, to] = [faceAt(a).centre, faceAt(b).centre];
  return from.reduce((sum, value, axis) => sum + (value - to[axis]) ** 2, 0);
}

/** @type {(face: Face) => ViewCell} Place of a face on the map. */
function placeOf({ id, isPentagon }) {
  const shape = isPentagon ? 'round' : 'hex-flat';
  const [width, height] = [MARGIN * 2 + (COLUMNS - 1) * COLUMN_WIDTH, 2 * POLE_ROOM + ROWS + 0.5];
  if (id === 'n') return { id, x: width / 2, y: 0.5, shape, label: 'Cực trên' };
  if (id === 's') return { id, x: width / 2, y: height - 0.5, shape, label: 'Cực dưới' };
  const [column, row] = id.split(',').map(Number);
  return {
    id,
    x: MARGIN + column * COLUMN_WIDTH,
    y: POLE_ROOM + row + (column % 2 === 1 ? 0.5 : 1),
    shape,
    label: `Cột ${column + 1}, ô ${row + 1}${isPentagon ? ', ô tròn' : ''}`,
  };
}

/** @type {Board} The map. Tiles do not slide together on it, so it has no directions. */
export const BALL = {
  width: MARGIN * 2 + (COLUMNS - 1) * COLUMN_WIDTH,
  height: 2 * POLE_ROOM + ROWS + 0.5,
  cells: [...FACES.values()].map(placeOf),
  open: [...FACES.keys()],
  directions: [],
  lines: {},
};
