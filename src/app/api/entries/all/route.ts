import { NextResponse, type NextRequest } from 'next/server';
import { jsonError } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import { deleteAllUserEntries } from '@/lib/entries/entries.service';
import {
  checkRateLimit,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';

/**
 * Empties the signed-in user's library. It has an address of its own so that a
 * request for one title, sent without its id, can never end up here.
 */
export async function DELETE(request: NextRequest) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return jsonError(401, 'UNAUTHORIZED', 'Autenticação necessária.');
  }

  const rateLimit = checkRateLimit(
    `mutations:${session.user.id}`,
    RATE_LIMIT_PRESETS.mutations,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  try {
    await deleteAllUserEntries(session.user.id);
    return new NextResponse(null, {
      status: 204,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error(
      '[DELETE /api/entries/all] Unexpected error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao limpar a biblioteca.',
    );
  }
}
