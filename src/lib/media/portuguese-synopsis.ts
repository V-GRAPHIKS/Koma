import { z } from 'zod';
import {
  applyTmdbAuth,
  buildSignal,
  extractReleaseYear,
  TMDB_API_BASE_URL,
} from '@/lib/adapters/tmdb.adapter';

const ANIMATION_GENRE_ID = 16;
const MIN_PREFIX_LENGTH = 3;

const optionalText = z.string().nullable().optional();

const translationsSchema = z.object({
  translations: z
    .array(
      z.object({
        iso_639_1: optionalText,
        iso_3166_1: optionalText,
        data: z.object({ overview: optionalText }).nullable().optional(),
      }),
    )
    .optional(),
});

const searchSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number().int(),
        name: optionalText,
        original_name: optionalText,
        title: optionalText,
        original_title: optionalText,
        overview: optionalText,
        backdrop_path: optionalText,
        first_air_date: optionalText,
        release_date: optionalText,
        genre_ids: z.array(z.number().int()).nullable().optional(),
      }),
    )
    .optional(),
});

type SearchResult = NonNullable<z.infer<typeof searchSchema>['results']>[number];

export interface AnimeReference {
  titles: readonly (string | null | undefined)[];
  year: number | null;
  isMovie: boolean;
}

async function fetchTmdbJson(
  path: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<unknown> {
  const url = new URL(`${TMDB_API_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!applyTmdbAuth(url, headers)) {
    return null;
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers,
    signal: buildSignal(signal),
  });
  return response.ok ? response.json() : null;
}

/** Portuguese synopsis of a TMDB title, preferring pt-PT over pt-BR. */
export async function fetchPortugueseSynopsis(
  type: 'movie' | 'tv',
  tmdbId: number,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    const parsed = translationsSchema.safeParse(
      await fetchTmdbJson(`/${type}/${tmdbId}/translations`, {}, signal),
    );
    const portuguese = (parsed.data?.translations ?? []).filter(
      (item) => item.iso_639_1 === 'pt' && item.data?.overview?.trim(),
    );
    const best =
      portuguese.find((item) => item.iso_3166_1 === 'PT') ?? portuguese[0];
    return best?.data?.overview?.trim() || null;
  } catch {
    return null;
  }
}

const YEAR_SUFFIX = /\s*\(\d{4}\)$/;
const SEASON_SUFFIX =
  /\s*(?:第\s*\d+\s*期.*|シーズン\s*\d+.*|\d+(?:st|nd|rd|th) season.*|season \d+.*|(?:the )?final season.*|(?:part|cour) \d+|(?<![a-z])(?:ii|iii|iv))$/;

/** Sequels are separate AniList entries but seasons of one show on TMDB. */
function parseTitle(value: string) {
  const full = value.normalize('NFKC').toLowerCase().trim();
  const withoutYear = full.replace(YEAR_SUFFIX, '');
  const base = withoutYear.replace(SEASON_SUFFIX, '').replace(/[\s:-]+$/, '');
  return base
    ? { base, isSequel: base !== withoutYear }
    : { base: full, isSequel: false };
}

function toKey(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function pickAnimeMatch(
  results: readonly SearchResult[],
  titles: readonly ReturnType<typeof parseTitle>[],
  { year, isMovie }: AnimeReference,
): SearchResult | null {
  const candidates = results
    .filter((result) => result.genre_ids?.includes(ANIMATION_GENRE_ID))
    .map((result) => ({
      result,
      year: extractReleaseYear(result.first_air_date ?? result.release_date),
      names: [
        result.original_name,
        result.name,
        result.original_title,
        result.title,
      ].flatMap((name) => (name ? [name.normalize('NFKC').toLowerCase()] : [])),
    }))
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

  const sameYear = (other: number | null) =>
    year === null || other === null || Math.abs(year - other) <= 1;
  const notLater = (other: number | null) =>
    year === null || other === null || other <= year;

  const exact = candidates.find((candidate) =>
    titles.some(
      ({ base, isSequel }) =>
        toKey(base) !== '' &&
        candidate.names.some((name) => toKey(name) === toKey(base)) &&
        (isSequel && !isMovie
          ? notLater(candidate.year)
          : sameYear(candidate.year)),
    ),
  );
  if (exact || isMovie) {
    return exact?.result ?? null;
  }

  // Named arcs ("Tokyo Revengers: War of the Three Titans Arc").
  const parent = candidates.find(
    (candidate) =>
      notLater(candidate.year) &&
      titles.some(({ base }) =>
        candidate.names.some(
          (name) =>
            name.length >= MIN_PREFIX_LENGTH &&
            base.startsWith(name) &&
            /^(?:\s*[:~-]|\s)/.test(base.slice(name.length)),
        ),
      ),
  );
  return parent?.result ?? null;
}

export interface AnimeTmdbDetails {
  synopsisPt: string | null;
  backdropPath: string | null;
}

/**
 * AniList only publishes English synopses and low wide banners, so both come
 * from the matching TMDB title. `null` when there is no confident match.
 */
export async function fetchAnimeTmdbDetails(
  anime: AnimeReference,
  signal?: AbortSignal,
): Promise<AnimeTmdbDetails | null> {
  const titles = anime.titles.flatMap((title) =>
    title?.trim() ? [parseTitle(title)] : [],
  );
  const type = anime.isMovie ? 'movie' : 'tv';

  try {
    for (const query of new Set(titles.map((title) => title.base))) {
      const parsed = searchSchema.safeParse(
        await fetchTmdbJson(
          `/search/${type}`,
          { query, language: 'pt-PT', include_adult: 'false' },
          signal,
        ),
      );
      const match = pickAnimeMatch(parsed.data?.results ?? [], titles, anime);
      if (match) {
        return {
          synopsisPt:
            match.overview?.trim() ||
            (await fetchPortugueseSynopsis(type, match.id, signal)),
          backdropPath: match.backdrop_path ?? null,
        };
      }
    }
  } catch {
    // The caller falls back to what AniList has.
  }

  return null;
}

export async function fetchAnimePortugueseSynopsis(
  anime: AnimeReference,
  signal?: AbortSignal,
): Promise<string | null> {
  return (await fetchAnimeTmdbDetails(anime, signal))?.synopsisPt ?? null;
}
