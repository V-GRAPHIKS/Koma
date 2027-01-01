import { cacheLife } from 'next/cache';
import type {
  GameBanner,
  GameDetails,
  GameItem,
  GameSource,
} from '@/types/games';
import { getWeek, getWeeklyCacheLife, orderForWeek } from '@/lib/media/weekly';
import type { GameConsole } from './consoles';
import { PS4_CLASSICS } from './classics';
import {
  fetchGameArt,
  fetchGameDetails,
  fetchGames,
  fetchGameSearch,
  fetchIdsBySteamId,
  fetchMostPlayedGames,
  fetchPlatformGames,
  fetchRecentGames,
} from './igdb';
import { GAME_GENRES } from './genres';
import {
  getTagPlatformIds,
  hasPlatformTag,
  type PlatformTag,
} from './platforms';
import {
  fetchGameBanners,
  fetchGames as fetchSteamGames,
  fetchPortugueseSummaries,
  fetchSteamExtras,
  type SteamExtras,
} from './steam';

const CLASSIC_IDS = PS4_CLASSICS.map((game) => game.id);
/** Other editions of games that are already shown. */
const REPEATED_IDS = [
  '334647', // Grand Theft Auto V Enhanced
  '121', // Minecraft: Java Edition
];
const MOST_PLAYED_POOL = 90;
const MOST_PLAYED_MIN_VOTES = 30;
const MAX_MOST_PLAYED = 40;
const BANNER_COUNT = 15;
/** A few more, for the ones without a picture or a text. */
const BANNER_CANDIDATES = 20;
const PLATFORM_MIN_VOTES = 20;
/** Most of the best known games are on every console: one page is not enough. */
const PLATFORM_PAGES = 2;
/** The best known of a platform, which take turns every week. */
const MAX_PLATFORM_TOP = 36;
/** So that each category of a platform has something to show. */
const MIN_PLATFORM_GENRE = 12;
const RECENT_DAYS = 90;
const MAX_RECENT = 24;
const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_SOON = { stale: 60, revalidate: 60, expire: 3600 };

function logFailure(scope: string, error: unknown): void {
  console.error(
    `[${scope}] Catalogue failed:`,
    error instanceof Error ? error.message : 'UnknownError',
  );
}

/** One game, or null when the catalogue does not show it. */
export async function getGame(
  id: string,
  source: GameSource,
): Promise<GameItem | null> {
  const [game] =
    source === 'steam'
      ? await fetchSteamGames([Number(id)])
      : await fetchGames([id]);
  return game ?? null;
}

export async function getClassicGames(): Promise<GameItem[]> {
  'use cache';

  try {
    const games = await fetchGames(CLASSIC_IDS);
    if (games.length > 0) {
      cacheLife('days');
      return games;
    }
  } catch (error) {
    logFailure('getClassicGames', error);
  }
  cacheLife(RETRY_SOON);
  return [];
}

/** New and popular games in turn, starting with the new ones. */
function pickBannerGames(
  recent: readonly GameItem[],
  popular: readonly GameItem[],
  week: number,
): GameItem[] {
  const lists = [recent, popular].map((games) =>
    orderForWeek(games, week, (game) => game.id),
  );
  const picked = new Map<string, GameItem>();
  for (let index = 0; index < BANNER_CANDIDATES; index++) {
    for (const list of lists) {
      const game = list[index];
      if (game) {
        picked.set(game.id, game);
      }
    }
  }
  return [...picked.values()].slice(0, BANNER_CANDIDATES);
}

/** A slow Steam only takes away its pictures and texts. */
async function getSteamBanners(steamIds: number[]) {
  try {
    return await fetchGameBanners(steamIds);
  } catch (error) {
    logFailure('getGameBanners', error);
    return new Map<string, { backdropUrl: string; summary: string }>();
  }
}

/** A slow Steam only takes away the texts in Portuguese. */
async function getPortugueseSummaries(steamIds: number[]) {
  try {
    return await fetchPortugueseSummaries(steamIds);
  } catch (error) {
    logFailure('getPortugueseSummaries', error);
    return new Map<string, string>();
  }
}

