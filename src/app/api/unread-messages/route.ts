import type { NextRequest } from 'next/server';
import { jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import { countUnreadMessages } from '@/lib/users/messages.service';

export async function GET(request: NextRequest) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return jsonError(401, 'UNAUTHORIZED', 'Autenticação necessária.');
  }

  try {
    return jsonOk(
      { count: await countUnreadMessages(session.user.id) },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error(
      '[GET /api/unread-messages] Unexpected error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao contar as mensagens.',
    );
  }
}
