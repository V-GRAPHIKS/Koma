import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  checkRateLimit,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import { reportUser } from '@/lib/support/support.service';
import { SelfFriendshipError } from '@/lib/users/friends.service';
import { UserNotFoundError } from '@/lib/users/profile.service';
import type { UserRouteContext } from '@/lib/users/relationship-route';
import { reportSchema } from '@/lib/validation/support';
import { usernameParamSchema } from '@/lib/validation/users';

export async function POST(request: NextRequest, context: UserRouteContext) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return jsonError(401, 'UNAUTHORIZED', 'Autenticação necessária.');
  }

  const username = usernameParamSchema.safeParse(
    (await context.params).username,
  );
  if (!username.success) {
    return jsonError(400, 'VALIDATION_ERROR', 'Username inválido.');
  }

  const parsed = reportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Denúncia inválida.',
      formatZodError(parsed.error),
    );
  }

  const rateLimit = checkRateLimit(
    `reports:${session.user.id}`,
    RATE_LIMIT_PRESETS.support,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  try {
    await reportUser(session.user, username.data, parsed.data);
    return jsonOk({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return jsonError(404, 'NOT_FOUND', error.message);
    }
    if (error instanceof SelfFriendshipError) {
      return jsonError(400, 'VALIDATION_ERROR', error.message);
    }

    // Only the name: a database error message could quote the private text.
    console.error(
      '[POST /api/reports/[username]] Unexpected error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao enviar a denúncia.',
    );
  }
}
