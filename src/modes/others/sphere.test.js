import { describe, expect, it } from 'vitest';
import { BALL, FACES, faceAt, NEAR, squaredDistance, straightOn } from './ball.js';
import { sphereFusion, sphereIsotopes } from './sphere.js';

/** @typedef {import('../contract.js').Mode} Mode */

const FUSION = ['H', 'He', 'C', 'O', 'Ne', 'Mg', 'Si', 'Fe'];
const ISOTOPES = 'H D He3 He4 Be7 Be8 C12 O16 Ne20 Mg24 Si28 S32 Ar36 Ca40 Ti44 Cr48 Fe52 Fe56 Ni56'.split(' ');

/**
 * Makes a game.
 * @param {Mode} mode Mode.
 * @param {Record<string, string | [string, number]>} nuclei Names by face, with the moves left for those that decay.
 * @param {Record<string, any>} [fields] Other fields.
 * @returns {any} The state.
 */
function game(mode, nuclei, fields = {}) {
  const names = mode === sphereFusion ? FUSION : ISOTOPES;
  const tiles = Object.entries(nuclei).map(([cell, content], index) => {
    const [name, left] = [content].flat();
    return { key: index + 1, cell, value: names.indexOf(String(name)) + 1, ...(left !== undefined && { left }) };
  });
  return { ...mode.newGame(1), tiles, nextId: tiles.length + 1, ...fields };
}

/**
 * Makes a move and looks at the ball just before new tiles fall.
 * @param {Mode} mode Mode.
 * @param {any} state State.
 * @param {string} from Face of the tile.
 * @param {string} to Neighbour it goes towards.
 * @returns {{ nuclei: Record<string, string>, state: any } | null} Names by face, and the finished state.
 */
function move(mode, state, from, to) {
  const result = mode.play(state, { type: 'cells', cells: [from, to] });
  if (!result) return null;
  const next = /** @type {any} */ (result.state);
  const old = mode.view(next).tiles.filter(({ key }) => key < state.nextId);
  return { nuclei: Object.fromEntries(old.map(({ cell, text }) => [cell, text])), state: next };
}

/** @type {(state: any, from: number) => any[]} Tiles that were added by a move. */
const added = (state, from) => state.tiles.filter((/** @type {any} */ { key }) => key >= from);

