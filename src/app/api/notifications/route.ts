import type { NextRequest } from 'next/server';
import { jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import { countFriendRequests } from '@/lib/users/friends.service';
import { countUnreadMessages } from '@/lib/users/messages.service';
import type { NotificationCountsDTO } from '@/types/media';

export async function GET(request: NextRequest) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return jsonError(401, 'UNAUTHORIZED', 'Autenticação necessária.');
  }

  try {
    const [unreadMessages, friendRequests] = await Promise.all([
      countUnreadMessages(session.user.id),
      countFriendRequests(session.user.id),
    ]);
    const counts: NotificationCountsDTO = { unreadMessages, friendRequests };
    return jsonOk(counts, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error(
      '[GET /api/notifications] Unexpected error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao contar os avisos.',
    );
  }
}
