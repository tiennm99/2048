/** Modes in which one tile at a time slides around a ball, and atomic nuclei fuse into heavier ones. */
import { isCount } from '../core/checks.js';
import { pick, randomInt, shuffle, weighted } from '../core/rng.js';
import { makeSlideMode } from '../core/slide.js';
import { BALL, FACES, faceAt, NEAR, squaredDistance, straightOn } from './ball.js';
import { tilesByCell } from './cells.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */
/**
 * @typedef {object} Nucleus
 * @property {string} name Text on the tile.
 * @property {number} reach Most faces it slides in one move.
 * @property {number} points Points for making it by a fusion.
 * @property {{ to: string, points: number, from: number, until: number }} [decay] What it turns into, the points
 * that brings, and the fewest and the most moves until then, the move that makes it included.
 */
/** @typedef {{ parts: Tile[], make: string }} Fusion Tiles that fuse, the one that is hit first, and the result. */
/** @typedef {{ path: CellId[], fusion: Fusion | null }} Slide Faces crossed, without the first one, and what is hit. */

const FIRST_TILES = 5;
const HEXAGONS = [...FACES.values()].filter(({ isPentagon }) => !isPentagon).map(({ id }) => id);

/**
 * Finds how far a tile slides.
 * @param {Map<CellId, Tile>} at Tiles by face.
 * @param {Tile} tile The tile.
 * @param {CellId} towards Neighbouring face where it starts to go.
 * @param {number} reach Most faces it can go.
 * @param {(mover: Tile, target: Tile, from: CellId, at: Map<CellId, Tile>) => Fusion | null} meet What a tile does to the one it
 * runs into; `from` is the face where it stands then.
 * @returns {Slide} The way.
 */
function slideOf(at, tile, towards, reach, meet) {
  /** @type {CellId[]} */
  const path = [];
  for (let [from, to] = [tile.cell, towards]; path.length < reach; [from, to] = [to, straightOn(from, to)]) {
    const target = at.get(to);
    if (target) return { path, fusion: meet(tile, target, from, at) };
    path.push(to);
    // The way bends on the ball. Only hydrogen, the first nucleus, follows it beyond a pentagon.
    if (tile.value !== 1 && path.length > 1 && faceAt(from).isPentagon) break;
  }
  return { path, fusion: null };
}

/**
 * Makes a mode of nuclei. The value of a tile is the place of its nucleus in the list, from 1.
 * @param {Omit<import('../core/slide.js').SlideDefinition, 'board' | 'group' | 'spawn' | 'start'> & {
 *   nuclei: ReadonlyArray<Nucleus>,
 *   pairs: Record<string, string>,
 *   triple?: { of: string, make: string },
 *   settle?: (turn: Turn, tile: Tile) => void,
 *   after: (turn: Turn, landed: CellId) => void,
 * }} definition The usual definition; the nuclei; what two of them make, by their names with a plus between,
 * in the order of the list; the nucleus that only fuses three at once; what happens to a tile that stops
 * without a fusion; and what follows a move that ended on a face.
 * @returns {Mode} The mode.
 */
