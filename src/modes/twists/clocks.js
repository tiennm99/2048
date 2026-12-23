import { isCount, isFlag } from '../core/checks.js';
import { goalText, PAIRS_TEXT } from '../core/rules-text.js';
import { makeSlideMode } from '../core/slide.js';
import { CLASSIC_TEXT, CYBERZHG, SQUARE } from './common.js';

/** Milliseconds between ticks. Clocks count whole ticks, ten to the second. */
const TICK = 100;
const PER_SECOND = 1000 / TICK;

const RUSH_SECONDS = 60;
const SPRINT_GOAL = 512;
const MERGE_SECONDS = 15;
const BONUS_SECONDS = 2;
/** Smallest tile whose merge wins time. */
const BONUS_FROM = 16;

/** First wait for a tile that comes by itself, in milliseconds, and what each such tile leaves of it. */
const FIRST_WAIT = 1000;
const WAIT_FACTOR = 0.998;

/** @type {(drops: number) => number} Wait for the next tile after some have come by themselves. */
const waitAfter = (drops) => FIRST_WAIT * WAIT_FACTOR ** drops;

/** @type {(ticks: number) => string} Such as '12,3 giây'. */
const secondsText = (ticks) => `${(ticks / PER_SECOND).toFixed(1).replace('.', ',')} giây`;

