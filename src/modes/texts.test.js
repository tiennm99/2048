import { describe, expect, it } from 'vitest';
import { MODES } from './index.js';

/** @typedef {import('./contract.js').Mode} Mode */

/**
 * Collects what a player reads about a mode, in the picker, in the help and beside a new board.
 * @param {Mode} mode Mode.
 * @returns {string[]} Texts.
 */
function textsOf(mode) {
  const { note, stats = [], tools = [], pieces = [] } = mode.view(mode.newGame(1));
  return [
    mode.name,
    mode.tagline,
    mode.goal,
    ...mode.rules,
    ...(note ? [note] : []),
    ...[...stats, ...tools, ...pieces].map(({ label }) => label),
    ...stats.map(({ value }) => value),
  ];
}

/** Wordings that would give a second name to something, with the one in use. */
const OTHER_WORDS = [
  { wrong: /cơ hội/i, right: 'khả năng' },
  { wrong: /không có (khối )?đích|đích này|đích đến/i, right: 'mục tiêu' },
  { wrong: /kế tiếp$/i, right: 'Tiếp theo' },
  { wrong: /\bgame\b/i, right: 'a sentence without it' },
  { wrong: /(^|[ (])x\d/, right: '×2' },
  { wrong: /…/, right: '...' },
];

describe('the Vietnamese texts of the modes', () => {
  it.each(OTHER_WORDS)('say $right, not $wrong', ({ wrong }) => {
    const found = MODES.flatMap((mode) => textsOf(mode).filter((text) => wrong.test(text)).map((text) => `${mode.id}: ${text}`));
    expect(found).toEqual([]);
  });

  it('have no doubled spaces or marks', () => {
    const slips = / {2}| [,.;:!?](?!\.)|[,;:]{2}|(?<!\.)\.\.(?!\.)|\.{4}/;
    const found = MODES.flatMap((mode) => textsOf(mode).filter((text) => slips.test(text)).map((text) => `${mode.id}: ${text}`));
    expect(found).toEqual([]);
  });

  it('close every sentence of the rules', () => {
    const found = MODES.flatMap((mode) => mode.rules.filter((text) => !text.endsWith('.')).map((text) => `${mode.id}: ${text}`));
    expect(found).toEqual([]);
  });
});
