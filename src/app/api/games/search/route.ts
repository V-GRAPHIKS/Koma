import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { searchGames } from '@/lib/games/featured-games';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import { searchQuerySchema } from '@/lib/validation/search';

const CACHE_CONTROL_OK = 'public, s-maxage=3600, stale-while-revalidate=86400';

const requestSchema = searchQuerySchema.pick({ q: true });

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(
    `search:${getClientIp(request.headers)}`,
    RATE_LIMIT_PRESETS.search,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const parsed = requestSchema.safeParse({
    q: request.nextUrl.searchParams.get('q'),
  });
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Parâmetros de pesquisa inválidos.',
      formatZodError(parsed.error),
    );
  }

  try {
    return jsonOk(
      { items: await searchGames(parsed.data.q) },
      { status: 200, headers: { 'Cache-Control': CACHE_CONTROL_OK } },
    );
  } catch (error) {
    console.error(
      '[GET /api/games/search] Upstream error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      502,
      'UPSTREAM_ERROR',
      'Não foi possível pesquisar jogos.',
    );
  }
}
