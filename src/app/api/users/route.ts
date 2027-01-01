import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import { searchPublicUsers } from '@/lib/users/profile.service';
import { userSearchQuerySchema } from '@/lib/validation/users';

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(
    `user-search:${getClientIp(request.headers)}`,
    RATE_LIMIT_PRESETS.search,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const parsed = userSearchQuerySchema.safeParse({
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
    const session = await getSessionFromHeaders(request.headers);
    const items = await searchPublicUsers(
      parsed.data.q,
      session?.user.id ?? null,
    );
    return jsonOk(
      { items },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error(
      '[GET /api/users] Unexpected error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao processar a pesquisa.',
    );
  }
}
