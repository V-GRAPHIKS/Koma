import type { ShowcaseMediaId } from '@/lib/showcase/showcase-media';
import type { MediaType, UnifiedMediaItem } from '@/types/media';

/** Catalog titles sourced from AniList, keyed by their AniList id. */
export const ANILIST_ID_TO_SHOWCASE_ID: Readonly<
  Record<number, ShowcaseMediaId>
> = {
  154587: 'frieren',
  161645: 'apothecary',
  5114: 'fma-brotherhood',
  9253: 'steins-gate',
  16498: 'attack-on-titan',
  101348: 'vinland-saga',
  1: 'cowboy-bebop',
  1535: 'death-note',
  113415: 'jujutsu-kaisen',
  21507: 'mob-psycho',
};

interface TmdbShowcaseTarget {
  id: ShowcaseMediaId;
  mediaType: 'movie' | 'tv';
  tmdbId: number;
}

export const TMDB_SHOWCASE_TARGETS: readonly TmdbShowcaseTarget[] = [
  { id: 'dune-2', mediaType: 'movie', tmdbId: 693134 },
  { id: 'past-lives', mediaType: 'movie', tmdbId: 666277 },
  { id: 'severance', mediaType: 'tv', tmdbId: 95396 },
  { id: 'shogun', mediaType: 'tv', tmdbId: 126308 },
  { id: 'oppenheimer', mediaType: 'movie', tmdbId: 872585 },
  { id: 'parasite', mediaType: 'movie', tmdbId: 496243 },
  { id: 'poor-things', mediaType: 'movie', tmdbId: 792307 },
  { id: 'everything-everywhere', mediaType: 'movie', tmdbId: 545611 },
  { id: 'spider-verse', mediaType: 'movie', tmdbId: 569094 },
  { id: 'anatomy-of-a-fall', mediaType: 'movie', tmdbId: 915935 },
  { id: 'perfect-days', mediaType: 'movie', tmdbId: 976893 },
  { id: 'the-batman', mediaType: 'movie', tmdbId: 414906 },
  { id: 'the-bear', mediaType: 'tv', tmdbId: 136315 },
  { id: 'succession', mediaType: 'tv', tmdbId: 76331 },
  { id: 'andor', mediaType: 'tv', tmdbId: 83867 },
  { id: 'arcane', mediaType: 'tv', tmdbId: 94605 },
  { id: 'the-last-of-us', mediaType: 'tv', tmdbId: 100088 },
  { id: 'dark', mediaType: 'tv', tmdbId: 70523 },
  { id: 'better-call-saul', mediaType: 'tv', tmdbId: 60059 },
  { id: 'chernobyl', mediaType: 'tv', tmdbId: 87108 },
];

/** The provider record behind a catalog card, as the details view expects it. */
export function toShowcaseMediaItem(card: {
  id: string;
  formatKey: MediaType;
  title: string;
  year: string;
  posterUrl: string | null;
}): UnifiedMediaItem | null {
  const tmdb = TMDB_SHOWCASE_TARGETS.find((target) => target.id === card.id);
  const anilistId = Object.entries(ANILIST_ID_TO_SHOWCASE_ID).find(
    ([, id]) => id === card.id,
  )?.[0];
  const externalId = tmdb ? String(tmdb.tmdbId) : anilistId;
  if (!externalId) {
    return null;
  }

  const releaseYear = Number.parseInt(card.year, 10);

  return {
    externalId,
    source: tmdb ? 'tmdb' : 'anilist',
    type: card.formatKey,
    title: card.title,
    originalTitle: null,
    posterUrl: card.posterUrl,
    releaseYear: Number.isFinite(releaseYear) ? releaseYear : null,
    totalEpisodes: null,
    overview: null,
  };
}
