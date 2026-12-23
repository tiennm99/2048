import { describe, expect, it } from 'vitest';
import { modeById } from '../modes/index.js';
import { stepLook, tileLook, tileText } from './tile-colors.js';

const VALUES = Array.from({ length: 16 }, (_, index) => 2 ** (index + 1));

/**
 * @param {string} hex Colour as #rrggbb.
 * @returns {number} WCAG relative luminance.
 */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * @param {string} a First colour.
 * @param {string} b Second colour.
 * @returns {number} WCAG contrast ratio.
 */
function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe('tile looks', () => {
  it.each(VALUES)('keeps the number readable on %i, motif included', (value) => {
    const { tile, motif, ink } = tileLook(value);
    expect(contrast(ink, tile)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, motif)).toBeGreaterThanOrEqual(4.5);
  });

  it('gives every value up to 65536 its own colour', () => {
    expect(new Set(VALUES.map((value) => tileLook(value).tile)).size).toBe(VALUES.length);
  });
});

describe('colour steps', () => {
  it('keeps the text readable in every tone', () => {
    for (const tone of /** @type {const} */ (['red', 'blue', 'stone', 'tool'])) {
      const { tile, motif, ink } = stepLook(3, tone);
      expect(contrast(ink, tile)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(ink, motif)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('does not give a sign the colours of a number', () => {
    const rgb = (/** @type {string} */ colour) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
    const apart = (/** @type {string} */ a, /** @type {string} */ b) => Math.hypot(...rgb(a).map((part, at) => part - rgb(b)[at]));
    const sign = stepLook(0, 'tool');
    for (let step = 0; step < 16; step += 1) {
      const { tile, motif } = stepLook(step);
      expect(Math.max(apart(tile, sign.tile), apart(motif, sign.motif)), `step ${step}`).toBeGreaterThan(80);
    }
  });

  it('shows two number chains on one board in different colours', () => {
    const mode = /** @type {any} */ (modeById('two-chains-7x7'));
    const colour = (/** @type {number} */ value) => {
      const game = { ...mode.newGame(1), tiles: [{ key: 1, cell: '0,0', value }] };
      const [{ look, tone }] = mode.view(game).tiles;
      return stepLook(look, tone).tile;
    };
    const twos = Array.from({ length: 11 }, (_, power) => colour(2 ** (power + 1)));
    for (let value = 3; value <= 3072; value *= 2) expect(twos, String(value)).not.toContain(colour(value));
  });

  it('gives 64 steps in a row looks of their own', () => {
    const looks = Array.from({ length: 64 }, (_, step) => JSON.stringify(stepLook(step)));
    expect(new Set(looks).size).toBe(looks.length);
  });
});

describe('tile text', () => {
  it('shortens only from 16384 up and never exceeds four characters', () => {
    expect([2048, 8192, 16384, 524288, 2 ** 20, 2 ** 30].map(tileText)).toEqual(['2048', '8192', '16K', '512K', '1M', '1G']);
    for (let power = 1; power <= 52; power += 1) expect(tileText(2 ** power).length).toBeLessThanOrEqual(4);
  });
});
