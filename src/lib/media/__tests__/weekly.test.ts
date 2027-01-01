import { describe, expect, it } from 'vitest';
import { getWeek, getWeeklyCacheLife, orderForWeek } from '../weekly';

const ids = Array.from({ length: 60 }, (_, index) => `title-${index}`);
const pick = (week: number, from = ids) =>
  orderForWeek(from, week, (id) => id).slice(0, 10);

describe('getWeek', () => {
  it('changes on Monday', () => {
    const sunday = getWeek(new Date('2026-12-27T23:59:59Z'));
    const monday = getWeek(new Date('2026-12-28T00:00:00Z'));
    expect(monday).toBe(sunday + 1);
    expect(getWeek(new Date('2027-01-03T23:59:59Z'))).toBe(monday);
  });
});

describe('getWeeklyCacheLife', () => {
  it('lasts a day, or until Monday when it is sooner', () => {
    const at = (date: string) => getWeeklyCacheLife(new Date(date)).revalidate;
    expect(at('2026-12-30T12:00:00Z')).toBe(86_400);
    expect(at('2027-01-03T23:00:00Z')).toBe(3600);
    expect(at('2027-01-03T23:59:59Z')).toBe(60);
  });
});

describe('orderForWeek', () => {
  it('keeps the same titles all week and changes them all the next one', () => {
    expect(pick(2973)).toEqual(pick(2973));
    const next = pick(2974);
    expect(pick(2973).filter((id) => next.includes(id))).toEqual([]);
  });

  it('is not shuffled by a title that leaves the list', () => {
    const [first, ...rest] = pick(2973);
    const without = ids.filter((id) => id !== first);
    expect(pick(2973, without).slice(0, 9)).toEqual(rest);
  });
});
