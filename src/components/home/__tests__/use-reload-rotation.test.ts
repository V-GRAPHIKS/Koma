import { describe, expect, it } from 'vitest';
import { pickRotationSet } from '../use-reload-rotation';

describe('pickRotationSet', () => {
  const pool = Array.from({ length: 24 }, (_, index) => index);

  it('goes through 24 items in four sets of 7 different ones', () => {
    const sets = [0, 1, 2, 3].map((index) => pickRotationSet(pool, index, 7));

    for (const set of sets) {
      expect(new Set(set).size).toBe(7);
    }
    expect(new Set(sets.flat()).size).toBe(24);
    // The last set has 3 new items and starts over to fill the row.
    expect(sets[3]).toEqual([21, 22, 23, 0, 1, 2, 3]);
  });

  it('never repeats items when there are fewer than one set', () => {
    expect(pickRotationSet([1, 2, 3], 0, 7)).toEqual([1, 2, 3]);
    expect(pickRotationSet([], 0, 7)).toEqual([]);
  });
});
