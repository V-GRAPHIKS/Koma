import type { GameGenre } from '@/types/games';

/** The ids Steam gives to the tags that work as genres. */
const TAG_IDS: Record<GameGenre, number> = {
  action: 19,
  adventure: 21,
  rpg: 122,
  shooter: 1774,
  strategy: 9,
  simulation: 599,
  sports: 701,
  racing: 699,
  horror: 1667,
  fighting: 1743,
};

export const GAME_GENRES = Object.keys(TAG_IDS) as GameGenre[];

export function toGameGenres(tagIds: readonly number[]): GameGenre[] {
  return GAME_GENRES.filter((genre) => tagIds.includes(TAG_IDS[genre]));
}