function sphereMode({ nuclei, pairs, triple, settle, after, ...definition }) {
  const valueOf = (/** @type {string} */ name) => nuclei.findIndex((nucleus) => nucleus.name === name) + 1;
  const nameOf = (/** @type {Tile} */ { value }) => nuclei[value - 1].name;

  /** @type {Parameters<typeof slideOf>[4]} */
  function meet(mover, target, from, at) {
    if (triple && nameOf(mover) === triple.of && nameOf(target) === triple.of) {
      const third = (NEAR.get(from) ?? [])
        .filter((cell) => cell !== mover.cell && NEAR.get(target.cell)?.includes(cell))
        .map((cell) => at.get(cell))
        .find((tile) => tile && nameOf(tile) === triple.of);
      return third ? { parts: [target, mover, third], make: triple.make } : null;
    }
    const [light, heavy] = [mover, target].sort((a, b) => a.value - b.value).map(nameOf);
    const make = pairs[`${light}+${heavy}`];
    return make ? { parts: [target, mover], make } : null;
  }

  /** @type {(at: Map<CellId, Tile>, tile: Tile, towards: CellId) => Slide} */
  const slide = (at, tile, towards) => slideOf(at, tile, towards, nuclei[tile.value - 1].reach, meet);

  /** @type {(turn: Turn, name: string) => { value: number, left?: number }} A new nucleus with its time to live. */
  function nucleus({ state }, name) {
    const value = valueOf(name);
    const { decay } = nuclei[value - 1];
    return decay ? { value, left: randomInt(state, decay.from, decay.until) } : { value };
  }

  return makeSlideMode({
    ...definition,
    group: 'shape',
    input: 'pair',
    board: BALL,
    start(turn) {
      for (const cell of shuffle(turn.state, HEXAGONS).slice(0, FIRST_TILES)) turn.add(cell, 1);
    },
    isValue: (value) => isCount(value) && value >= 1 && value <= nuclei.length,
    tags: {
      left(left, { value }) {
        const { decay } = nuclei[value - 1];
        return decay ? isCount(left) && left >= 1 && left < decay.until : left === undefined;
      },
    },
    face: (tile) => ({
      text: nameOf(tile),
      look: tile.value - 1,
      ...(tile.left !== undefined && { note: String(tile.left), label: `${nameOf(tile)}, phân rã sau ${tile.left} lượt` }),
    }),
    cells: {
      targets(state) {
        const at = tilesByCell(state);
        const canGo = (/** @type {Tile} */ tile, /** @type {CellId} */ towards) => {
          const { path, fusion } = slide(at, tile, towards);
          return path.length > 0 || fusion !== null;
        };
        return state.tiles.flatMap((tile) =>
          faceAt(tile.cell)
            .ring.filter((towards) => canGo(tile, towards))
            .map((towards) => [tile.cell, towards]),
        );
      },
      use(turn, [from, towards]) {
        const tile = /** @type {Tile} */ (turn.tileAt(from));
        const { path, fusion } = slide(tilesByCell(turn.state), tile, towards);
        turn.state.moves += 1;
        for (const cell of path) {
          turn.move(/** @type {Tile} */ (turn.state.tiles.find(({ key }) => key === tile.key)), cell);
          turn.snap();
        }
        const landed = fusion ? fusion.parts[0].cell : path[path.length - 1];
        if (fusion) {
          const parts = fusion.parts.map(({ key }) => /** @type {Tile} */ (turn.state.tiles.find((one) => one.key === key)));
          turn.merge(parts, [landed], nucleus(turn, fusion.make), nuclei[valueOf(fusion.make) - 1].points);
        } else settle?.(turn, /** @type {Tile} */ (turn.tileAt(landed)));
        turn.snap();
        after(turn, landed);
      },
    },
  });
}

const MAP_TEXT =
  'Bàn là mặt quả bóng đá trải phẳng: 20 ô lục giác và 12 ô tròn, tức ô ngũ giác. Hai ô chạm cạnh nhau trên hình thì kề nhau. Ngoài ra, cột đầu kề với cột cuối; ô tròn trên đỉnh kề với 5 ô lục giác cao nhất, ô tròn dưới đáy kề với 5 ô lục giác thấp nhất, và mỗi nhóm 5 ô ấy kề nhau thành một vòng.';
const SLIDE_TEXT =
  'Mỗi lượt chọn một khối rồi chọn ô kề nó để đẩy đi. Khối trượt thẳng tới khi gặp khối khác hoặc hết tầm; đi qua ô tròn thì rẽ sang bên phải. Trừ H, khối đã đi xuyên qua một ô tròn thì dừng ngay ở ô sau đó.';

const MOVES = 50;
const IRON_BONUS = 200;
/** From this many free faces down, new hydrogen keeps away from the last move. */
const CROWDED = 10;
const PENTAGON_WEIGHT = 0.3;
const HELIUM = 2;
const CARBON = 3;
const IRON = 8;

const hasIron = (/** @type {SlideState} */ { tiles }) => tiles.some(({ value }) => value === IRON);

/**
 * Adds a hydrogen; on a pentagon it becomes helium at once.
 * @param {Turn} turn Turn.
 * @param {CellId} landed Face where the last move ended.
 */
function rain(turn, landed) {
  const empty = turn.emptyCells();
  if (empty.length === 0) return;
  const weights = empty.map((cell) => {
    const weight = faceAt(cell).isPentagon ? PENTAGON_WEIGHT : 1;
    return /** @type {const} */ ([cell, empty.length <= CROWDED ? weight * squaredDistance(cell, landed) : weight]);
  });
  const cell = weighted(turn.state, weights);
  turn.add(cell, faceAt(cell).isPentagon ? HELIUM : 1);
}

