import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { formatZodError, jsonError } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import { deleteSectionEntries } from '@/lib/entries/entries.service';
import { LIBRARY_SECTIONS } from '@/lib/entries/library-sections';
import {
  checkRateLimit,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';

const requestSchema = z.object({ section: z.enum(LIBRARY_SECTIONS) });

/**
 * Empties one section of the signed-in user's library, which has to be named:
 * without it nothing is deleted. It has an address of its own so that a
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

  const parsed = requestSchema.safeParse({
    section: request.nextUrl.searchParams.get('section'),
  });
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Indica a secção da biblioteca a limpar.',
      formatZodError(parsed.error),
    );
  }

  try {
    await deleteSectionEntries(session.user.id, parsed.data.section);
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
