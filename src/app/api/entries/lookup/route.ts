import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import { findUserEntryByMedia } from '@/lib/entries/entries.service';
import { mediaSnapshotSchema } from '@/lib/validation/entries';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

const lookupQuerySchema = mediaSnapshotSchema.pick({
  externalId: true,
  source: true,
  type: true,
});

/** Tells whether one title is already in the signed-in user's library. */
export async function GET(request: NextRequest) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return jsonError(401, 'UNAUTHORIZED', 'Autenticação necessária.');
  }

  const { searchParams } = request.nextUrl;
  const parsed = lookupQuerySchema.safeParse({
    externalId: searchParams.get('externalId'),
    source: searchParams.get('source'),
    type: searchParams.get('type'),
  });

  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Parâmetros de consulta inválidos.',
      formatZodError(parsed.error),
    );
  }

  try {
    const entry = await findUserEntryByMedia(session.user.id, parsed.data);
    return jsonOk({ entry }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error(
      '[GET /api/entries/lookup] Unexpected error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao consultar a biblioteca.',
    );
  }
}
