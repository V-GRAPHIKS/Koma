import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getGameDetails } from '@/lib/games/featured-games';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';

const requestSchema = z.object({
  id: z.string().regex(/^[1-9]\d{0,9}$/),
  lang: z.enum(['pt', 'en']).default('pt'),
  source: z.enum(['igdb', 'steam']).default('igdb'),
});

const CACHE_CONTROL_OK =
  'public, s-maxage=86400, stale-while-revalidate=604800';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const rateLimit = checkRateLimit(
    `game-details:${getClientIp(request.headers)}`,
    RATE_LIMIT_PRESETS.search,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const parsed = requestSchema.safeParse({
    id: (await context.params).id,
    lang: request.nextUrl.searchParams.get('lang') ?? undefined,
    source: request.nextUrl.searchParams.get('source') ?? undefined,
  });
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Pedido de jogo inválido.',
      formatZodError(parsed.error),
    );
  }

  try {
    const details = await getGameDetails(
      parsed.data.id,
      parsed.data.source,
      parsed.data.lang,
    );
    if (!details) {
      return jsonError(404, 'NOT_FOUND', 'Jogo não encontrado.');
    }
    return jsonOk(details, {
      status: 200,
      headers: { 'Cache-Control': CACHE_CONTROL_OK },
    });
  } catch (error) {
    console.error(
      '[GET /api/games/[id]] Upstream error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      502,
      'UPSTREAM_ERROR',
      'Não foi possível obter os detalhes deste jogo.',
    );
  }
}
