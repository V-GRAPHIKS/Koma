import type { ShowcaseMediaId } from '@/lib/showcase/showcase-media';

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
  { id: 'the-bear', mediaType: 'tv', tmdbId: 136315 },
  { id: 'succession', mediaType: 'tv', tmdbId: 76331 },
  { id: 'andor', mediaType: 'tv', tmdbId: 83867 },
  { id: 'arcane', mediaType: 'tv', tmdbId: 94605 },
  { id: 'the-last-of-us', mediaType: 'tv', tmdbId: 100088 },
  { id: 'frieren', mediaType: 'tv', tmdbId: 209867 },
  { id: 'apothecary', mediaType: 'tv', tmdbId: 220542 },
  { id: 'fma-brotherhood', mediaType: 'tv', tmdbId: 31911 },
  { id: 'steins-gate', mediaType: 'tv', tmdbId: 42509 },
  { id: 'attack-on-titan', mediaType: 'tv', tmdbId: 1429 },
  { id: 'vinland-saga', mediaType: 'tv', tmdbId: 88803 },
  { id: 'cowboy-bebop', mediaType: 'tv', tmdbId: 30991 },
];
