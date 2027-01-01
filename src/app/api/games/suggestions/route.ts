import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getPlatformGames } from '@/lib/games/featured-games';
import { PLATFORM_TAGS } from '@/lib/games/platforms';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';

const CACHE_CONTROL_OK = 'public, s-maxage=3600, stale-while-revalidate=86400';

const requestSchema = z.object({ platform: z.enum(PLATFORM_TAGS) });

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(
    `game-suggestions:${getClientIp(request.headers)}`,
    RATE_LIMIT_PRESETS.search,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const parsed = requestSchema.safeParse({
    platform: request.nextUrl.searchParams.get('platform'),
  });
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Plataforma inválida.',
      formatZodError(parsed.error),
    );
  }

  try {
    return jsonOk(
      { items: await getPlatformGames(parsed.data.platform) },
      { status: 200, headers: { 'Cache-Control': CACHE_CONTROL_OK } },
    );
  } catch (error) {
    console.error(
      '[GET /api/games/suggestions] Upstream error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      502,
      'UPSTREAM_ERROR',
      'Não foi possível carregar as sugestões.',
    );
  }
}
