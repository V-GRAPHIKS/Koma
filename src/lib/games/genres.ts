import type { GameGenre } from '@/types/games';

/** IGDB keeps action and horror as themes, not as genres. */
const IDS: Record<GameGenre, { genres?: number[]; themes?: number[] }> = {
  action: { genres: [25], themes: [1] },
  adventure: { genres: [2, 31] },
  rpg: { genres: [12] },
  shooter: { genres: [5] },
  platformer: { genres: [8] },
  puzzle: { genres: [9] },
  strategy: { genres: [11, 15, 16, 24, 36] },
  simulation: { genres: [13] },
  sports: { genres: [14] },
  racing: { genres: [10] },
  horror: { themes: [19] },
  fighting: { genres: [4] },
};

export const GAME_GENRES = Object.keys(IDS) as GameGenre[];

export function toGameGenres(
  genreIds: readonly number[],
  themeIds: readonly number[],
): GameGenre[] {
  return GAME_GENRES.filter(
    (genre) =>
      IDS[genre].genres?.some((id) => genreIds.includes(id)) ||
      IDS[genre].themes?.some((id) => themeIds.includes(id)),
  );
}
