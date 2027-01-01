import { cacheLife } from 'next/cache';
import { TmdbAdapter } from '@/lib/adapters/tmdb.adapter';
import type { Locale } from '@/lib/i18n/types';
import type { TvSeasonsResponse } from '@/types/media';

const tmdbAdapter = new TmdbAdapter();

export async function getCachedTmdbTvSeasons(
  externalId: string,
  locale: Locale,
): Promise<TvSeasonsResponse | null> {
  'use cache';
  cacheLife('days');

  return tmdbAdapter.getTvSeasons(externalId, locale);
}
