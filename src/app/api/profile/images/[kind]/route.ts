import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonError, jsonOk } from '@/lib/api-response';
import { getSessionFromHeaders } from '@/lib/auth';
import {
  MAX_PROFILE_IMAGE_BYTES,
  PROFILE_IMAGE_KINDS,
} from '@/lib/profile-images';
import {
  checkRateLimit,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import { saveProfileImage } from '@/lib/users/profile-images.service';

interface RouteContext {
  params: Promise<{ kind: string }>;
}

const kindSchema = z.enum(PROFILE_IMAGE_KINDS);

function isJpeg(data: Buffer): boolean {
  return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
}

/** The body is the JPEG itself, already shrunk by the browser. */
export async function PUT(request: NextRequest, context: RouteContext) {
  const session = await getSessionFromHeaders(request.headers);
  if (!session) {
    return jsonError(401, 'UNAUTHORIZED', 'Autenticação necessária.');
  }

  const rateLimit = checkRateLimit(
    `profile-images:${session.user.id}`,
    RATE_LIMIT_PRESETS.uploads,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const kind = kindSchema.safeParse((await context.params).kind);
  if (!kind.success) {
    return jsonError(404, 'NOT_FOUND', 'Tipo de imagem desconhecido.');
  }

  if (
    Number(request.headers.get('content-length')) > MAX_PROFILE_IMAGE_BYTES
  ) {
    return jsonError(400, 'VALIDATION_ERROR', 'A imagem é demasiado grande.');
  }

  try {
    const data = Buffer.from(await request.arrayBuffer());
    if (data.length > MAX_PROFILE_IMAGE_BYTES) {
      return jsonError(400, 'VALIDATION_ERROR', 'A imagem é demasiado grande.');
    }
    if (!isJpeg(data)) {
      return jsonError(400, 'VALIDATION_ERROR', 'A imagem não é válida.');
    }

    const url = await saveProfileImage(session.user.id, kind.data, data);
    return jsonOk(
      { url },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error(
      '[PUT /api/profile/images/[kind]] Unexpected error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao guardar a imagem.',
    );
  }
}
