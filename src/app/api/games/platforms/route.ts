import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getGamePlatforms } from '@/lib/games/featured-games';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';

const requestSchema = z.object({
  /** IGDB ids, separated by commas. */
  ids: z.string().regex(/^[1-9]\d{0,9}(,[1-9]\d{0,9}){0,99}$/),
});

const CACHE_CONTROL_OK =
  'public, s-maxage=86400, stale-while-revalidate=604800';

/** Where each game first came out, for the cases of the library. */
export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(
    `game-platforms:${getClientIp(request.headers)}`,
    RATE_LIMIT_PRESETS.search,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const parsed = requestSchema.safeParse({
    ids: request.nextUrl.searchParams.get('ids'),
  });
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Pedido de plataformas inválido.',
      formatZodError(parsed.error),
    );
  }

  try {
    const platforms = await getGamePlatforms(parsed.data.ids.split(','));
    return jsonOk(
      { platforms },
      { status: 200, headers: { 'Cache-Control': CACHE_CONTROL_OK } },
    );
  } catch (error) {
    console.error(
      '[GET /api/games/platforms] Upstream error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      502,
      'UPSTREAM_ERROR',
      'Não foi possível obter as plataformas.',
    );
  }
}
