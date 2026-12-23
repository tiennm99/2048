import { isJammed, neighbours } from '../core/boards.js';
import { pick } from '../core/rng.js';
import { LOSS_TEXT, PAIRS_TEXT, SCORE_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { Turn } from '../core/turn.js';
import { isWay, SQUARE, VARIANTS, wayText } from './common.js';

/** @typedef {import('../contract.js').CellId} CellId */

const NEAR = neighbours(SQUARE);
/** @type {[CellId, CellId][]} Every pair of cells that touch, once. */
const PAIRS = [...NEAR].flatMap(([cell, others]) =>
  others.filter((other) => cell < other).map((other) => /** @type {[CellId, CellId]} */ ([cell, other])),
);

/**
 * Rates a board for the one who swipes: room is good, steps between neighbours are bad.
 * @param {Turn} turn Turn whose tiles are rated.
 * @returns {number} Higher is better.
 */
function rate(turn) {
  const steps = new Map(turn.state.tiles.map(({ cell, value }) => [cell, Math.log2(value)]));
  const roughness = PAIRS.reduce((sum, [a, b]) => {
    const [from, to] = [steps.get(a), steps.get(b)];
    return from === undefined || to === undefined ? sum : sum + Math.abs(from - to);
  }, 0);
  return 12 * (SQUARE.open.length - steps.size) - roughness;
}

/**
 * Finds the entries with the highest number.
 * @template {{ rank: number }} Entry
 * @param {Entry[]} entries Entries.
 * @returns {Entry[]} All that share the highest rank, in their order.
 */
function highest(entries) {
  const top = Math.max(...entries.map(({ rank }) => rank));
  return entries.filter(({ rank }) => rank === top);
}

/** Corners, and the swipe that counts as the last one when the game starts there. */
const CORNERS = Object.freeze([
  { cell: '0,0', dir: 'up' },
  { cell: '3,0', dir: 'right' },
  { cell: '3,3', dir: 'down' },
  { cell: '0,3', dir: 'left' },
]);

/**
 * Adds the tile that is most in the way: on every line of the last swipe the first empty cell is looked
 * at, and the one beside the largest tile is taken.
 * @param {Turn} turn Turn.
 * @param {string} dir Last swipe.
 */
function addSpiteful(turn, dir) {
  const spots = SQUARE.lines[dir].flatMap((line) => {
    const cell = line.find((one) => !turn.tileAt(one));
    if (!cell) return [];
    const around = (NEAR.get(cell) ?? []).flatMap((other) => turn.tileAt(other)?.value ?? []);
    const usable = !(around.includes(2) && around.includes(4));
    return [{ cell, rank: Math.max(0, ...around), usable, value: usable && around.includes(2) ? 4 : 2 }];
  });
  const usable = spots.filter((spot) => spot.usable);
  const best = highest(usable.length > 0 ? usable : spots);
  const { cell, value } = usable.length > 0 ? pick(turn.state, best) : best[best.length - 1];
  turn.add(cell, value);
}

/**
 * Finds the new tile that leaves the player the worst best reply.
 * @param {Turn} turn Turn after the slide.
 * @returns {{ cell: CellId, value: number }} Tile; ties are drawn.
 */
function worstTile(turn) {
  const options = turn.emptyCells().flatMap((cell) =>
    [2, 4].map((value) => {
      const probe = new Turn(turn.rules, turn.state);
      probe.add(cell, value);
      const replies = SQUARE.directions.flatMap(({ id }) => probe.trial(id) ?? []);
      return { cell, value, rank: -Math.max(-Infinity, ...replies.map(rate)) };
    }),
  );
  return pick(turn.state, highest(options));
}

/** Tile that ends the game in favour of the computer. */
const BOT_GOAL = 128;
/** Order in which the computer looks at its swipes; the first of equal ones is taken. */
const BOT_WAYS = ['left', 'down', 'right', 'up'];

/**
 * Lets the computer swipe once, if it can.
 * @param {Turn} turn Turn.
 */
function swipeByBot(turn) {
  const options = BOT_WAYS.flatMap((dir) => {
    const reply = turn.trial(dir);
    if (!reply) return [];
    const gained = reply.made.flatMap(({ tiles }) => tiles).reduce((sum, { value }) => sum + value, 0);
    return [{ dir, rank: rate(reply) + gained / 100 }];
  });
  if (options.length === 0) return;
  const [{ dir }] = highest(options);
  turn.slide(SQUARE.lines[dir]);
  turn.state.swiped = dir;
}

/** @type {(state: import('../core/turn.js').SlideState) => boolean} */
const botHasWon = ({ tiles }) => tiles.some(({ value }) => value >= BOT_GOAL);

/** @type {import('../contract.js').Mode[]} Modes in which the computer thinks, against the player or as one. */
export default [
  makeSlideMode({
    id: 'spiteful-spawn',
    group: 'spawn',
    name: 'Khối mới chơi xấu',
    tagline: 'Khối mới luôn chen vào cạnh khối lớn nhất có thể.',
    rules: [
      PAIRS_TEXT,
      'Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới cố tình chen vào chỗ khó chịu. Trên mỗi hàng (khi vuốt ngang) hoặc mỗi cột (khi vuốt dọc), chỉ ô trống gần mép đích nhất được xét, rồi khối mới vào ô kề với khối có số lớn nhất. Nhiều ô ngang nhau thì chọn ngẫu nhiên.',
      'Khối mới mang số 2, hoặc 4 nếu ô đó kề một khối 2, để không gộp được ngay. Ô kề cả khối 2 lẫn khối 4 thì bị bỏ qua; nếu ô nào cũng vậy, một khối 2 hiện ở ô kề khối lớn nhất.',
      'Ván mới có khối đầu tiên ở một góc ngẫu nhiên, mang số 2 hoặc 4 với khả năng như nhau. Khối thứ hai được đặt theo cách trên, như thể bạn vừa vuốt lên (góc trên bên trái), phải (góc trên bên phải), xuống (góc dưới bên phải) hoặc trái (góc dưới bên trái).',
      `${SCORE_TEXT} Gộp được khối 512 là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: '512',
    sources: ['https://github.com/aj-r/Evil-2048/blob/gh-pages/js/game_manager.js'],
    board: SQUARE,
    target: 512,
    start(turn) {
      const { cell, dir } = pick(turn.state, CORNERS);
      turn.add(cell, pick(turn.state, [2, 4]));
      addSpiteful(turn, dir);
    },
    spawn: (turn) => addSpiteful(turn, turn.dir ?? ''),
  }),
  makeSlideMode({
    id: 'hostile-spawn',
    group: 'spawn',
    name: 'Máy luôn phá đám',
    tagline: 'Máy tính trước nước đi của bạn để đặt khối mới tệ nhất.',
    rules: [
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối ở ô ngẫu nhiên, mang số 2 (90%) hoặc 4 (10%). Sau mỗi lượt có khối di chuyển hoặc gộp, máy đặt 1 khối mới.',
      'Máy thử số 2 và số 4 ở mọi ô trống, xem nước đáp lại tốt nhất của bạn để lại bàn thế nào, rồi chọn cách khiến nước tốt nhất ấy tệ nhất. Với máy, bàn tốt cho bạn là bàn còn nhiều ô trống và các khối kề nhau có số gần nhau. Nhiều cách tệ như nhau thì máy chọn ngẫu nhiên.',
      `${SCORE_TEXT} Gộp được khối 256 là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`,
    ],
    goal: '256',
    sources: ['https://github.com/sztupy/2048-Hard', 'https://ar5iv.labs.arxiv.org/html/2303.07266'],
    board: SQUARE,
    target: 256,
    spawn(turn) {
      const { cell, value } = worstTile(turn);
      turn.add(cell, value);
    },
  }),
  makeSlideMode({
    id: 'you-place-tiles',
    group: 'other',
    input: 'place',
    name: 'Đổi vai với máy',
    tagline: 'Máy vuốt, còn bạn đặt khối mới để chặn máy.',
    rules: [
      'Bạn và máy đổi vai trên bàn 4×4: bạn đặt khối mới, máy vuốt. Mỗi lượt bạn đặt một khối 2 hoặc 4 vào ô trống bất kỳ, rồi máy vuốt ngay. Bấm Đổi số để chuyển giữa 2 và 4. Ván mới có sẵn 2 khối số 2 và máy đi trước.',
      'Khi máy vuốt, mọi khối dồn về một phía và mỗi cặp cùng số chạm nhau gộp thành khối gấp đôi, khối vừa gộp không gộp thêm trong lượt đó.',
      'Máy chọn hướng để lại nhiều ô trống nhất, giữ khối kề nhau có số gần nhau, và thích gộp khối lớn. Máy không nhìn trước xa hơn một nước.',
      'Bạn thắng khi máy không còn hướng nào để vuốt mà chưa gộp được khối 128. Máy gộp được khối 128 là bạn thua.',
      'Kết quả là số khối bạn đã đặt, càng ít càng tốt. Chỉ ván thắng mới được tính kỷ lục.',
    ],
    goal: 'Chặn máy trước khối 128',
    sources: ['https://phenomist.wordpress.com/2048-variants/', VARIANTS],
    lowIsBest: true,
    scoreName: 'Khối đã đặt',
    board: SQUARE,
    points: () => 0,
    fields: {
      piece: { start: () => 2, check: (value) => value === 2 || value === 4 },
      swiped: { start: () => null, check: isWay },
    },
    start(turn) {
      turn.spawn(2, { value: () => 2 });
      swipeByBot(turn);
    },
    cells: {
      targets: ({ tiles }) => {
        const taken = new Set(tiles.map(({ cell }) => cell));
        return SQUARE.open.filter((cell) => !taken.has(cell)).map((cell) => [cell]);
      },
      use(turn, [cell]) {
        turn.add(cell, turn.state.piece);
        turn.state.score += 1;
        turn.snap();
        swipeByBot(turn);
      },
    },
    tools: [
      {
        id: 'switch',
        label: 'Đổi số',
        key: 'x',
        targets: () => [[]],
        use(turn) {
          turn.state.piece = turn.state.piece === 2 ? 4 : 2;
        },
      },
    ],
    ends: (state) => botHasWon(state) || isJammed(NEAR, state.tiles),
    wins: (state) => state.over && !botHasWon(state),
    pieces: ({ piece }) => [{ label: 'Bạn đặt', tiles: [{ text: String(piece), look: Math.log2(piece) - 1 }] }],
    note(state) {
      if (!state.over) return `Máy vừa vuốt ${wayText(state.swiped)}.`;
      return botHasWon(state) ? `Máy đã gộp được khối ${BOT_GOAL}.` : 'Máy hết nước đi.';
    },
  }),
];
