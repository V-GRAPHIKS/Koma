import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  checkRateLimit,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import {
  clearThread,
  getMessageThread,
  markThreadRead,
  NotFriendsError,
  sendMessage,
} from '@/lib/users/messages.service';
import { UserNotFoundError } from '@/lib/users/profile.service';
import {
  messageCursorSchema,
  messageIdSchema,
  sendMessageSchema,
} from '@/lib/validation/messages';
import { usernameParamSchema } from '@/lib/validation/users';

interface RouteContext {
  params: Promise<{ username: string }>;
}

const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };

/** Shared by all methods: session, username and error answers. */
async function handle(
  request: NextRequest,
  context: RouteContext,
  run: (viewerId: string, username: string) => Promise<Response>,
): Promise<Response> {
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

  try {
    return await run(session.user.id, username.data);
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return jsonError(404, 'NOT_FOUND', error.message);
    }
    if (error instanceof NotFriendsError) {
      return jsonError(403, 'FORBIDDEN', error.message);
    }

    // Only the name: a database error message could quote the private text.
    console.error(
      `[${request.method} /api/messages/[username]] Unexpected error:`,
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno nas mensagens.',
    );
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handle(request, context, async (viewerId, username) => {
    const before = messageCursorSchema.safeParse(
      request.nextUrl.searchParams.get('before') ?? undefined,
    );
    if (!before.success) {
      return jsonError(400, 'VALIDATION_ERROR', 'Cursor inválido.');
    }
    return jsonOk(
      await getMessageThread(viewerId, username, before.data),
      NO_STORE,
    );
  });
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handle(request, context, async (viewerId, username) => {
    const rateLimit = checkRateLimit(
      `messages:${viewerId}`,
      RATE_LIMIT_PRESETS.messages,
    );
    if (!rateLimit.allowed) {
      return rateLimitExceededResponse(rateLimit);
    }

    const parsed = sendMessageSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return jsonError(
        400,
        'VALIDATION_ERROR',
        'Mensagem inválida.',
        formatZodError(parsed.error),
      );
    }
    return jsonOk(await sendMessage(viewerId, username, parsed.data.body), {
      status: 201,
      ...NO_STORE,
    });
  });
}

/** Marks the conversation as read. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  return handle(request, context, async (viewerId, username) => {
    await markThreadRead(viewerId, username);
    return jsonOk({ ok: true }, NO_STORE);
  });
}

/** Clears the conversation, up to the message `through`, for the viewer only. */
export async function DELETE(request: NextRequest, context: RouteContext) {
  return handle(request, context, async (viewerId, username) => {
    const through = messageIdSchema.safeParse(
      request.nextUrl.searchParams.get('through'),
    );
    if (!through.success) {
      return jsonError(400, 'VALIDATION_ERROR', 'Cursor inválido.');
    }
    await clearThread(viewerId, username, through.data);
    return jsonOk({ ok: true }, NO_STORE);
  });
}