describe('the ball', () => {
  it('has 12 pentagons and 20 hexagons with mutual neighbours', () => {
    const faces = [...FACES.values()];
    expect(faces.filter(({ isPentagon }) => isPentagon)).toHaveLength(12);
    expect(faces).toHaveLength(32);
    for (const { id, ring, isPentagon } of faces) {
      expect(new Set(ring).size).toBe(isPentagon ? 5 : 6);
      for (const other of ring) expect(NEAR.get(other)).toContain(id);
      expect(ring.filter((other) => faceAt(other).isPentagon)).toHaveLength(isPentagon ? 0 : 3);
    }
  });

  it('has its neighbours where they lie on a real ball', () => {
    for (const { id, ring, centre } of FACES.values()) {
      expect(Math.hypot(...centre)).toBeCloseTo(1);
      const others = [...FACES.keys()].filter((other) => other !== id);
      others.sort((a, b) => squaredDistance(id, a) - squaredDistance(id, b));
      expect(new Set(others.slice(0, ring.length))).toEqual(new Set(ring));
    }
  });

  it('goes on as straight as a real ball allows, to the right behind a pentagon', () => {
    const minus = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.map((value, axis) => value - b[axis]);
    const dot = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.reduce((sum, value, axis) => sum + value * b[axis], 0);
    const cross = (/** @type {number[]} */ [a, b, c], /** @type {number[]} */ [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
    const along = (/** @type {number[]} */ step, /** @type {number[]} */ normal) => {
      const flat = step.map((value, axis) => value - dot(step, normal) * normal[axis]);
      return flat.map((value) => value / Math.hypot(...flat));
    };
    for (const { id, ring, centre } of FACES.values()) {
      for (const to of ring) {
        const middle = faceAt(to);
        const way = along(minus(middle.centre, centre), middle.centre);
        const ahead = middle.ring.map((next) => {
          const turn = along(minus(faceAt(next).centre, middle.centre), middle.centre);
          return { next, straight: dot(way, turn), left: dot(cross(way, turn), middle.centre) };
        });
        const most = Math.max(...ahead.map(({ straight }) => straight));
        const best = ahead.filter(({ straight }) => straight > most - 1e-6).sort((a, b) => a.left - b.left);
        expect(best).toHaveLength(middle.isPentagon ? 2 : 1);
        expect(straightOn(id, to)).toBe(best[0].next);
      }
    }
  });

  it('is drawn with every neighbour close by, but for the edges of the map', () => {
    const cells = new Map(BALL.cells.map((cell) => [cell.id, cell]));
    let far = 0;
    for (const [id, ring] of NEAR) {
      for (const other of ring) {
        const [a, b] = [id, other].map((one) => /** @type {any} */ (cells.get(one)));
        if (Math.hypot(a.x - b.x, a.y - b.y) > 1.01) far += 1;
      }
    }
    // Both ways: 5 sides of each ring, up to 5 around each pole, and 5 between the first and the last column.
    expect(far / 2).toBeLessThanOrEqual(25);
  });
});

describe('sphere-fusion', () => {
  it('fuses two hydrogens where the second one lies', () => {
    const next = move(sphereFusion, game(sphereFusion, { '1,0': 'H', '1,2': 'H' }), '1,0', '1,1');
    expect(next?.nuclei).toEqual({ '1,2': 'He' });
    expect(next?.state.score).toBe(4);
  });

  it('needs three heliums that touch each other for carbon', () => {
    const three = game(sphereFusion, { '1,1': 'He', '2,1': 'He', '2,0': 'He' });
    const next = move(sphereFusion, three, '1,1', '2,1');
    expect(next?.nuclei).toEqual({ '2,1': 'C' });
    expect(next?.state.score).toBe(12);
    expect(move(sphereFusion, game(sphereFusion, { '1,1': 'He', '2,1': 'He', '3,2': 'He' }), '1,1', '2,1')).toBeNull();
  });

  it('turns hydrogen that stops on a pentagon into helium', () => {
    const state = game(sphereFusion, { '1,1': 'H', [straightOn('1,1', '2,0')]: 'C' });
    const next = move(sphereFusion, state, '1,1', '2,0');
    expect(next?.nuclei['2,0']).toBe('He');
    expect(next?.state.score).toBe(4);
  });

  it('climbs the whole chain', () => {
    const chain = { C: ['O', 16], O: ['Ne', 20], Ne: ['Mg', 24], Mg: ['Si', 28] };
    for (const [from, [to, points]] of Object.entries(chain)) {
      for (const pair of [{ '1,1': from, '2,1': 'He' }, { '1,1': 'He', '2,1': from }]) {
        const next = move(sphereFusion, game(sphereFusion, pair), '1,1', '2,1');
        expect(next?.nuclei).toEqual({ '2,1': to });
        expect(next?.state).toMatchObject({ score: points, won: false, over: false });
      }
    }
  });

  it('is won and over with iron, for 200 points more', () => {
    const next = move(sphereFusion, game(sphereFusion, { '1,1': 'Si', '2,1': 'Si' }), '1,1', '2,1');
    expect(next?.state).toMatchObject({ score: 56 + 200, won: true, over: true });
    expect(sphereFusion.actions(next?.state)).toEqual([]);
  });

  it('counts the face of the partner as a step', () => {
    // Straight around the ball from 1,0: 1,1 then 1,2, a pentagon, and then to the right.
    const way = ['1,0', '1,1', '1,2'];
    while (way.length < 6) way.push(straightOn(way[way.length - 2], way[way.length - 1]));
    const near = move(sphereFusion, game(sphereFusion, { [way[0]]: 'H', [way[4]]: 'H' }), way[0], way[1]);
    expect(near?.nuclei).toEqual({ [way[4]]: 'He' });
    const far = move(sphereFusion, game(sphereFusion, { [way[0]]: 'H', [way[5]]: 'H' }), way[0], way[1]);
    expect(Object.keys(far?.nuclei ?? {}).sort()).toEqual([way[4], way[5]].sort());
  });

  it('stops all but hydrogen on the face behind a pentagon', () => {
    const behind = straightOn('1,1', '1,2');
    const helium = move(sphereFusion, game(sphereFusion, { '1,0': 'He' }), '1,0', '1,1');
    expect(helium?.nuclei).toEqual({ [behind]: 'He' });
    const hydrogen = move(sphereFusion, game(sphereFusion, { '1,0': 'H' }), '1,0', '1,1');
    expect(hydrogen?.nuclei).not.toHaveProperty([behind]);
  });

  it('moves each nucleus as far as its reach', () => {
    // From a pentagon two hexagons follow, then a pentagon and one more hexagon.
    const steps = (/** @type {string} */ name) => {
      const state = game(sphereFusion, { '2,0': name });
      const result = sphereFusion.play(state, { type: 'cells', cells: ['2,0', '2,1'] });
      return result ? result.frames.filter((frame) => frame.tiles.length === 1).length : 0;
    };
    expect(['He', 'C', 'O', 'Ne', 'Mg', 'Si', 'Fe'].map(steps)).toEqual([4, 3, 3, 2, 1, 1, 0]);
  });

  it('refuses a blocked tile, a face without a tile and a face that is no neighbour', () => {
    const state = game(sphereFusion, { '1,1': 'C', '2,1': 'O' });
    for (const [from, to] of [['1,1', '2,1'], ['5,1', '5,2'], ['1,1', '5,1']]) expect(move(sphereFusion, state, from, to)).toBeNull();
  });

  it('adds a second hydrogen when many heavy nuclei are left', () => {
    const heavy = { '3,0': 'C', '5,0': 'C', '7,0': 'C', '9,1': 'C', '3,2': 'He', '5,2': 'He', '7,2': 'He' };
    const few = game(sphereFusion, { ...heavy, '1,1': 'O' });
    expect(added(move(sphereFusion, few, '1,1', '1,0')?.state, few.nextId)).toHaveLength(2);
    const less = game(sphereFusion, { ...heavy, '7,0': 'He', '9,1': 'He', '1,1': 'O' });
    expect(added(move(sphereFusion, less, '1,1', '1,0')?.state, less.nextId)).toHaveLength(1);
  });

  it('lets hydrogen fall mostly on hexagons, as helium on pentagons and without points', () => {
    let onPentagons = 0;
    for (let rng = 0; rng < 1000; rng += 1) {
      const state = game(sphereFusion, { '1,1': 'C' }, { rng: rng * 7919 });
      const next = move(sphereFusion, state, '1,1', '1,0')?.state;
      const [{ cell, value }] = added(next, state.nextId);
      expect(value).toBe(faceAt(cell).isPentagon ? 2 : 1);
      expect(next.score).toBe(0);
      onPentagons += Number(faceAt(cell).isPentagon);
    }
    // About 11 pentagons of weight 0.3 beside 20 hexagons.
    expect(onPentagons / 1000).toBeGreaterThan(0.09);
    expect(onPentagons / 1000).toBeLessThan(0.2);
  });

  it('ends after 50 moves', () => {
    const state = game(sphereFusion, { '1,1': 'H' }, { moves: 49 });
    expect(sphereFusion.view(state).stats).toEqual([{ label: 'Còn lại', value: '1 lượt' }]);
    expect(move(sphereFusion, state, '1,1', '1,0')?.state).toMatchObject({ over: true, won: false });
  });
});

describe('sphere-isotopes', () => {
  /** @type {(a: string, b: string) => { name: string, score: number, tile: any } | null} */
  function fuse(a, b) {
    const unstable = { Be7: 9, Be8: 9, Ne20: 9, Fe52: 9, Ni56: 9 };
    const withTime = (/** @type {string} */ name) => /** @type {any} */ (name in unstable ? [name, 3] : name);
    const next = move(sphereIsotopes, game(sphereIsotopes, { '1,1': withTime(a), '2,1': withTime(b) }), '1,1', '2,1');
    if (!next || Object.keys(next.nuclei).length > 1) return null;
    return { name: next.nuclei['2,1'], score: next.state.score, tile: next.state.tiles.find((/** @type {any} */ { cell }) => cell === '2,1') };
  }

  it('fuses by the table, in both orders', () => {
    const table = [
      ['H', 'H', 'D', 1],
      ['D', 'H', 'He3', 1.5],
      ['He3', 'He3', 'He4', 2],
      ['He4', 'He3', 'Be7', 3],
      ['He4', 'He4', 'Be8', 4],
      ['Be8', 'He4', 'C12', 6],
      ['C12', 'He4', 'O16', 8],
      ['O16', 'He4', 'Ne20', 10],
      ['Ne20', 'He4', 'Mg24', 12],
      ['Si28', 'He4', 'S32', 16],
      ['S32', 'He4', 'Ar36', 18],
      ['Ar36', 'He4', 'Ca40', 20],
      ['Ca40', 'He4', 'Ti44', 22],
      ['Ti44', 'He4', 'Cr48', 24],
      ['Cr48', 'He4', 'Fe52', 26],
      ['Fe52', 'He4', 'Ni56', 28],
      ['O16', 'O16', 'Si28', 14],
      ['C12', 'C12', 'Ne20', 10],
    ];
    for (const [a, b, name, score] of table) {
      expect(fuse(String(a), String(b)), `${a} + ${b}`).toMatchObject({ name, score });
      expect(fuse(String(b), String(a)), `${b} + ${a}`).toMatchObject({ name, score });
    }
  });

  it('has dead ends', () => {
    for (const end of ['Be7', 'Mg24', 'Ni56', 'Fe56']) for (const name of ISOTOPES) expect(fuse(end, name), `${end} + ${name}`).toBeNull();
    expect(fuse('D', 'D')).toBeNull();
  });

  it('gives unstable nuclei the times in the rules', () => {
    const times = new Set();
    for (let rng = 0; rng < 300; rng += 1) {
      const state = game(sphereIsotopes, { '1,1': 'He4', '2,1': 'He4' }, { rng: rng * 7919 });
      times.add(move(sphereIsotopes, state, '1,1', '2,1')?.state.tiles[0].left);
    }
    expect([...times].sort()).toEqual([3, 4, 5, 6, 7]);
    expect(sphereIsotopes.rules.join(' ')).toContain('Be8 còn 3 đến 7 lượt');
  });

  it('lets nuclei decay when their time is over', () => {
    const decays = { Be7: ['He4', -3], Be8: ['He4', -4], Ne20: ['O16', -10], Fe52: ['Cr48', -26], Ni56: ['Fe56', 56] };
    for (const [name, [to, points]] of Object.entries(decays)) {
      const next = move(sphereIsotopes, game(sphereIsotopes, { '5,1': [name, 1], '1,1': 'Mg24' }), '1,1', '1,0');
      expect(next?.nuclei['5,1']).toBe(to);
      expect(next?.state).toMatchObject({ score: points, won: to === 'Fe56', over: false });
    }
    const waiting = move(sphereIsotopes, game(sphereIsotopes, { '5,1': ['Be8', 2], '1,1': 'Mg24' }), '1,1', '1,0');
    expect(waiting?.nuclei['5,1']).toBe('Be8');
    expect(waiting?.state.tiles[0].left).toBe(1);
  });

  it('leaves hydrogen on a pentagon as it is', () => {
    const next = move(sphereIsotopes, game(sphereIsotopes, { '1,1': 'H', [straightOn('1,1', '2,0')]: 'Mg24' }), '1,1', '2,0');
    expect(next?.nuclei['2,0']).toBe('H');
  });

  it('ends when all 32 faces are full', () => {
    const faces = [...FACES.keys()].filter((cell) => cell !== '1,0');
    const state = game(sphereIsotopes, Object.fromEntries(faces.map((cell) => [cell, cell === '1,1' ? 'H' : 'Mg24'])));
    expect(sphereIsotopes.view(state).stats?.[0].value).toBe('1');
    expect(move(sphereIsotopes, state, '1,1', '1,0')?.state).toMatchObject({ over: true, won: false });
  });

  it('refuses saved games with impossible times', () => {
    const at = (/** @type {any} */ content) => sphereIsotopes.isState(game(sphereIsotopes, { '1,1': content }));
    expect([at(['Be8', 7]), at(['Be8', 8]), at(['Be8', 0]), at('Be8'), at(['He4', 3]), at('He4')]).toEqual([true, false, false, false, false, true]);
  });
});