/** What people talk about and play on IGDB, other games every week. */
export async function getGameBanners(): Promise<GameBanner[]> {
  'use cache';

  try {
    const now = new Date();
    const games = pickBannerGames(
      await getRecentGames(),
      await getMostPlayedGames(),
      getWeek(now),
    );
    const art = await fetchGameArt(games.map((game) => game.id));
    const steamIds = [...art.values()].flatMap(({ steamId }) =>
      steamId ? [Number(steamId)] : [],
    );
    const [pt, en] = await Promise.all([
      getPortugueseSummaries(steamIds),
      getSteamBanners(steamIds),
    ]);
    const banners = games.flatMap((game) => {
      const found = art.get(game.id);
      const steam = en.get(found?.steamId ?? '');
      const backdropUrl = steam?.backdropUrl ?? found?.backdropUrl;
      const summary = steam?.summary ?? found?.summary;
      return backdropUrl && summary
        ? [
            {
              ...game,
              backdropUrl,
              summary: {
                pt: pt.get(found?.steamId ?? '') ?? summary,
                en: summary,
              },
            },
          ]
        : [];
    });
    if (banners.length > 0) {
      cacheLife(getWeeklyCacheLife(now));
      return banners.slice(0, BANNER_COUNT);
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
    const now = new Date();
    const since = new Date(now.getTime() - RECENT_DAYS * DAY_MS);
    const games = await fetchRecentGames(since, now, MAX_RECENT);
    if (games.length > 0) {
      cacheLife('hours');
      return games;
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
    const games = (
      await fetchMostPlayedGames(MOST_PLAYED_POOL, MOST_PLAYED_MIN_VOTES)
    ).filter(
      ({ id }) => !CLASSIC_IDS.includes(id) && !REPEATED_IDS.includes(id),
    );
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

/** The best known first, and then enough of each category. */
export function pickPlatformGames(
  games: readonly GameItem[],
  week: number,
): GameItem[] {
  const top = games.slice(0, MAX_PLATFORM_TOP);
  const rest = new Set(
    GAME_GENRES.flatMap((genre) =>
      games
        .filter((game) => game.genres?.includes(genre))
        .slice(0, MIN_PLATFORM_GENRE),
    ),
  );
  return [
    ...new Set([...orderForWeek(top, week, (game) => game.id), ...rest]),
  ];
}

/** Games with this tag only. Failures throw, so they are never cached. */
export async function getPlatformGames(tag: PlatformTag): Promise<GameItem[]> {
  'use cache';

  const now = new Date();
  cacheLife(getWeeklyCacheLife(now));
  const games = await fetchPlatformGames(
    getTagPlatformIds(tag),
    PLATFORM_MIN_VOTES,
    PLATFORM_PAGES,
  );
  return pickPlatformGames(
    games.filter(
      (game) => hasPlatformTag(game, tag) && !REPEATED_IDS.includes(game.id),
    ),
    getWeek(now),
  );
}

/** Failures throw, so they are never cached. */
export async function searchGames(query: string): Promise<GameItem[]> {
  'use cache';

  cacheLife('hours');
  return fetchGameSearch(query);
}

/** By IGDB id. Failures throw, so they are never cached. */
export async function getGameConsoles(
  ids: string[],
): Promise<Record<string, GameConsole | null>> {
  'use cache';

  cacheLife('days');
  const games = await fetchGames(ids);
  return Object.fromEntries(
    games.map((game) => [game.id, game.console ?? null]),
  );
}

/** A game without a page on Steam, or a slow Steam, still opens. */
async function getSteamExtras(
  steamId: string,
  locale: 'pt' | 'en',
): Promise<SteamExtras | null> {
  try {
    return await fetchSteamExtras(steamId, locale);
  } catch (error) {
    logFailure('getSteamExtras', error);
    return null;
  }
}

/** Failures of IGDB throw, so they are never cached. */
export async function getGameDetails(
  id: string,
  source: GameSource,
  locale: 'pt' | 'en',
): Promise<GameDetails | null> {
  'use cache';

  cacheLife('days');
  const igdbId =
    source === 'igdb'
      ? id
      : (PS4_CLASSICS.find((game) => game.steamId === id)?.id ??
        (await fetchIdsBySteamId([id])).get(id));
  const found = igdbId ? await fetchGameDetails(igdbId) : null;
  const steamId =
    source === 'steam'
      ? id
      : (found?.steamId ??
        PS4_CLASSICS.find((game) => game.id === id)?.steamId);
  if (!found && source === 'igdb') {
    return null;
  }

  const [extras, portuguese] = await Promise.all([
    steamId ? getSteamExtras(steamId, locale) : null,
    steamId && locale === 'pt'
      ? getPortugueseSummaries([Number(steamId)])
      : null,
  ]);
  const summaryPt = portuguese?.get(steamId ?? '') ?? extras?.summary ?? null;
  if (!found) {
    return extras
      ? {
          ...extras,
          summary: locale === 'pt' ? summaryPt : extras.summary,
          genres: [],
          platforms: ['PC'],
          criticScore: null,
          playerScore: null,
          creditUrl: null,
        }
      : null;
  }
  const { details } = found;
  return {
    ...details,
    // IGDB only has texts in English.
    summary:
      locale === 'pt'
        ? (summaryPt ?? details.summary)
        : (details.summary ?? extras?.summary ?? null),
    pegi: details.pegi ?? extras?.pegi ?? null,
    trailer: extras?.trailer ?? details.trailer,
    images: details.images.length > 0 ? details.images : (extras?.images ?? []),
  };
}
