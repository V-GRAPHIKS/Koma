import { z } from 'zod';
import { fetchMangaDetails } from '@/lib/adapters/mangaupdates.adapter';
import { pickPortugalTitle } from '@/lib/media/titles.service';
import { fetchBookDetails } from '@/lib/adapters/openlibrary.adapter';
import {
  applyTmdbAuth,
  buildSignal as buildTmdbSignal,
  extractReleaseYear,
  TMDB_API_BASE_URL,
} from '@/lib/adapters/tmdb.adapter';
import type { Locale } from '@/lib/i18n/types';
import { getGame } from '@/lib/games/featured-games';
import type { GameSource } from '@/types/games';
import type { MediaDetailsDTO, MediaSource, MediaType } from '@/types/media';

const TMDB_IMAGE_ROOT = 'https://image.tmdb.org/t/p';
const CAST_LIMIT = 12;
const IMAGE_LIMIT = 9;
const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;

const optionalText = z.string().nullable().optional();
const optionalNumber = z.number().nullable().optional();

const namedSchema = z.object({ name: optionalText });

const tmdbDetailsSchema = z.object({
  adult: z.boolean().optional(),
  title: optionalText,
  name: optionalText,
  original_title: optionalText,
  original_name: optionalText,
  overview: optionalText,
  poster_path: optionalText,
  backdrop_path: optionalText,
  release_date: optionalText,
  first_air_date: optionalText,
  runtime: optionalNumber,
  episode_run_time: z.array(z.number()).nullable().optional(),
  last_episode_to_air: z
    .object({ runtime: optionalNumber })
    .nullable()
    .optional(),
  'season/1': z
    .object({
      episodes: z.array(z.object({ runtime: optionalNumber })).optional(),
    })
    .optional(),
  number_of_seasons: optionalNumber,
  number_of_episodes: optionalNumber,
  vote_average: optionalNumber,
  genres: z.array(namedSchema).nullable().optional(),
  created_by: z.array(namedSchema).nullable().optional(),
  production_companies: z.array(namedSchema).nullable().optional(),
  credits: z
    .object({
      cast: z
        .array(
          z.object({
            name: optionalText,
            character: optionalText,
            profile_path: optionalText,
          }),
        )
        .optional(),
      crew: z
        .array(z.object({ name: optionalText, job: optionalText }))
        .optional(),
    })
    .optional(),
  aggregate_credits: z
    .object({
      cast: z
        .array(
          z.object({
            name: optionalText,
            profile_path: optionalText,
            roles: z
              .array(z.object({ character: optionalText }))
              .nullable()
              .optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  videos: z
    .object({
      results: z
        .array(
          z.object({
            key: optionalText,
            site: optionalText,
            type: optionalText,
            official: z.boolean().optional(),
            iso_639_1: optionalText,
          }),
        )
        .optional(),
    })
    .optional(),
  images: z
    .object({
      backdrops: z.array(z.object({ file_path: optionalText })).optional(),
    })
    .optional(),
  translations: z
    .object({
      translations: z
        .array(
          z.object({
            iso_639_1: optionalText,
            iso_3166_1: optionalText,
            data: z
              .object({
                overview: optionalText,
                title: optionalText,
                name: optionalText,
              })
              .nullable()
              .optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

type TmdbDetails = z.infer<typeof tmdbDetailsSchema>;

function cleanText(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

function positive(value: number | null | undefined): number | null {
  return typeof value === 'number' && value > 0 ? value : null;
}

function compactNames(
  values: ({ name?: string | null } | null | undefined)[],
): string[] {
  const names = values
    .map((value) => cleanText(value?.name))
    .filter((name): name is string => name !== null);
  return [...new Set(names)];
}

function tmdbImage(path: string | null | undefined, size: string) {
  const trimmed = cleanText(path);
  return trimmed ? `${TMDB_IMAGE_ROOT}/${size}${trimmed}` : null;
}

function pickTmdbTrailer(raw: TmdbDetails, locale: Locale): string | null {
  const ranked = (raw.videos?.results ?? [])
    .filter(
      (video) =>
        video.site === 'YouTube' &&
        (video.type === 'Trailer' || video.type === 'Teaser') &&
        YOUTUBE_ID_PATTERN.test(video.key ?? ''),
    )
    .map((video) => ({
      key: video.key as string,
      rank:
        (video.type === 'Trailer' ? 4 : 0) +
        (video.iso_639_1 === locale ? 2 : 0) +
        (video.official ? 1 : 0),
    }))
    .sort((a, b) => b.rank - a.rank);

  return ranked[0]?.key ?? null;
}

/** TMDB often has no pt-PT synopsis: fall back to any Portuguese, then English. */
function pickTmdbOverview(
  raw: TmdbDetails,
  locale: Locale,
): Pick<MediaDetailsDTO, 'overview' | 'overviewLanguage'> {
  const primary = cleanText(raw.overview);
  if (primary) {
    return { overview: primary, overviewLanguage: locale };
  }

  const translations = raw.translations?.translations ?? [];
  const languages: Locale[] = locale === 'pt' ? ['pt', 'en'] : ['en'];

  for (const language of languages) {
    for (const translation of translations) {
      const overview = cleanText(translation.data?.overview);
      if (translation.iso_639_1 === language && overview) {
        return { overview, overviewLanguage: language };
      }
    }
  }

  return { overview: null, overviewLanguage: null };
}

/**
 * Without a title in Portugal, TMDB answers with the original one, which may
 * be in any language: the English one is what the rest of the site shows.
 */
function pickTmdbTitle(
  raw: TmdbDetails,
  type: 'movie' | 'tv',
  locale: Locale,
): string | null {
  const primary = cleanText(type === 'movie' ? raw.title : raw.name);
  if (locale === 'en') {
    return primary;
  }
  const english = raw.translations?.translations?.find(
    (item) => item.iso_639_1 === 'en' && item.iso_3166_1 === 'US',
  )?.data;
  return (
    pickPortugalTitle(raw.translations ?? {}) ??
    cleanText(english?.title ?? english?.name) ??
    primary
  );
}

/**
 * `episode_run_time` is usually empty on TMDB and the latest episode is often a
 * long finale, so prefer the median of the first season.
 */
function pickEpisodeRuntime(raw: TmdbDetails): number | null {
  const runtimes = (raw['season/1']?.episodes ?? [])
    .flatMap((episode) => positive(episode.runtime) ?? [])
    .sort((a, b) => a - b);

  return (
    runtimes[Math.floor(runtimes.length / 2)] ??
    positive(raw.episode_run_time?.[0]) ??
    positive(raw.last_episode_to_air?.runtime)
  );
}

/** An anime is a series on TMDB. */
async function fetchTmdbDetails(
  type: 'movie' | 'tv' | 'anime',
  externalId: string,
  locale: Locale,
): Promise<MediaDetailsDTO | null> {
  const isMovie = type === 'movie';
  const url = new URL(`${TMDB_API_BASE_URL}/${isMovie ? 'movie' : 'tv'}/${externalId}`);
  const creditsKey = isMovie ? 'credits' : 'aggregate_credits';
  url.searchParams.set('language', locale === 'pt' ? 'pt-PT' : 'en-US');
  url.searchParams.set(
    'append_to_response',
    `${creditsKey},videos,images,translations${isMovie ? '' : ',season/1'}`,
  );
  url.searchParams.set('include_image_language', 'null,en');
  url.searchParams.set('include_video_language', 'pt,en,null');

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!applyTmdbAuth(url, headers)) {
    throw new Error('TMDB credentials are not configured.');
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers,
    signal: buildTmdbSignal(),
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`TMDB request failed with HTTP ${response.status}.`);
  }

  const raw = tmdbDetailsSchema.parse(await response.json());
  const title = pickTmdbTitle(raw, isMovie ? 'movie' : 'tv', locale);
  if (!title || raw.adult) {
    return null;
  }

  const originalTitle = cleanText(
    type === 'movie' ? raw.original_title : raw.original_name,
  );

  const cast =
    type === 'movie'
      ? (raw.credits?.cast ?? []).map((person) => ({
          name: cleanText(person.name),
          character: cleanText(person.character),
          imageUrl: tmdbImage(person.profile_path, 'w185'),
        }))
      : (raw.aggregate_credits?.cast ?? []).map((person) => ({
          name: cleanText(person.name),
          character: cleanText(
            person.roles?.[0]?.character?.replace(/\s*\(voice\)/i, ''),
          ),
          imageUrl: tmdbImage(person.profile_path, 'w185'),
        }));

  return {
    externalId,
    source: 'tmdb',
    type,
    title,
    originalTitle: originalTitle === title ? null : originalTitle,
    releaseYear: extractReleaseYear(
      type === 'movie' ? raw.release_date : raw.first_air_date,
    ),
    runtimeMinutes:
      type === 'movie' ? positive(raw.runtime) : pickEpisodeRuntime(raw),
    seasonCount: isMovie ? null : positive(raw.number_of_seasons),
    episodeCount: isMovie ? null : positive(raw.number_of_episodes),
    score: positive(raw.vote_average),
    genres: compactNames(raw.genres ?? []),
    ...pickTmdbOverview(raw, locale),
    posterUrl: tmdbImage(raw.poster_path, 'w500'),
    backdropUrl: tmdbImage(raw.backdrop_path, 'w1280'),
    trailerYoutubeId: pickTmdbTrailer(raw, locale),
    credits:
      type === 'movie'
        ? compactNames(
            (raw.credits?.crew ?? []).filter(
              (member) => member.job === 'Director',
            ),
          )
        : type === 'tv'
          ? compactNames(raw.created_by ?? [])
          : // The studio comes first, then who paid for it.
            compactNames(raw.production_companies ?? []).slice(0, 2),
    cast: cast
      .flatMap((person) =>
        person.name
          ? [{ ...person, name: person.name }]
          : [],
      )
      .slice(0, CAST_LIMIT),
    images: (raw.images?.backdrops ?? [])
      .flatMap((image) => tmdbImage(image.file_path, 'w780') ?? [])
      .slice(0, IMAGE_LIMIT),
  };
}

/** Only what the library saves: an open case asks for the rest. */
async function fetchSavedGame(
  externalId: string,
  source: GameSource,
): Promise<MediaDetailsDTO | null> {
  const game = await getGame(externalId, source);
  return game
    ? {
        externalId,
        source,
        type: 'game',
        title: game.title,
        originalTitle: null,
        releaseYear: game.releaseYear,
        runtimeMinutes: null,
        seasonCount: null,
        episodeCount: null,
        score: null,
        genres: [],
        overview: null,
        overviewLanguage: null,
        posterUrl: game.coverUrl,
        backdropUrl: null,
        trailerYoutubeId: null,
        credits: game.studio ? [game.studio] : [],
        cast: [],
        images: [],
      }
    : null;
}

/**
 * Full public details of one title. Resolves to `null` when the title does not
 * exist (or is adult-only) and throws when the upstream provider fails.
 */
export async function fetchMediaDetails(
  type: MediaType,
  externalId: string,
  locale: Locale,
  source?: MediaSource,
): Promise<MediaDetailsDTO | null> {
  if (type === 'book') {
    // Both catalogues use plain numbers, so the source tells them apart.
    return source === 'mangaupdates'
      ? fetchMangaDetails(externalId)
      : fetchBookDetails(externalId, locale);
  }
  if (type === 'game') {
    return fetchSavedGame(externalId, source === 'steam' ? 'steam' : 'igdb');
  }
  return fetchTmdbDetails(type, externalId, locale);
}
