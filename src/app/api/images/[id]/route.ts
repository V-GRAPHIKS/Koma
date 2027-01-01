import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonError } from '@/lib/api-response';
import { findProfileImage } from '@/lib/users/profile-images.service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

const imageIdSchema = z.uuid();

export async function GET(_request: NextRequest, context: RouteContext) {
  const parsed = imageIdSchema.safeParse((await context.params).id);
  if (!parsed.success) {
    return jsonError(404, 'NOT_FOUND', 'Imagem não encontrada.');
  }

  try {
    const data = await findProfileImage(parsed.data);
    if (!data) {
      return jsonError(404, 'NOT_FOUND', 'Imagem não encontrada.');
    }

    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': 'image/jpeg',
        // The address changes with every upload. One day, not forever, so a
        // deleted photo also leaves the browsers that saw it.
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  } catch (error) {
    console.error(
      '[GET /api/images/[id]] Unexpected error:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao obter a imagem.',
    );
  }
}
