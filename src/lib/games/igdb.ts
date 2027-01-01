import { z } from 'zod';
import type { GameDetails, GameItem } from '@/types/games';
import { toGameGenres } from './genres';
import { queryIgdb } from './igdb-client';
import {
  getFirstConsole,
  getFirstPlatform,
  getPlatformFamilies,
} from './platforms';

const IMAGE_URL = 'https://images.igdb.com/igdb/image/upload';
/**
 * Whole games: main game, bundle, standalone expansion, remake, remaster,
 * expanded game and port. No extra content, mods, seasons or updates.
 */
const GAME_TYPES = [0, 3, 4, 8, 9, 10, 11];
const EROTIC_THEME = 42;
const STEAM_SOURCE = 1;
const PEGI = 2;
const MAX_IMAGES = 14;
const MAX_POOL = 500;
const MAX_FOUND = 48;
/** Below this, the words may be incomplete: IGDB only finds whole ones. */
const FEW_RESULTS = 5;
/** One person's vote is not yet what players think. */
const MIN_VOTES = 5;
/** `popularity_type`: on IGDB lists of any platform, and players on Steam. */
const POPULARITY = { playing: 3, steamPlayers: 5 } as const;
/** `artwork_type`: without a logo first, which the banner would repeat. */
const BANNER_ART_TYPES = [2, 1];
const MIN_BANNER_WIDTH = 1280;
const MIN_BANNER_RATIO = 1.5;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;

const IS_GAME = `cover != null & version_parent = null & game_type = (${GAME_TYPES})`;
const ITEM_FIELDS = [
  'name',
  'cover.image_id',
  'first_release_date',
  'game_type',
  'genres',
  'themes',
  'rating',
  'rating_count',
  'platforms.platform_family',
  'platforms.platform_type',
  'release_dates.date',
  'release_dates.platform.platform_family',
  'release_dates.platform.platform_type',
  'involved_companies.developer',
  'involved_companies.company.name',
].join(',');
const DETAIL_FIELDS = [
  ITEM_FIELDS,
  'summary',
  'url',
  'aggregated_rating',
  'platforms.name',
  'platforms.abbreviation',
  'screenshots.image_id',
  'artworks.image_id',
  'videos.name',
  'videos.video_id',
  'age_ratings.organization',
  'age_ratings.rating_category.rating',
  'external_games.uid',
  'external_games.external_game_source',
].join(',');

const id = z.number().int().positive();
const picture = z.object({ image_id: z.string().regex(/^\w+$/) });
const platformSchema = z.object({
  id,
  name: z.string().nullish(),
  abbreviation: z.string().nullish(),
  platform_family: z.number().nullish(),
  platform_type: z.number().nullish(),
});
const itemSchema = z.object({
  id,
  name: z.string().min(1),
  cover: picture,
  first_release_date: z.number().nullish(),
  genres: z.array(z.number()).nullish(),
  themes: z.array(z.number()).nullish(),
  rating: z.number().nullish(),
  rating_count: z.number().nullish(),
  platforms: z.array(platformSchema).nullish(),
  release_dates: z
    .array(
      z.object({ date: z.number().nullish(), platform: platformSchema.nullish() }),
    )
    .nullish(),
  involved_companies: z
    .array(
      z.object({
        developer: z.boolean(),
        company: z.object({ name: z.string() }).nullish(),
      }),
    )
    .nullish(),
});
const detailsSchema = itemSchema.extend({
  summary: z.string().nullish(),
  url: z.string().startsWith('https://www.igdb.com/').nullish().catch(null),
  aggregated_rating: z.number().nullish(),
  screenshots: z.array(picture).nullish(),
  artworks: z.array(picture).nullish(),
  videos: z
    .array(z.object({ name: z.string().nullish(), video_id: z.string() }))
    .nullish(),
  age_ratings: z
    .array(
      z.object({
        organization: z.number().nullish(),
        rating_category: z.object({ rating: z.string() }).nullish(),
      }),
    )
    .nullish(),
  external_games: z
    .array(
      z.object({
        uid: z.string().nullish(),
        external_game_source: z.number().nullish(),
      }),
    )
    .nullish(),
});
const artSchema = z.object({
  id,
  summary: z.string().nullish(),
  artworks: z
    .array(
      picture.extend({
        artwork_type: z.number().nullish(),
        width: z.number().nullish(),
        height: z.number().nullish(),
      }),
    )
    .nullish(),
  screenshots: z.array(picture).nullish(),
  external_games: detailsSchema.shape.external_games,
});
const candidateSchema = z.object({
  id,
  name: z.string(),
  total_rating_count: z.number().nullish(),
  hypes: z.number().nullish(),
});
type Candidate = z.infer<typeof candidateSchema>;

