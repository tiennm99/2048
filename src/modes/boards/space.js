import { isJammed, neighbours, spaceBoard } from '../core/boards.js';
import { isPowerOfTwo } from '../core/checks.js';
import { numberFace } from '../core/face.js';
import { equalTiles } from '../core/recipes.js';
import { chance, weighted } from '../core/rng.js';
import { goalText, newTilesText, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TABLE } from '../core/turn.js';
import { pairMode } from './pair-mode.js';

/** @typedef {import('../core/turn.js').Turn} Turn */

const DEPTH = { ways: /** @type {[string, string]} */ (['Lớp trước', 'Lớp sau']), keys: /** @type {[string, string]} */ (['q', 'e']) };
const CUBE_3 = spaceBoard(3, 3, [{ size: 3, ...DEPTH }], ([z]) => ({ column: z, row: 0, label: `Lớp ${z + 1}` }));
const CUBE_4 = spaceBoard(4, 4, [{ size: 4, ...DEPTH }], ([z]) => ({
  column: z % 2,
  row: Math.floor(z / 2),
  label: `Lớp ${z + 1}`,
}));
const FOUR_D = spaceBoard(
  2,
  2,
  [
    { size: 2, ways: ['Khung trái', 'Khung phải'], keys: ['q', 'e'] },
    { size: 2, ways: ['Khung trên', 'Khung dưới'], keys: ['r', 'f'] },
  ],
  ([z, w]) => ({ column: z, row: w, label: `Khung ${1 + z + 2 * w}` }),
);
const FIVE_D = spaceBoard(
  2,
  2,
  [
    { size: 2, ways: ['Khung trái', 'Khung phải'], keys: ['q', 'e'] },
    { size: 2, ways: ['Khung trên', 'Khung dưới'], keys: ['r', 'f'] },
    { size: 2, ways: ['Nhóm trái', 'Nhóm phải'], keys: ['t', 'g'] },
  ],
  ([z, w, v]) => ({ column: z + 2 * v, row: w, label: `${v === 0 ? 'Trái' : 'Phải'} ${1 + z + 2 * w}` }),
);

const DEPTH_TEXT =
  'Trái, phải, lên, xuống đẩy khối trong từng lớp. Hai nút Lớp trước và Lớp sau đẩy khối xuyên qua các lớp: hai ô cùng vị trí ở hai lớp liền nhau là hai ô kề nhau.';
const CUBE_3_TEXT = `Bàn là khối lập phương 3×3×3, vẽ thành ba lớp 3×3 xếp chồng từ trước ra sau. ${DEPTH_TEXT}`;

const SPARK_MOVES = 200;
/** @type {(tile: { spark?: boolean }) => boolean} */
const isSpark = (tile) => tile.spark === true;

/**
 * The tumbling cube is stored the way it stands: 'x,y,z' with y counted down from the top, so tiles
 * always fall in the direction 'down'. Each map gives the new cell of a tile after a quarter turn.
 * @type {Record<string, (x: number, y: number, z: number) => number[]>}
 */
const QUARTER_TURNS = {
  right: (x, y, z) => [2 - y, x, z],
  left: (x, y, z) => [y, 2 - x, z],
  back: (x, y, z) => [x, z, 2 - y],
  front: (x, y, z) => [x, 2 - z, y],
};
const TUMBLING_CUBE = spaceBoard(3, 3, [{ size: 3, ...DEPTH }], ([z]) => ({
  column: z,
  row: 0,
  label: ['Lớp trước', 'Lớp giữa', 'Lớp sau'][z],
}));
const TUMBLING_NEAR = neighbours(TUMBLING_CUBE);

/**
 * Drops two new 2s one after the other. Each lands on its column and merges with an equal tile there.
 * A 2 can only merge with a 2, and no merge makes a 2, so no tile merges twice in a turn.
 * @param {Turn} turn Turn whose tiles have all fallen.
 */
function dropTwos(turn) {
  for (let count = 0; count < 2; count += 1) {
    const [tile] = turn.spawn(1, { value: () => 2 });
    if (!tile) return;
    turn.snap();
    const column = turn.board.lines.down.find((line) => line.includes(tile.cell)) ?? [];
    const resting = column.map((cell) => turn.tileAt(cell)).filter((other) => other && other.key !== tile.key);
    const top = resting[resting.length - 1];
    if (top?.value === tile.value) turn.merge([top, tile], [top.cell], top.value * 2);
    else turn.move(tile, column[resting.length]);
  }
}

