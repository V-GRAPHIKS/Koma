import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  checkRateLimit,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import {
  addFriend,
  removeFriend,
  SelfFriendshipError,
} from '@/lib/users/friends.service';
import { UserNotFoundError } from '@/lib/users/profile.service';
import { usernameParamSchema } from '@/lib/validation/users';
import type { FriendshipStatus } from '@/types/media';

interface RouteContext {
  params: Promise<{ username: string }>;
}

async function handleMutation(
  request: NextRequest,
  context: RouteContext,
  mutate: (viewerId: string, username: string) => Promise<FriendshipStatus>,
) {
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

  const parsed = usernameParamSchema.safeParse((await context.params).username);
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Username inválido.',
      formatZodError(parsed.error),
    );
  }

  try {
    const status = await mutate(session.user.id, parsed.data);
    return jsonOk(
      { status },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return jsonError(404, 'NOT_FOUND', error.message);
    }
    if (error instanceof SelfFriendshipError) {
      return jsonError(400, 'VALIDATION_ERROR', error.message);
    }

    console.error(
      `[${request.method} /api/friends/[username]] Unexpected error:`,
      error instanceof Error ? error.message : 'Unknown error',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao atualizar a amizade.',
    );
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleMutation(request, context, addFriend);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleMutation(request, context, removeFriend);
}
