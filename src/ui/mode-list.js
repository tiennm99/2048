/** The modes as the mode picker lists them. */
import { GROUPS, MODES, modeById } from '../modes/index.js';
import { formatNumber, plainText, scoreFormat } from './board-text.js';
import { loadModeBest, loadModeGame, recentModes } from './mode-storage.js';
import { loadBest, loadGame } from './storage.js';

/** @typedef {import('../modes/contract.js').Mode} Mode */
/** @typedef {{ id: string, name: string, tagline: string, goal: string }} Entry */
/** @typedef {{ id: string, name: string, entries: Entry[] }} Section */

/** The mode with a screen of its own, listed first. */
export const SHOOTER = Object.freeze({
  id: 'shooter',
  name: 'Bắn 2048',
  tagline: 'Bắn khối lên 5 làn, các khối bằng nhau nằm cạnh nhau sẽ gộp lại.',
  goal: 'Không giới hạn',
});

/** @type {(id: string) => Entry | undefined} */
const entryById = (id) => (id === SHOOTER.id ? SHOOTER : modeById(id));

/**
 * Tells whether an id in the address is a mode.
 * @param {string} id Any text.
 * @returns {boolean} Whether it can be opened.
 */
export function isModeId(id) {
  return entryById(id) !== undefined;
}

/**
 * Lists the modes by section. A search keeps the modes with a word that starts like each of its words,
 * whatever the marks and case, and does not repeat those played recently.
 * @param {string} search Words, empty for all modes.
 * @returns {Section[]} Sections that are not empty.
 */
export function listModes(search) {
  const words = plainText(search).split(' ').filter(Boolean);
  const recent = recentModes().flatMap((id) => (id === SHOOTER.id ? [] : (modeById(id) ?? [])));
  /** @type {Section[]} */
  const sections = [
    { id: 'shooter', name: 'Bắn khối', entries: [SHOOTER] },
    { id: 'recent', name: 'Chơi gần đây', entries: words.length > 0 ? [] : recent },
    ...GROUPS.map(({ id, name }) => ({ id, name, entries: MODES.filter(({ group }) => group === id) })),
  ];
  return sections
    .map((section) => ({
      ...section,
      entries: section.entries.filter(({ id, name, tagline, goal }) => {
        const text = ` ${plainText(`${name} ${tagline} ${goal} ${section.name} ${id}`)}`;
        return words.every((word) => text.includes(` ${word}`));
      }),
    }))
    .filter(({ entries }) => entries.length > 0);
}

/**
 * Reads how far the player got in a mode.
 * @param {string} id Mode id.
 * @returns {{ best: string | null, playing: boolean }} Record, and whether a game waits to be continued.
 */
export function progressOf(id) {
  const mode = modeById(id);
  if (mode) {
    const best = loadModeBest(mode);
    return { best: best === null ? null : scoreFormat(mode)(best), playing: loadModeGame(mode)?.over === false };
  }
  const game = loadGame();
  return { best: loadBest() > 0 ? formatNumber(loadBest()) : null, playing: !!game && !game.over && game.lanes.some((lane) => lane.length > 0) };
}
