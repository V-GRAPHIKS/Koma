import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { MAX_TITLES } from '@/lib/media/titles';
import { getTitles } from '@/lib/media/titles.service';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';

const refSchema = z
  .string()
  .regex(/^(tmdb:(movie|tv|anime)|openlibrary:book):[1-9]\d{0,11}$/)
  .transform((ref) => {
    const [source, type, externalId] = ref.split(':');
    return {
      source: source as 'tmdb' | 'openlibrary',
      type: type as 'movie' | 'tv' | 'anime' | 'book',
      externalId,
    };
  });
const requestSchema = z.object({
  lang: z.enum(['pt', 'en']),
  /** As given by `getTitleKey`, separated by commas. */
  ids: z
    .string()
    .transform((ids) => ids.split(','))
    .pipe(z.array(refSchema).max(MAX_TITLES)),
});

const CACHE_CONTROL_OK =
  'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

/** Titles in the language of the site, for the ones that have it. */
export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(
    `media-titles:${getClientIp(request.headers)}`,
    RATE_LIMIT_PRESETS.search,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const parsed = requestSchema.safeParse({
    lang: request.nextUrl.searchParams.get('lang'),
    ids: request.nextUrl.searchParams.get('ids'),
  });
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Pedido de títulos inválido.',
      formatZodError(parsed.error),
    );
  }

  const { titles, hasFailed } = await getTitles(
    parsed.data.ids,
    parsed.data.lang,
  );
  return jsonOk(
    { titles },
    {
      status: 200,
      headers: { 'Cache-Control': hasFailed ? 'no-store' : CACHE_CONTROL_OK },
    },
  );
}
