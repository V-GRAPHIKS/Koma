import { z } from 'zod';
import type { GameDetails, GameItem } from '@/types/games';
import { toGameGenres } from './genres';

const ITEMS_URL =
  'https://api.steampowered.com/IStoreBrowseService/GetItems/v1';
const SEARCH_URL =
  'https://api.steampowered.com/IStoreQueryService/SearchSuggestions/v1';
const QUERY_URL = 'https://api.steampowered.com/IStoreQueryService/Query/v1';
const MOST_PLAYED_URL =
  'https://api.steampowered.com/ISteamChartsService/GetMostPlayedGames/v1';
const DETAILS_URL = 'https://store.steampowered.com/api/appdetails';
const ASSETS_URL = 'https://shared.akamai.steamstatic.com/store_item_assets/';
const TIMEOUT_MS = 8000;
const GAME_TYPE = 0;
const MAX_IMAGES = 14;
const MAX_FOUND = 24;
const ITEM_OPTIONS = {
  context: { language: 'english', country_code: 'PT' },
  data_request: {
    include_assets: true,
    include_basic_info: true,
    include_release: true,
    include_reviews: true,
    include_tag_count: 10,
  },
};
/** Steam's own labels for adult-only and frequent sexual content. */
const HIDDEN_DESCRIPTORS = [3, 4];
/** "Some nudity": fine for a known game, not for a row nobody picked. */
const NUDITY_DESCRIPTOR = 1;
const BY_POPULARITY = 11;
const POPULAR_POOL = 500;