/** @type {(ticks: number) => string} Such as '3:12,4'. */
function clockText(ticks) {
  const seconds = Math.floor(ticks / PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')},${ticks % PER_SECOND}`;
}

/**
 * Makes a mode whose clock runs down to the end of the game.
 * @param {Omit<import('../core/slide.js').SlideDefinition, 'group' | 'goal' | 'board'> & { seconds: number }} definition
 * Definition and the seconds on the clock at the start.
 * @returns {import('../contract.js').Mode} The mode.
 */
function countdownMode({ seconds, ...definition }) {
  return makeSlideMode({
    ...definition,
    group: 'time',
    goal: 'Càng nhiều điểm càng tốt',
    board: SQUARE,
    clock: TICK,
    fields: { left: { start: () => seconds * PER_SECOND, check: isCount } },
    tick(turn) {
      turn.state.left -= 1;
    },
    ends: ({ left }) => left === 0,
    stats: ({ left }) => [{ label: 'Còn lại', value: secondsText(left) }],
  });
}

const START_TEXT = 'Đồng hồ bắt đầu chạy từ lượt đầu tiên, nên bạn có thể xem bàn trước khi chơi.';

/** @type {import('../contract.js').Mode[]} Modes against the clock. */
export default [
  countdownMode({
    id: 'time-rush',
    name: 'Một phút',
    tagline: 'Ghi thật nhiều điểm trước khi hết 60 giây.',
    rules: [
      PAIRS_TEXT,
      CLASSIC_TEXT,
      `Bạn có 60 giây. ${START_TEXT}`,
      'Hết ván khi hết giờ hoặc khi không còn hướng nào vuốt được. Kết quả là số điểm lúc đó; gộp được khối 2048 cũng không dừng đồng hồ.',
    ],
    sources: [CYBERZHG, 'https://rawg.io/games/2048-bombs'],
    seconds: RUSH_SECONDS,
  }),
  makeSlideMode({
    id: 'speedrun',
    group: 'time',
    name: 'Chạy đua tới 512',
    tagline: 'Gộp ra khối 512 nhanh nhất có thể.',
    rules: [
      PAIRS_TEXT,
      'Ván mới có sẵn 2 khối. Sau mỗi lượt có khối di chuyển hoặc gộp, 1 khối mới hiện ở ô trống ngẫu nhiên, mang số 2 (90%) hoặc 4 (10%).',
      `${START_TEXT} Đồng hồ dừng ngay khi bạn gộp được khối 512, và ván kết thúc với chiến thắng.`,
      'Kết quả là thời gian, tính tới phần mười giây, càng ngắn càng tốt. Gộp khối không được điểm.',
      'Không còn hướng nào vuốt được trước khi có khối 512 là thua, và ván đó không tính kỷ lục.',
    ],
    goal: '512',
    sources: ['https://store.steampowered.com/app/942050', 'https://github.com/ryo24/2048-TimeAttack/blob/HEAD/js/game_manager.js'],
    lowIsBest: true,
    scoreName: 'Thời gian',
    scoreText: clockText,
    clock: TICK,
    board: SQUARE,
    target: SPRINT_GOAL,
    points: () => 0,
    tick(turn) {
      turn.state.score += 1;
    },
    ends: ({ tiles }) => tiles.some(({ value }) => value >= SPRINT_GOAL),
  }),
  countdownMode({
    id: 'merge-for-time',
    name: 'Gộp để thêm giờ',
    tagline: 'Chỉ có 15 giây, gộp khối từ 8 trở lên để thêm giờ.',
    rules: [
      PAIRS_TEXT,
      CLASSIC_TEXT,
      `Đồng hồ có 15 giây. ${START_TEXT}`,
      'Mỗi lần gộp hai khối từ 8 trở lên, tức là tạo ra khối từ 16 trở lên, bạn được thêm 2 giây. Một lượt có nhiều lần gộp như vậy thì được cộng cho từng lần. Đồng hồ không có mức tối đa.',
      'Hết ván khi hết giờ hoặc khi không còn hướng nào vuốt được. Kết quả là số điểm lúc đó; gộp được khối 2048 cũng không dừng đồng hồ.',
    ],
    sources: ['https://desktopmode.pages.dev/post/2048-for-ios-and-android-review-ru5cx'],
    seconds: MERGE_SECONDS,
    beforeSpawn(turn) {
      const count = turn.made.filter(({ tiles }) => tiles[0].value >= BONUS_FROM).length;
      turn.state.left += count * BONUS_SECONDS * PER_SECOND;
    },
  }),
  makeSlideMode({
    id: 'ticking-spawns',
    group: 'time',
    name: 'Khối đến không ngừng',
    tagline: 'Cứ khoảng một giây lại có thêm khối, dù bạn chưa vuốt.',
    rules: [
      PAIRS_TEXT,
      CLASSIC_TEXT,
      'Ngoài ra, khối mới còn tự hiện theo đồng hồ ở ô trống ngẫu nhiên, cũng mang số 2 (90%) hoặc 4 (10%). Lần đầu phải chờ 1 giây, và mỗi khối tự hiện làm lần chờ sau ngắn đi 0,2%.',
      'Mỗi lượt vuốt được làm đồng hồ chờ đếm lại từ đầu; vuốt mà không khối nào nhúc nhích thì không. Đồng hồ bắt đầu chạy từ lượt đầu tiên.',
      `${goalText(2048)} Ván cũng kết thúc khi tới giờ mà bàn không còn ô trống cho khối mới, dù vẫn còn cặp gộp được.`,
    ],
    goal: '2048',
    sources: ['https://github.com/balderdash/2048/blob/gh-pages/js/game_manager.js'],
    clock: TICK,
    board: SQUARE,
    target: 2048,
    fields: {
      drops: { start: () => 0, check: isCount },
      waited: { start: () => 0, check: (value) => Number.isFinite(value) && value >= 0 },
      buried: { start: () => false, check: isFlag },
    },
    beforeSpawn(turn) {
      turn.state.waited = 0;
    },
    tick(turn) {
      const { state } = turn;
      const wait = waitAfter(state.drops);
      state.waited += TICK;
      if (state.waited < wait) return;
      // What is left over counts for the next wait, so that ticks do not stretch the waits.
      state.waited -= wait;
      state.drops += 1;
      state.buried = turn.spawn().length === 0;
    },
    ends: ({ buried }) => buried,
    stats: ({ drops, waited }) => [
      { label: 'Khối tới sau', value: secondsText(Math.max(0, Math.ceil((waitAfter(drops) - waited) / TICK))) },
      { label: 'Nhịp', value: `${(waitAfter(drops) / 1000).toFixed(2).replace('.', ',')} giây` },
    ],
  }),
];