/** @type {import('../contract.js').Mode[]} Boards of three to five dimensions. */
export default [
  makeSlideMode({
    id: 'cube-27',
    group: 'space',
    name: 'Khối lập phương 3×3×3',
    tagline: 'Ba lớp chồng lên nhau, đẩy được xuyên lớp.',
    rules: [
      CUBE_3_TEXT,
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, một khối mới hiện ở ô trống ngẫu nhiên, và 40% số lượt có thêm khối thứ hai. Mỗi khối mang số 2 (80%) hoặc 4 (20%).',
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://github.com/joppi/2048-3D'],
    board: CUBE_3,
    table: [
      [2, 80],
      [4, 20],
    ],
    spawn: (turn) => 1 + Number(chance(turn.state, 0.4)),
    target: 2048,
  }),
  makeSlideMode({
    id: 'cube-27-zeros',
    group: 'space',
    name: 'Lập phương có khối 0',
    tagline: 'Khối 0 không cho điểm, chỉ gộp được với khối 0.',
    rules: [
      CUBE_3_TEXT,
      PAIRS_TEXT,
      'Khối 0 cũng trượt như mọi khối nhưng chỉ gộp với khối 0 khác, còn lại một khối 0 và không được điểm.',
      newTilesText(2, 1, [
        [0, 9],
        [2, 41],
        [4, 50],
      ]),
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://cs.brown.edu/people/awstlaur/2048-cubed/hard.html'],
    board: CUBE_3,
    table: [
      [0, 9],
      [2, 41],
      [4, 50],
    ],
    target: 2048,
    isValue: (value) => value === 0 || isPowerOfTwo(value),
    face: ({ value }) => ({ ...numberFace(value), ...(value === 0 && { tone: 'stone' }) }),
  }),
  pairMode({
    id: 'cube-64',
    group: 'space',
    name: 'Khối lập phương 4×4×4',
    tagline: 'Bốn lớp 4×4, mỗi lượt thêm 3 khối.',
    about: [`Bàn là khối lập phương 4×4×4, vẽ thành bốn lớp 4×4 đánh số từ trước ra sau. ${DEPTH_TEXT}`],
    sources: ['https://github.com/Hanazar-Games/3D-2048-webgame', 'https://github.com/FarhadG/2048-cube'],
    board: CUBE_4,
    spawn: 3,
    target: 8192,
  }),
  makeSlideMode({
    id: 'cube-27-sparks',
    group: 'space',
    name: 'Lập phương tia lửa',
    tagline: `Ghi điểm trong ${SPARK_MOVES} lượt, cặp tia lửa nổ mất cả hai.`,
    rules: [
      CUBE_3_TEXT,
      PAIRS_TEXT,
      'Khối tia lửa có dấu ✦ ở góc. Nó không gộp với khối thường. Hai khối tia lửa cùng số chạm nhau thì cả hai biến mất, và bạn được điểm bằng tổng của chúng.',
      `${newTilesText(2, 1, CLASSIC_TABLE)} Mỗi khối mới có 6% khả năng là tia lửa.`,
      SCORE_TEXT,
      `Hết ván sau ${SPARK_MOVES} lượt, hoặc sớm hơn khi không còn hướng nào vuốt được. Không có mục tiêu cố định, điểm cuối ván là kết quả.`,
    ],
    goal: `Điểm cao sau ${SPARK_MOVES} lượt`,
    sources: ['https://github.com/1822774284/homu-2048'],
    board: CUBE_3,
    recipes: [
      equalTiles(2, (value, [near, far]) => {
        if (isSpark(near) !== isSpark(far)) return null;
        return isSpark(near) ? [] : value * 2;
      }),
    ],
    points: ({ parts }) => parts[0].value * 2,
    value({ state }) {
      const value = weighted(state, CLASSIC_TABLE);
      return chance(state, 0.06) ? { value, spark: true } : value;
    },
    tags: { spark: (spark) => spark === undefined || spark === true },
    ends: (state) => state.moves >= SPARK_MOVES,
    face: (tile) => ({
      ...numberFace(tile.value),
      ...(isSpark(tile) && { tone: 'red', note: '✦', label: `${tile.value} tia lửa` }),
    }),
    stats: (state) => [{ label: 'Lượt còn lại', value: String(SPARK_MOVES - state.moves) }],
  }),
  makeSlideMode({
    id: 'cube-27-tumble',
    group: 'space',
    name: 'Lập phương lật',
    tagline: 'Lật cả khối lập phương rồi để mọi khối rơi xuống.',
    rules: [
      'Bàn là khối lập phương 3×3×3 đặt đứng, vẽ thành lớp trước, lớp giữa và lớp sau. Mỗi lượt bạn lật cả khối lập phương một góc vuông: lật trái, lật phải, ngả ra sau hoặc ngả ra trước.',
      'Lật xong, mọi khối rơi xuống đáy. Hai khối cùng số chạm nhau trong một cột gộp thành một khối gấp đôi, cặp ở gần đáy gộp trước. Khối vừa gộp không gộp thêm trong lượt đó.',
      'Ván mới thả lần lượt hai khối 2 vào ô trống ngẫu nhiên. Sau mỗi lượt có khối rơi hoặc gộp lại thả thêm hai khối 2 như vậy. Khối thả vào rơi ngay, nằm trên khối bên dưới hoặc gộp với nó nếu cùng số. Khi bàn đầy, khối còn thiếu được bỏ qua.',
      'Lượt lật không làm khối nào rơi vẫn xoay khối lập phương nhưng không thả thêm khối.',
      SCORE_TEXT,
      'Gộp được khối 2048 là thắng, sau đó bạn vẫn có thể chơi tiếp. Hết ván khi cả 27 ô đều có khối và không còn hai khối cùng số nào kề nhau, kể cả giữa hai lớp.',
    ],
    goal: '2048',
    sources: ['https://github.com/Kshitij-Banerjee/Cubiks-2048'],
    board: TUMBLING_CUBE,
    directions: [
      { id: 'left', label: 'Lật trái', angle: 180, keys: ['ArrowLeft', 'a'] },
      { id: 'right', label: 'Lật phải', angle: 0, keys: ['ArrowRight', 'd'] },
      { id: 'back', label: 'Ngả ra sau', angle: 270, keys: ['ArrowUp', 'w'] },
      { id: 'front', label: 'Ngả ra trước', angle: 90, keys: ['ArrowDown', 's'] },
    ],
    target: 2048,
    slide(turn) {
      const rotate = QUARTER_TURNS[turn.dir ?? ''];
      turn.state.tiles = turn.state.tiles.map((tile) => {
        const [x, y, z] = tile.cell.split(',').map(Number);
        return { ...tile, cell: String(rotate(x, y, z)) };
      });
      turn.snap();
      turn.slide(turn.board.lines.down);
      return true;
    },
    start: dropTwos,
    spawn(turn) {
      if (turn.changed) dropTwos(turn);
    },
    ends: (state) => isJammed(TUMBLING_NEAR, state.tiles),
  }),
  pairMode({
    id: 'four-d-16',
    group: 'space',
    name: 'Bốn chiều 2×2×2×2',
    tagline: '16 ô bốn chiều, 8 hướng đẩy.',
    about: [
      'Bàn có bốn chiều, vẽ thành bốn khung 2×2. Trái, phải, lên, xuống đẩy khối trong từng khung. Bốn nút Khung trái, Khung phải, Khung trên và Khung dưới đẩy khối sang ô cùng vị trí ở khung bên cạnh.',
      'Hàng nào cũng chỉ dài 2 ô, nên mỗi lượt một khối đi nhiều nhất một ô.',
    ],
    sources: ['https://github.com/huonw/2048-4D'],
    board: FOUR_D,
    target: 2048,
  }),
  makeSlideMode({
    id: 'five-d-32',
    group: 'space',
    name: 'Năm chiều 2×2×2×2×2',
    tagline: '32 ô năm chiều, 10 hướng đẩy.',
    rules: [
      'Bàn có năm chiều, vẽ thành hai nhóm, mỗi nhóm bốn khung 2×2. Trái, phải, lên, xuống đẩy khối trong từng khung. Các nút Khung đẩy khối sang ô cùng vị trí ở khung bên cạnh trong nhóm, các nút Nhóm đẩy sang khung cùng số ở nhóm kia, ví dụ từ khung Trái 3 sang khung Phải 3.',
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, một khối mới hiện ở ô trống ngẫu nhiên, và 70% số lượt có thêm khối thứ hai. Mỗi khối mang số 2 (90%) hoặc 4 (10%).',
      SCORE_TEXT,
      goalText(2048),
    ],
    goal: '2048',
    sources: ['https://github.com/cesarkawakami/2048-5D'],
    board: FIVE_D,
    spawn: (turn) => 1 + Number(chance(turn.state, 0.7)),
    target: 2048,
  }),
];
