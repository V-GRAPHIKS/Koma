import { cacheLife } from 'next/cache';
import type { GameBanner, GameDetails, GameItem } from '@/types/games';
import {
  fetchGameBanners,
  fetchGameDetails,
  fetchGames,
  fetchGameSearch,
  fetchMostPlayedIds,
  fetchRecentGames,
} from './steam';

/**
 * Games that marked the PS4, by Steam app id. The year is the original one:
 * Steam only knows when each game reached the PC.
 */
const PS4_CLASSICS: ReadonlyMap<number, number> = new Map([
  [1593500, 2018], // God of War
  [2215430, 2020], // Ghost of Tsushima
  [1174180, 2018], // Red Dead Redemption 2
  [1817070, 2018], // Marvel's Spider-Man
  [292030, 2015], // The Witcher 3
  [1659420, 2016], // Uncharted 4
  [2561580, 2017], // Horizon Zero Dawn Remastered
  [374320, 2016], // Dark Souls III
  [814380, 2019], // Sekiro
  [271590, 2013], // Grand Theft Auto V
  [1259420, 2019], // Days Gone
  [1190460, 2019], // Death Stranding
  [1687950, 2019], // Persona 5 Royal
  [524220, 2017], // NieR: Automata
  [883710, 2019], // Resident Evil 2
  [601150, 2019], // Devil May Cry 5
  [582010, 2018], // Monster Hunter: World
  [1462040, 2020], // Final Fantasy VII Remake
  [367520, 2017], // Hollow Knight
  [870780, 2019], // Control
  [268910, 2017], // Cuphead
]);
/** Grand Theft Auto V Enhanced: the same game as the one above. */
const REPEATED_IDS = [3240220];
const MOST_PLAYED_POOL = 90;
const MAX_MOST_PLAYED = 40;
const BANNER_COUNT = 15;
const RECENT_DAYS = 90;
const RECENT_MIN_REVIEWS = 2000;
const MAX_RECENT = 24;
const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_SOON = { stale: 60, revalidate: 60, expire: 3600 };

function logFailure(scope: string, error: unknown): void {
  console.error(
    `[${scope}] Steam failed:`,
    error instanceof Error ? error.name : 'UnknownError',
  );
}

function withOriginalYear(game: GameItem): GameItem {
  const releaseYear = PS4_CLASSICS.get(Number(game.id)) ?? game.releaseYear;
  return { ...game, releaseYear };
}

/** One game, or null when Steam does not show it. */
export async function getGame(id: string): Promise<GameItem | null> {
  const [game] = await fetchGames([Number(id)]);
  return game ? withOriginalYear(game) : null;
}

export async function getClassicGames(): Promise<GameItem[]> {
  'use cache';

  try {
    const games = await fetchGames([...PS4_CLASSICS.keys()]);
    if (games.length > 0) {
      cacheLife('days');
      return games.map(withOriginalYear);
    }
  } catch (error) {
    logFailure('getClassicGames', error);
  }
  cacheLife(RETRY_SOON);
  return [];
}

/** The first classics, with what the banner needs in both languages. */
export async function getGameBanners(): Promise<GameBanner[]> {
  'use cache';

  try {
    const ids = [...PS4_CLASSICS.keys()].slice(0, BANNER_COUNT);
    const [games, pt, en] = await Promise.all([
      fetchGames(ids),
      fetchGameBanners(ids, 'pt'),
      fetchGameBanners(ids, 'en'),
    ]);
    const banners = games.flatMap((game) => {
      const english = en.get(game.id);
      return english
        ? [
            {
              ...withOriginalYear(game),
              backdropUrl: english.backdropUrl,
              summary: {
                pt: pt.get(game.id)?.summary ?? english.summary,
                en: english.summary,
              },
            },
          ]
        : [];
    });
    if (banners.length > 0) {
      cacheLife('days');
      return banners;
    }
  } catch (error) {
    logFailure('getGameBanners', error);
  }
  cacheLife(RETRY_SOON);
  return [];
}

/** The latest releases that people are already talking about. */
export async function getRecentGames(): Promise<GameItem[]> {
  'use cache';

  try {
    const since = new Date(Date.now() - RECENT_DAYS * DAY_MS);
    const games = (await fetchRecentGames(since, RECENT_MIN_REVIEWS)).filter(
      (game) => !PS4_CLASSICS.has(Number(game.id)),
    );
    if (games.length > 0) {
      cacheLife('hours');
      return games.slice(0, MAX_RECENT);
    }
  } catch (error) {
    logFailure('getRecentGames', error);
  }
  cacheLife(RETRY_SOON);
  return [];
}

/** What people are playing now, without the classics shown above it. */
export async function getMostPlayedGames(): Promise<GameItem[]> {
  'use cache';

  try {
    const ids = (await fetchMostPlayedIds()).filter(
      (id) => !PS4_CLASSICS.has(id) && !REPEATED_IDS.includes(id),
    );
    const games = await fetchGames(ids.slice(0, MOST_PLAYED_POOL));
    if (games.length > 0) {
      cacheLife('hours');
      return games.slice(0, MAX_MOST_PLAYED);
    }
  } catch (error) {
    logFailure('getMostPlayedGames', error);
  }
  cacheLife(RETRY_SOON);
  return [];
}

/** Failures throw, so they are never cached. */
export async function searchGames(query: string): Promise<GameItem[]> {
  'use cache';

  cacheLife('hours');
  return (await fetchGameSearch(query)).map(withOriginalYear);
}

/** Failures throw, so they are never cached. */
export async function getGameDetails(
  id: string,
  locale: 'pt' | 'en',
): Promise<GameDetails | null> {
  'use cache';

  cacheLife('days');
  return fetchGameDetails(id, locale);
}
