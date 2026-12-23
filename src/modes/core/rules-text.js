/** Vietnamese paragraphs shared by the rules of sliding modes. */

/** How tiles slide and pairs merge. */
export const PAIRS_TEXT =
  'Vuốt để đẩy mọi khối về một phía cho tới khi chạm mép hoặc chạm khối khác. Hai khối cùng số chạm nhau theo hướng vuốt sẽ gộp thành một khối gấp đôi, cặp ở gần mép đích gộp trước. Khối vừa gộp không gộp thêm trong lượt đó.';

/** What a merge scores. */
export const SCORE_TEXT = 'Mỗi lần gộp được cộng điểm bằng số trên khối mới.';

/** What happens when several new tiles do not all fit. */
export const FULL_TEXT = 'Khi không đủ ô trống thì chỉ thêm đủ số ô còn lại.';

/** When the game is over. */
export const LOSS_TEXT = 'Hết ván khi không còn hướng nào vuốt được.';

/**
 * Tells the odds of new tiles.
 * @param {readonly (readonly [number, number])[]} table Values and weights.
 * @returns {string} Such as 'mang số 2 (90%) hoặc 4 (10%)', or 'luôn mang số 2'.
 */
export function oddsText(table) {
  if (table.length === 1) return `luôn mang số ${table[0][0]}`;
  const total = table.reduce((sum, [, weight]) => sum + weight, 0);
  const odds = table.map(([value, weight]) => {
    const percent = Math.round((weight / total) * 10000) / 100;
    return `${value} (${String(percent).replace('.', ',')}%)`;
  });
  return `mang số ${odds.slice(0, -1).join(', ')} hoặc ${odds[odds.length - 1]}`;
}

/**
 * Tells how the board starts and what each move adds.
 * @param {number} start Tiles at the start.
 * @param {number} count New tiles after each move.
 * @param {readonly (readonly [number, number])[]} table Values and weights.
 * @returns {string} Paragraph.
 */
export function newTilesText(start, count, table) {
  const each = count > 1 ? 'mỗi khối ' : '';
  const full = count > 1 ? ` ${FULL_TEXT}` : '';
  return `Ván mới có sẵn ${start} khối. Sau mỗi lượt có khối di chuyển hoặc gộp, ${count} khối mới hiện ở ô trống ngẫu nhiên, ${each}${oddsText(table)}.${full}`;
}

/**
 * Tells the goal and the end.
 * @param {number | string} goal Tile that wins.
 * @returns {string} Paragraph.
 */
export function goalText(goal) {
  return `Gộp được khối ${goal} là thắng, sau đó bạn vẫn có thể chơi tiếp. ${LOSS_TEXT}`;
}