/** @type {Mode} From hydrogen to iron in fifty moves. */
export const sphereFusion = sphereMode({
  id: 'sphere-fusion',
  name: 'Lò sao trên quả cầu',
  tagline: 'Đẩy từng khối trên mặt cầu, hợp nhất H thành Fe trong 50 lượt.',
  rules: [
    MAP_TEXT,
    `${SLIDE_TEXT} Tầm đi: H và He 4 ô, C và O 3 ô, Ne 2 ô, Mg và Si 1 ô; Fe không đi được.`,
    'Đâm vào khối hợp được, hai khối thành một ở ô bị đâm: H + H = He, C + He = O, O + He = Ne, Ne + He = Mg, Mg + He = Si, Si + Si = Fe. Hai khối He chỉ hợp khi có khối He thứ ba kề cả hai khối, và cả ba thành C. Ô của khối bị đâm cũng tính vào tầm đi.',
    'H dừng lại trên ô tròn trống thì tự thành He. Tạo được He được 4 điểm, C 12, O 16, Ne 20, Mg 24, Si 28, Fe 56.',
    'Ván mới có 5 khối H. Sau mỗi lượt có một khối H mới, hoặc hai khối nếu lúc đó bàn có ít nhất 8 khối từ He trở lên, trong đó ít nhất 4 khối từ C trở lên. H ít khi rơi vào ô tròn; nếu có thì thành He ngay, không có điểm. Khi chỉ còn 10 ô trống trở xuống, H mới thường rơi xa ô mà lượt vừa rồi kết thúc.',
    'Tạo được Fe trong 50 lượt là thắng, được thêm 200 điểm, và ván kết thúc. Ván cũng kết thúc khi hết 50 lượt hoặc không khối nào đi được nữa.',
  ],
  goal: 'Fe',
  sources: ['https://github.com/Rayoque/stellar-fusion'],
  nuclei: [
    { name: 'H', reach: 4, points: 0 },
    { name: 'He', reach: 4, points: 4 },
    { name: 'C', reach: 3, points: 12 },
    { name: 'O', reach: 3, points: 16 },
    { name: 'Ne', reach: 2, points: 20 },
    { name: 'Mg', reach: 1, points: 24 },
    { name: 'Si', reach: 1, points: 28 },
    { name: 'Fe', reach: 0, points: 56 },
  ],
  pairs: { 'H+H': 'He', 'He+C': 'O', 'He+O': 'Ne', 'He+Ne': 'Mg', 'He+Mg': 'Si', 'Si+Si': 'Fe' },
  triple: { of: 'He', make: 'C' },
  settle(turn, tile) {
    if (tile.value !== 1 || !faceAt(tile.cell).isPentagon) return;
    turn.change(tile, HELIUM);
    turn.gain(tile.cell, 4);
  },
  after(turn, landed) {
    if (hasIron(turn.state)) turn.gain(landed, IRON_BONUS);
    const heavierThan = (/** @type {number} */ value) => turn.state.tiles.filter((tile) => tile.value >= value).length;
    const drops = heavierThan(HELIUM) >= 8 && heavierThan(CARBON) >= 4 ? 2 : 1;
    for (let drop = 0; drop < drops; drop += 1) rain(turn, landed);
  },
  wins: hasIron,
  ends: (state) => state.moves >= MOVES || hasIron(state),
  stats: ({ moves }) => [{ label: 'Còn lại', value: `${MOVES - moves} lượt` }],
});

const DEUTERIUM = 2;
const STABLE_IRON = 18;

/** @type {ReadonlyArray<Nucleus>} */
const ISOTOPES = [
  { name: 'H', reach: 4, points: 0 },
  { name: 'D', reach: 4, points: 1 },
  { name: 'He3', reach: 4, points: 1.5 },
  { name: 'He4', reach: 4, points: 2 },
  { name: 'Be7', reach: 3, points: 3, decay: { to: 'He4', points: -3, from: 12, until: 24 } },
  { name: 'Be8', reach: 3, points: 4, decay: { to: 'He4', points: -4, from: 4, until: 8 } },
  { name: 'C12', reach: 3, points: 6 },
  { name: 'O16', reach: 3, points: 8 },
  { name: 'Ne20', reach: 2, points: 10, decay: { to: 'O16', points: -10, from: 10, until: 20 } },
  { name: 'Mg24', reach: 2, points: 12 },
  { name: 'Si28', reach: 1, points: 14 },
  { name: 'S32', reach: 1, points: 16 },
  { name: 'Ar36', reach: 1, points: 18 },
  { name: 'Ca40', reach: 1, points: 20 },
  { name: 'Ti44', reach: 1, points: 22 },
  { name: 'Cr48', reach: 1, points: 24 },
  { name: 'Fe52', reach: 1, points: 26, decay: { to: 'Cr48', points: -26, from: 8, until: 16 } },
  { name: 'Fe56', reach: 0, points: 56 },
  { name: 'Ni56', reach: 1, points: 28, decay: { to: 'Fe56', points: 56, from: 6, until: 12 } },
];

