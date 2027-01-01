import { describe, expect, it } from 'vitest';
import type { GameItem } from '@/types/games';
import { pickPlatformGames } from '../featured-games';

const games = Array.from({ length: 80 }, (_, index) => ({
  id: String(index),
  genres: [index === 79 ? 'racing' : 'action'],
})) as unknown as GameItem[];

describe('pickPlatformGames', () => {
  it('starts with the best known and changes their order every week', () => {
    const picked = pickPlatformGames(games, 1).map(({ id }) => Number(id));
    expect(Math.max(...picked.slice(0, 36))).toBe(35);
    expect(picked).not.toEqual(
      pickPlatformGames(games, 2).map(({ id }) => Number(id)),
    );
  });

  it('shows each game once and keeps a rare category', () => {
    const ids = pickPlatformGames(games, 1).map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('79');
  });
});
