import { describe, expect, it } from 'vitest';
import { MODES } from '../modes/index.js';
import { isModeId, listModes, SHOOTER } from './mode-list.js';

/** @type {(search: string) => string[]} */
const find = (search) => listModes(search).flatMap(({ entries }) => entries.map(({ id }) => id));

describe('mode picker', () => {
  it('lists the shooter first and every other mode once', () => {
    expect(find('')).toHaveLength(MODES.length + 1);
    expect(find('')[0]).toBe(SHOOTER.id);
    expect(new Set(find(''))).toEqual(new Set([SHOOTER.id, ...MODES.map(({ id }) => id)]));
  });

  it('finds modes by any of their words, without marks', () => {
    expect(find('BAN khoi')).toContain('shooter');
    expect(find('co dien 4x4')).toContain('classic-4x4');
    expect(find('lục 19')).toContain('hex-19');
    expect(find('luc giac')).not.toContain('classic-4x4');
    expect(find('xyz')).toEqual([]);
  });

  it('knows which ids can be opened', () => {
    expect(isModeId('shooter')).toBe(true);
    expect(isModeId('classic-4x4')).toBe(true);
    expect(isModeId('')).toBe(false);
  });
});
