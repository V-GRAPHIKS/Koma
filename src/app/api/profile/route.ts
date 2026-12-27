import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import {
  updateUserProfile,
  UsernameChangeTooSoonError,
  UsernameTakenError,
} from '@/lib/users/profile-images.service';
import { updateProfileSchema } from '@/lib/validation/profile';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

export async function PATCH(request: NextRequest) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return jsonError(401, 'UNAUTHORIZED', 'Autenticação necessária.');
  }

  const rateLimit = checkRateLimit(
    `mutations:${session.user.id || getClientIp(request.headers)}`,
    RATE_LIMIT_PRESETS.mutations,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, 'VALIDATION_ERROR', 'Corpo JSON inválido.');
  }

  const parsed = updateProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Dados de perfil inválidos.',
      formatZodError(parsed.error),
    );
  }

  try {
    const updated = await updateUserProfile(session.user.id, parsed.data);

    if (!updated) {
      return jsonError(404, 'NOT_FOUND', 'Utilizador não encontrado.');
    }

    return jsonOk(updated, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    if (error instanceof UsernameTakenError) {
      return jsonError(409, 'CONFLICT', error.message);
    }
    if (error instanceof UsernameChangeTooSoonError) {
      return jsonError(403, 'FORBIDDEN', error.message, {
        availableAt: [error.availableAt.toISOString()],
      });
    }

    console.error(
      '[PATCH /api/profile] Unexpected error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao atualizar o perfil.',
    );
  }
}