function parseAll<T>(schema: z.ZodType<T>, values: readonly unknown[]): T[] {
  return values.flatMap((value) => {
    const parsed = schema.safeParse(value);
    return parsed.success ? [parsed.data] : [];
  });
}

function imageUrl(imageId: string, size: string): string {
  return `${IMAGE_URL}/t_${size}/${imageId}.jpg`;
}

/** "Pokémon Red" as "pokemon-red", to compare without accents or signs. */
export function toSearchSlug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}

/** Quotes and the wildcard have a meaning in a query. */
function escapeText(text: string): string {
  return text.replace(/["\\*;]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function toGameItem(value: unknown): GameItem | null {
  const parsed = itemSchema.safeParse(value);
  if (!parsed.success || parsed.data.themes?.includes(EROTIC_THEME)) {
    return null;
  }
  const item = parsed.data;
  return {
    id: String(item.id),
    source: 'igdb',
    title: item.name,
    coverUrl: imageUrl(item.cover.image_id, 'cover_big_2x'),
    studio:
      item.involved_companies?.find((entry) => entry.developer)?.company
        ?.name ?? null,
    releaseYear: item.first_release_date
      ? new Date(item.first_release_date * 1000).getUTCFullYear()
      : null,
    playerScore:
      item.rating && (item.rating_count ?? 0) >= MIN_VOTES
        ? Math.round(item.rating)
        : null,
    genres: toGameGenres(item.genres ?? [], item.themes ?? []),
    platform: getFirstPlatform(item.release_dates ?? [], item.platforms ?? []),
    platforms: getPlatformFamilies(item.platforms ?? []),
    console: getFirstConsole(item.release_dates ?? [], item.platforms ?? []),
  };
}

/** In the order asked for, without the ones that cannot be shown. */
export async function fetchGames(ids: readonly string[]): Promise<GameItem[]> {
  if (ids.length === 0) {
    return [];
  }
  const values = await queryIgdb(
    'games',
    `fields ${ITEM_FIELDS}; where id = (${ids}); limit ${ids.length};`,
  );
  const games = new Map(
    values
      .map(toGameItem)
      .filter((game) => game !== null)
      .map((game) => [game.id, game]),
  );
  return ids
    .map((gameId) => games.get(gameId))
    .filter((game) => game !== undefined);
}

/**
 * IGDB finds games in no useful order. The best known come first, and a title
 * with the words that were typed beats one that only has them elsewhere.
 */
export function rankCandidates(
  candidates: readonly Candidate[],
  query: string,
): Candidate[] {
  const slug = toSearchSlug(query);
  const getScore = ({ name, total_rating_count: votes }: Candidate) => {
    const title = toSearchSlug(name);
    const match =
      title === slug
        ? 8
        : title.startsWith(slug)
          ? 4
          : title.includes(`-${slug}`)
            ? 3
            : 0;
    return match + Math.log2(1 + (votes ?? 0));
  };
  return [...candidates]
    .map((candidate) => ({ candidate, score: getScore(candidate) }))
    .sort((a, b) => b.score - a.score)
    .map(({ candidate }) => candidate);
}

export async function fetchGameSearch(query: string): Promise<GameItem[]> {
  const text = escapeText(query);
  const slug = toSearchSlug(text);
  if (!slug) {
    return [];
  }
  const fields = 'fields name,total_rating_count;';
  let candidates = parseAll(
    candidateSchema,
    await queryIgdb(
      'games',
      `search "${text}"; ${fields} where ${IS_GAME}; limit ${MAX_POOL};`,
    ),
  );
  if (candidates.length < FEW_RESULTS) {
    // Slower, but it also finds words that are still being typed.
    const partial = parseAll(
      candidateSchema,
      await queryIgdb(
        'games',
        `${fields} where ${IS_GAME} & (name ~ *"${text}"* | slug ~ *"${slug}"*); sort total_rating_count desc; limit ${MAX_POOL};`,
      ),
    ).filter(({ name }) => `-${toSearchSlug(name)}`.includes(`-${slug}`));
    candidates = [
      ...new Map(
        [...candidates, ...partial].map((game) => [game.id, game]),
      ).values(),
    ];
  }
  return fetchGames(
    rankCandidates(candidates, query)
      .slice(0, MAX_FOUND)
      .map((game) => String(game.id)),
  );
}

/** The most talked-about releases of any platform since `since`, newest first. */
export async function fetchRecentGames(
  since: Date,
  now: Date,
  limit: number,
): Promise<GameItem[]> {
  const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);
  const released = `${IS_GAME} & first_release_date >= ${toSeconds(since)} & first_release_date <= ${toSeconds(now)}`;
  const lists = await Promise.all(
    (['total_rating_count', 'hypes'] as const).map((field) =>
      queryIgdb(
        'games',
        `fields name,total_rating_count,hypes; where ${released} & ${field} != null; sort ${field} desc; limit ${limit};`,
      ),
    ),
  );
  const found = new Map(
    parseAll(candidateSchema, lists.flat()).map((game) => [game.id, game]),
  );
  const interest = (game: Candidate) =>
    (game.total_rating_count ?? 0) + (game.hypes ?? 0);
  const ids = [...found.values()]
    .sort((a, b) => interest(b) - interest(a))
    .slice(0, limit)
    .map((game) => game.id);
  if (ids.length === 0) {
    return [];
  }
  const values = await queryIgdb(
    'games',
    `fields ${ITEM_FIELDS}; where id = (${ids}); sort first_release_date desc; limit ${limit};`,
  );
  return values.map(toGameItem).filter((game) => game !== null);
}

/** Two rankings as one: a game near the top of either comes first. */
export function mixRankings(rankings: readonly (readonly number[])[]): number[] {
  const scores = new Map<number, number>();
  for (const ranking of rankings) {
    ranking.forEach((gameId, index) => {
      scores.set(gameId, (scores.get(gameId) ?? 0) + 1 / (index + 10));
    });
  }
  return [...scores].sort((a, b) => b[1] - a[1]).map(([gameId]) => gameId);
}

/** What people play now, on every platform, with at least `minVotes`. */
export async function fetchMostPlayedGames(
  pool: number,
  minVotes: number,
): Promise<GameItem[]> {
  const rankings = await Promise.all(
    Object.values(POPULARITY).map(async (type) =>
      parseAll(
        z.object({ game_id: id }),
        await queryIgdb(
          'popularity_primitives',
          `fields game_id; where popularity_type = ${type}; sort value desc; limit ${pool};`,
        ),
      ).map((entry) => entry.game_id),
    ),
  );
  const ids = mixRankings(rankings);
  if (ids.length === 0) {
    return [];
  }
  const known = new Set(
    parseAll(
      z.object({ id }),
      await queryIgdb(
        'games',
        `fields id; where id = (${ids}) & ${IS_GAME} & total_rating_count >= ${minVotes}; limit ${MAX_POOL};`,
      ),
    ).map((game) => game.id),
  );
  return fetchGames(
    ids
      .filter((gameId) => known.has(gameId))
      .slice(0, pool)
      .map(String),
  );
}

/** The best known games on these platforms, whatever others they are on. */
export async function fetchPlatformGames(
  platformIds: readonly number[],
  minVotes: number,
  pages: number,
): Promise<GameItem[]> {
  const values = await Promise.all(
    Array.from({ length: pages }, (_, page) =>
      queryIgdb(
        'games',
        `fields ${ITEM_FIELDS}; where ${IS_GAME} & platforms = (${platformIds}) & total_rating_count >= ${minVotes}; sort total_rating_count desc; limit ${MAX_POOL}; offset ${page * MAX_POOL};`,
      ),
    ),
  );
  return values
    .flat()
    .map(toGameItem)
    .filter((game) => game !== null);
}

/** The IGDB id of games known by their Steam app id. */
export async function fetchIdsBySteamId(
  steamIds: readonly string[],
): Promise<Map<string, string>> {
  if (steamIds.length === 0) {
    return new Map();
  }
  const values = await queryIgdb(
    'external_games',
    `fields uid,game; where external_game_source = ${STEAM_SOURCE} & uid = (${steamIds.map((steamId) => `"${steamId}"`)}) & game != null; sort game asc; limit ${MAX_POOL};`,
  );
  const ids = new Map<string, string>();
  for (const { uid, game } of parseAll(
    z.object({ uid: z.string(), game: id }),
    values,
  )) {
    if (!ids.has(uid)) {
      ids.set(uid, String(game));
    }
  }
  return ids;
}

function findSteamId(
  externalGames: z.infer<typeof detailsSchema>['external_games'],
): string | null {
  return (
    externalGames?.find(
      (entry) =>
        entry.external_game_source === STEAM_SOURCE &&
        /^[1-9]\d*$/.test(entry.uid ?? ''),
    )?.uid ?? null
  );
}

export interface GameArt {
  backdropUrl: string | null;
  summary: string | null;
  steamId: string | null;
}

export function toGameArt(value: unknown): GameArt {
  const data = artSchema.parse(value);
  const wide = (data.artworks ?? []).filter(
    ({ width, height }) =>
      width &&
      height &&
      width >= MIN_BANNER_WIDTH &&
      width / height >= MIN_BANNER_RATIO,
  );
  const art =
    BANNER_ART_TYPES.flatMap((type) =>
      wide.filter((candidate) => candidate.artwork_type === type),
    )[0] ?? data.screenshots?.[0];
  return {
    backdropUrl: art ? imageUrl(art.image_id, '1080p') : null,
    summary: data.summary?.trim() || null,
    steamId: findSteamId(data.external_games),
  };
}

/** The wide picture and the text of each game, by id. */
export async function fetchGameArt(
  ids: readonly string[],
): Promise<Map<string, GameArt>> {
  if (ids.length === 0) {
    return new Map();
  }
  const values = await queryIgdb(
    'games',
    `fields summary,artworks.image_id,artworks.artwork_type,artworks.width,artworks.height,screenshots.image_id,external_games.uid,external_games.external_game_source; where id = (${ids}); limit ${ids.length};`,
  );
  return new Map(
    values.flatMap((value) => {
      const parsed = artSchema.safeParse(value);
      return parsed.success
        ? [[String(parsed.data.id), toGameArt(value)] as const]
        : [];
    }),
  );
}

function pickVideo(
  videos: readonly { name?: string | null; video_id: string }[],
): string | null {
  const playable = videos.filter((video) => YOUTUBE_ID.test(video.video_id));
  const find = (pattern: RegExp) =>
    playable.find((video) => pattern.test(video.name ?? ''));
  return (
    (find(/^(launch |official |release )?trailer$/i) ?? find(/trailer/i))
      ?.video_id ??
    playable[0]?.video_id ??
    null
  );
}

export function toGameDetails(value: unknown): {
  details: GameDetails;
  steamId: string | null;
} {
  const data = detailsSchema.parse(value);
  const game = toGameItem(value);
  const videoId = pickVideo(data.videos ?? []);
  const images = [...(data.screenshots ?? []), ...(data.artworks ?? [])]
    .slice(0, MAX_IMAGES)
    .map(({ image_id: imageId }) => ({
      thumbnailUrl: imageUrl(imageId, 'screenshot_med_2x'),
      url: imageUrl(imageId, '1080p'),
    }));
  const pegi = data.age_ratings?.find((rating) => rating.organization === PEGI)
    ?.rating_category?.rating;

  return {
    details: {
      summary: data.summary?.trim() || null,
      genres: game?.genres ?? [],
      studio: game?.studio ?? null,
      platforms: (data.platforms ?? []).flatMap(
        (platform) => platform.abbreviation ?? platform.name ?? [],
      ),
      criticScore: data.aggregated_rating
        ? Math.round(data.aggregated_rating)
        : null,
      playerScore: game?.playerScore ?? null,
      pegi: pegi && /^\d+$/.test(pegi) ? pegi : null,
      trailer: videoId
        ? {
            kind: 'youtube',
            url: videoId,
            thumbnailUrl:
              images[0]?.thumbnailUrl ??
              imageUrl(data.cover.image_id, 'cover_big_2x'),
          }
        : null,
      images,
      creditUrl: data.url ?? null,
    },
    steamId: findSteamId(data.external_games),
  };
}

/** Null when the game does not exist, or is for adults only. */
export async function fetchGameDetails(gameId: string) {
  const [value] = await queryIgdb(
    'games',
    `fields ${DETAIL_FIELDS}; where id = ${gameId}; limit 1;`,
  );
  return value && toGameItem(value) ? toGameDetails(value) : null;
}