/**
 * Lets a move pass for every nucleus that decays, also for one that this move has made.
 * @param {Turn} turn Turn.
 */
function age(turn) {
  for (const tile of turn.state.tiles) {
    const { decay } = ISOTOPES[tile.value - 1];
    if (!decay) continue;
    if (tile.left > 1) turn.change(tile, { value: tile.value, left: tile.left - 1 });
    else {
      turn.change(tile, ISOTOPES.findIndex(({ name }) => name === decay.to) + 1);
      turn.gain(tile.cell, decay.points);
    }
  }
}

/** @type {Mode} The long chain of isotopes, some of which decay, until the ball is full. */
export const sphereIsotopes = sphereMode({
  id: 'sphere-isotopes',
  name: 'Đồng vị trên quả cầu',
  tagline: 'Chuỗi 19 đồng vị trên mặt cầu; vài loại phân rã sau ít lượt.',
  rules: [
    MAP_TEXT,
    `${SLIDE_TEXT} Tầm đi: từ H đến He4 là 4 ô, từ Be7 đến O16 là 3 ô, Ne20 và Mg24 là 2 ô, từ Si28 đến Fe52 và Ni56 là 1 ô; Fe56 không đi được.`,
    'Đâm vào khối hợp được, hai khối thành một ở ô bị đâm, và ô đó cũng tính vào tầm đi: H + H = D, D + H = He3, He3 + He3 = He4, He4 + He3 = Be7, He4 + He4 = Be8, Be8 + He4 = C12, C12 + He4 = O16, O16 + He4 = Ne20, Ne20 + He4 = Mg24, C12 + C12 = Ne20, O16 + O16 = Si28. Từ Si28, mỗi lần thêm He4 lần lượt được S32, Ar36, Ca40, Ti44, Cr48, Fe52, Ni56. Be7, Mg24, Ni56 và Fe56 không hợp với khối nào.',
    'Số nhỏ trên khối cho biết còn bao nhiêu lượt thì nó phân rã. Khi mới tạo ra, Be7 còn 11 đến 23 lượt rồi thành He4 (trừ 3 điểm), Be8 còn 3 đến 7 lượt rồi thành He4 (trừ 4), Ne20 còn 9 đến 19 lượt rồi thành O16 (trừ 10), Fe52 còn 7 đến 15 lượt rồi thành Cr48 (trừ 26), Ni56 còn 5 đến 11 lượt rồi thành Fe56 (cộng 56).',
    'Điểm khi hợp: D 1, He3 1,5, He4 2, Be7 3, Be8 4, C12 6, O16 8, Ne20 10, Mg24 12, Si28 14, rồi mỗi bậc sau thêm 2, tới Ni56 là 28. Ván mới có 5 khối H. Sau mỗi lượt có một khối mới ở ô trống ngẫu nhiên: H (90%) hoặc D (10%). Ô tròn không làm H đổi thành khối khác.',
    'Có Fe56 trên bàn là thắng, sau đó bạn vẫn có thể chơi tiếp để thêm điểm. Hết ván khi cả 32 ô đều có khối hoặc không khối nào đi được nữa.',
  ],
  goal: 'Fe56',
  sources: [
    'https://github.com/Rayoque/stellar-fusion/blob/HEAD/src/game/rules.ts',
    'https://dimit.me/Fe26/',
  ],
  nuclei: ISOTOPES,
  pairs: {
    'H+H': 'D',
    'H+D': 'He3',
    'He3+He3': 'He4',
    'He3+He4': 'Be7',
    'He4+He4': 'Be8',
    'He4+Be8': 'C12',
    'He4+C12': 'O16',
    'He4+O16': 'Ne20',
    'He4+Ne20': 'Mg24',
    'He4+Si28': 'S32',
    'He4+S32': 'Ar36',
    'He4+Ar36': 'Ca40',
    'He4+Ca40': 'Ti44',
    'He4+Ti44': 'Cr48',
    'He4+Cr48': 'Fe52',
    'He4+Fe52': 'Ni56',
    'O16+O16': 'Si28',
    'C12+C12': 'Ne20',
  },
  after(turn) {
    age(turn);
    const empty = turn.emptyCells();
    if (empty.length > 0) turn.add(pick(turn.state, empty), weighted(turn.state, [[1, 90], [DEUTERIUM, 10]]));
  },
  wins: ({ tiles }) => tiles.some(({ value }) => value === STABLE_IRON),
  ends: ({ tiles }) => tiles.length === FACES.size,
  stats: ({ tiles }) => [{ label: 'Ô trống', value: String(FACES.size - tiles.length) }],
});
