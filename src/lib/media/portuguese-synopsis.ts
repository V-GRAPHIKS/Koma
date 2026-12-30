import { z } from 'zod';
import {
  applyTmdbAuth,
  buildSignal,
  TMDB_API_BASE_URL,
} from '@/lib/adapters/tmdb.adapter';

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
