import { z } from 'zod';
import { resolveSiteOrigin } from '@/lib/site-url';
import type { MediaDetailsDTO, UnifiedMediaItem } from '@/types/media';
import type {
  AdapterCandidateItem,
  MediaProviderAdapter,
  SearchProviderOptions,
} from './types';

const API_URL = 'https://api.mangaupdates.com/v1';
const IMAGES = 'https://cdn.mangaupdates.com/image/';
const TIMEOUT_MS = 5000;
/** Comics only: it also lists novels, art books and fan works. */
const TYPES = ['Manga', 'Manhwa', 'Manhua', 'OEL'];
const FORBIDDEN_GENRES = ['Hentai', 'Lolicon', 'Shotacon'];
/** Not suggested or found, but whoever saved one can still open it. */
const HIDDEN_GENRES = [...FORBIDDEN_GENRES, 'Adult'];

/** The best known ones, which MangaUpdates lists by their Japanese title. */
const ENGLISH_TITLES: Readonly<Record<number, string>> = {
  23393951235: 'Attack on Titan',
  36271319846: 'Demon Slayer: Kimetsu no Yaiba',
  63868402874: 'My Hero Academia',
  19001585632: 'Fullmetal Alchemist',
  66296374554: "Frieren: Beyond Journey's End",
  15124812002: 'The Apothecary Diaries',
  270105846: 'That Time I Got Reincarnated as a Slime',
  26643241978: 'Witch Hat Atelier',
  77962975056: 'Food Wars!: Shokugeki no Soma',
  4415562067: 'Blue Exorcist',
  48323372619: 'The Rising of the Shield Hero',
  20839856266: "A Bride's Story",
  31409091299: 'The Fragrant Flower Blooms with Dignity',
  19088665446: 'Delicious in Dungeon',
  21944750964: 'Goodnight Punpun',
};

const optionalText = z.string().nullish();
const seriesSchema = z.object({
  series_id: z.number().int().positive(),
  title: z.string().min(1),
  type: optionalText,
  description: optionalText,
  image: z
    .object({ url: z.object({ original: optionalText }).nullish() })
    .nullish(),
  year: optionalText,
  bayesian_rating: z.number().nullish(),
  rating_votes: z.number().nullish(),
  genres: z.array(z.object({ genre: z.string() })).nullish(),
});
const detailsSchema = seriesSchema.extend({
  latest_chapter: z.number().nullish(),
  completed: z.boolean().nullish(),
  authors: z.array(z.object({ name: z.string() })).nullish(),
});
const searchSchema = z.object({
  results: z.array(z.object({ record: z.unknown(), hit_title: optionalText })),
});
type Series = z.infer<typeof seriesSchema>;

/** They ask every app to say who it is. Only the live site does. */
function getUserAgent(): string {
  return process.env.VERCEL
    ? `Koma/1.0 (+${resolveSiteOrigin()}/support)`
    : 'manga-library-dev/1.0';
}

async function request(path: string, init: RequestInit = {}) {
  return fetch(API_URL + path, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': getUserAgent(),
    },
  });
}

/** Without the links, the notes and where to read it. */
export function cleanDescription(
  text: string | null | undefined,
): string | null {
  const cleaned = (text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/^\s*(?:\*\*)?from [^\n]{1,60}\n/i, '')
    .split(/\n\s*(?:#{2,}|\*\*[^*\n]+:?\*\*|-{3,}|_{3,}|notes?:)/i)[0]
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_]{2,}/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned || null;
}

/** "AKUTAMI Gege" as "Akutami Gege", each person once. */
function toAuthors(authors: readonly { name: string }[]): string[] {
  const names = authors.map(({ name }) =>
    name
      .trim()
      .replace(/\p{Lu}{2,}/gu, (word) => word[0] + word.slice(1).toLowerCase()),
  );
  return [...new Set(names)].filter(Boolean);
}

function isAllowed(series: Series): boolean {
  return (
    TYPES.includes(series.type ?? '') &&
    !series.genres?.some(({ genre }) => FORBIDDEN_GENRES.includes(genre))
  );
}

function toBase(series: Series) {
  const image = series.image?.url?.original;
  const year = Number.parseInt(series.year ?? '', 10);
  return {
    externalId: String(series.series_id),
    source: 'mangaupdates' as const,
    type: 'book' as const,
    title: ENGLISH_TITLES[series.series_id] ?? series.title,
    posterUrl: image?.startsWith(IMAGES) ? image : null,
    releaseYear: year >= 1000 && year <= 9999 ? year : null,
    overview: cleanDescription(series.description),
  };
}

async function searchSeries(
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<AdapterCandidateItem[]> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const response = await request('/series/search', {
    method: 'POST',
    body: JSON.stringify({
      ...body,
      type: TYPES,
      exclude_genre: HIDDEN_GENRES,
    }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    throw new Error(`MangaUpdates failed with HTTP ${response.status}.`);
  }
  const { results } = searchSchema.parse(await response.json());
  return results.flatMap(({ record, hit_title: hitTitle }) => {
    const parsed = seriesSchema.safeParse(record);
    if (!parsed.success || !isAllowed(parsed.data)) {
      return [];
    }
    const base = toBase(parsed.data);
    // Other names are how most people know it: "Attack on Titan".
    const otherTitle = [hitTitle?.trim(), parsed.data.title].find(
      (title) => title && title.toLowerCase() !== base.title.toLowerCase(),
    );
    const item: UnifiedMediaItem = {
      ...base,
      originalTitle: otherTitle ?? null,
      // Only the details have the chapters and the authors.
      totalEpisodes: null,
      author: null,
    };
    return [{ item, popularity: parsed.data.rating_votes ?? 0 }];
  });
}

/** What most people on MangaUpdates are reading. */
export async function fetchPopularManga(
  limit: number,
): Promise<UnifiedMediaItem[]> {
  const candidates = await searchSeries({
    orderby: 'list_reading',
    perpage: limit,
  });
  return candidates.slice(0, limit).map(({ item }) => item);
}

/** Null when there is no such manga. */
export async function fetchMangaDetails(
  externalId: string,
): Promise<MediaDetailsDTO | null> {
  const response = await request(`/series/${externalId}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`MangaUpdates failed with HTTP ${response.status}.`);
  }
  const series = detailsSchema.parse(await response.json());
  if (!isAllowed(series)) {
    return null;
  }
  const base = toBase(series);
  // While it is running there is no total: the last chapter keeps changing.
  const chapters = series.completed
    ? Math.floor(series.latest_chapter ?? 0)
    : 0;
  return {
    ...base,
    originalTitle: base.title === series.title ? null : series.title,
    runtimeMinutes: null,
    seasonCount: null,
    episodeCount: chapters > 0 ? chapters : null,
    score: series.bayesian_rating || null,
    voteCount: series.rating_votes ?? null,
    genres: (series.genres ?? []).map(({ genre }) => genre),
    overviewLanguage: base.overview ? 'en' : null,
    backdropUrl: null,
    trailerYoutubeId: null,
    credits: toAuthors(series.authors ?? []),
    cast: [],
    images: [],
  };
}

export class MangaUpdatesAdapter implements MediaProviderAdapter {
  readonly source = 'mangaupdates' as const;

  async search(
    options: SearchProviderOptions,
  ): Promise<AdapterCandidateItem[]> {
    if (options.type !== 'book') {
      return [];
    }
    const candidates = await searchSeries(
      { search: options.query, perpage: options.limit },
      options.signal,
    );
    return candidates.slice(0, options.limit);
  }
}