const itemSchema = z.object({
  appid: z.number().int().positive(),
  name: z.string().min(1),
  type: z.number(),
  content_descriptorids: z.array(z.number()).nullish(),
  tagids: z.array(z.number()).nullish(),
  assets: z.object({
    asset_url_format: z.string(),
    library_capsule: z.string(),
    library_capsule_2x: z.string().nullish(),
    library_hero: z.string().nullish(),
    library_hero_2x: z.string().nullish(),
  }),
  basic_info: z
    .object({
      developers: z.array(z.object({ name: z.string() })).nullish(),
      short_description: z.string().nullish(),
    })
    .nullish(),
  release: z.object({ steam_release_date: z.number().nullish() }).nullish(),
  reviews: z
    .object({
      summary_filtered: z
        .object({
          percent_positive: z.number(),
          review_count: z.number().nullish(),
        })
        .nullish(),
    })
    .nullish(),
});
const itemsSchema = z.object({
  response: z.object({ store_items: z.array(z.unknown()).default([]) }),
});
const mostPlayedSchema = z.object({
  response: z.object({ ranks: z.array(z.object({ appid: z.number() })) }),
});
const steamUrl = z.url().refine((url) => {
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && hostname.endsWith('.steamstatic.com');
});
const detailsSchema = z.object({
  short_description: z.string().nullish(),
  genres: z.array(z.object({ description: z.string() })).nullish(),
  developers: z.array(z.string()).nullish(),
  metacritic: z.object({ score: z.number() }).nullish(),
  ratings: z
    .object({ pegi: z.object({ rating: z.string() }).nullish() })
    .nullish(),
  screenshots: z
    .array(z.object({ path_thumbnail: steamUrl, path_full: steamUrl }))
    .nullish(),
  movies: z
    .array(z.object({ thumbnail: steamUrl, hls_h264: steamUrl.nullish() }))
    .nullish(),
});

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Steam failed with HTTP ${response.status}.`);
  }
  return response.json();
}

/** Steam sends some texts with HTML entities, and names with trademarks. */
function cleanText(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[™®©]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toGameItem(value: unknown): GameItem | null {
  const parsed = itemSchema.safeParse(value);
  if (!parsed.success) {
    return null;
  }
  const item = parsed.data;
  const isHidden = item.content_descriptorids?.some((id) =>
    HIDDEN_DESCRIPTORS.includes(id),
  );
  if (item.type !== GAME_TYPE || isHidden) {
    return null;
  }
  const released = item.release?.steam_release_date;
  const file = item.assets.library_capsule_2x ?? item.assets.library_capsule;
  return {
    id: String(item.appid),
    title: cleanText(item.name),
    coverUrl:
      ASSETS_URL + item.assets.asset_url_format.replace('${FILENAME}', file),
    studio: item.basic_info?.developers?.[0]?.name ?? null,
    releaseYear: released ? new Date(released * 1000).getUTCFullYear() : null,
    positiveShare: item.reviews?.summary_filtered?.percent_positive ?? null,
    genres: toGameGenres(item.tagids ?? []),
  };
}

async function fetchRawItems(url: string, input: object): Promise<unknown[]> {
  const query = encodeURIComponent(
    JSON.stringify({ ...ITEM_OPTIONS, ...input }),
  );
  const { response } = itemsSchema.parse(
    await fetchJson(`${url}?input_json=${query}`),
  );
  return response.store_items;
}

async function fetchItems(url: string, input: object): Promise<GameItem[]> {
  const items = await fetchRawItems(url, input);
  return items.map(toGameItem).filter((game) => game !== null);
}

/** In the order asked for, without the ones that Steam does not show. */
export async function fetchGames(ids: readonly number[]): Promise<GameItem[]> {
  const items = await fetchItems(ITEMS_URL, {
    ids: ids.map((appid) => ({ appid })),
  });
  const games = new Map(items.map((game) => [game.id, game]));
  return ids
    .map((id) => games.get(String(id)))
    .filter((game) => game !== undefined);
}

/** Only games: no soundtracks, extra content or software. */
export async function fetchGameSearch(query: string): Promise<GameItem[]> {
  return fetchItems(SEARCH_URL, {
    search_term: query,
    max_results: MAX_FOUND,
    filters: { type_filters: { include_games: true } },
  });
}

/** Released since `since` and already with many reviews, newest first. */
export function selectRecentGames(
  values: readonly unknown[],
  since: Date,
  minReviews: number,
): GameItem[] {
  return values
    .flatMap((value) => {
      const game = toGameItem(value);
      const parsed = itemSchema.safeParse(value);
      if (!game || !parsed.success) {
        return [];
      }
      const {
        content_descriptorids: descriptors,
        release,
        reviews,
      } = parsed.data;
      const releasedAt = (release?.steam_release_date ?? 0) * 1000;
      const reviewCount = reviews?.summary_filtered?.review_count ?? 0;
      return releasedAt >= since.getTime() &&
        reviewCount >= minReviews &&
        !descriptors?.includes(NUDITY_DESCRIPTOR)
        ? [{ game, releasedAt }]
        : [];
    })
    .sort((a, b) => b.releasedAt - a.releasedAt)
    .map(({ game }) => game);
}

/** Steam's own list of new releases has everything: popularity sorts it out. */
export async function fetchRecentGames(
  since: Date,
  minReviews: number,
): Promise<GameItem[]> {
  const values = await fetchRawItems(QUERY_URL, {
    query: {
      start: 0,
      count: POPULAR_POOL,
      sort: BY_POPULARITY,
      filters: {
        released_only: true,
        type_filters: { include_games: true },
      },
    },
  });
  return selectRecentGames(values, since, minReviews);
}

/** Wide picture and short summary, for the banner. */
export async function fetchGameBanners(
  ids: readonly number[],
  locale: 'pt' | 'en',
): Promise<Map<string, { backdropUrl: string; summary: string }>> {
  const values = await fetchRawItems(ITEMS_URL, {
    ids: ids.map((appid) => ({ appid })),
    context: {
      ...ITEM_OPTIONS.context,
      language: locale === 'pt' ? 'portuguese' : 'english',
    },
  });
  return new Map(
    values.flatMap((value) => {
      const parsed = itemSchema.safeParse(value);
      if (!parsed.success) {
        return [];
      }
      const { appid, assets, basic_info: info } = parsed.data;
      const file = assets.library_hero_2x ?? assets.library_hero;
      const summary = cleanText(info?.short_description ?? '');
      return file && summary
        ? [
            [
              String(appid),
              {
                backdropUrl:
                  ASSETS_URL +
                  assets.asset_url_format.replace('${FILENAME}', file),
                summary,
              },
            ] as const,
          ]
        : [];
    }),
  );
}

export async function fetchMostPlayedIds(): Promise<number[]> {
  const { response } = mostPlayedSchema.parse(await fetchJson(MOST_PLAYED_URL));
  return response.ranks.map((rank) => rank.appid);
}

export function toGameDetails(value: unknown): GameDetails {
  const data = detailsSchema.parse(value);
  const movie = data.movies?.find((candidate) => candidate.hls_h264);
  return {
    summary: data.short_description ? cleanText(data.short_description) : null,
    genres: (data.genres ?? []).slice(0, 3).map((genre) => genre.description),
    studio: data.developers?.[0] ?? null,
    metacritic: data.metacritic?.score ?? null,
    pegi: data.ratings?.pegi?.rating ?? null,
    trailer: movie?.hls_h264
      ? { url: movie.hls_h264, thumbnailUrl: movie.thumbnail }
      : null,
    images: (data.screenshots ?? []).slice(0, MAX_IMAGES).map((image) => ({
      thumbnailUrl: image.path_thumbnail,
      url: image.path_full,
    })),
  };
}

/** Null when the game does not exist. */
export async function fetchGameDetails(
  id: string,
  locale: 'pt' | 'en',
): Promise<GameDetails | null> {
  const language = locale === 'pt' ? 'portuguese' : 'english';
  const body = z
    .record(z.string(), z.object({ success: z.boolean(), data: z.unknown() }))
    .parse(await fetchJson(`${DETAILS_URL}?appids=${id}&l=${language}&cc=pt`));
  const entry = body[id];
  return entry?.success ? toGameDetails(entry.data) : null;
}
