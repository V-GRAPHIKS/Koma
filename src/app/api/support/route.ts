import type { NextRequest } from 'next/server';
import { formatZodError, jsonError, jsonOk } from '@/lib/api-response';
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { canReceiveEmail } from '@/lib/support/email-domain';
import { saveSupportMessage } from '@/lib/support/support.service';
import { supportMessageSchema } from '@/lib/validation/support';

/** Open to people without an account, who may not be able to sign in. */
export async function POST(request: NextRequest) {
  const parsed = supportMessageSchema.safeParse(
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

  const clientIp = getClientIp(request.headers);
  const attempts = checkRateLimit(
    `support-attempts:${clientIp}`,
    RATE_LIMIT_PRESETS.supportAttempts,
  );
  if (!attempts.allowed) {
    return rateLimitExceededResponse(attempts);
  }

  const verification = await verifyTurnstileToken(
    request.headers.get('x-turnstile-token'),
    clientIp,
  );
  if (!verification.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Verificação de segurança Turnstile inválida ou em falta.',
    );
  }

  if (!(await canReceiveEmail(parsed.data.email))) {
    return jsonError(400, 'VALIDATION_ERROR', 'Email inválido.', {
      email: ['Este email não consegue receber mensagens.'],
    });
  }

  const rateLimit = checkRateLimit(
    `support:${clientIp}`,
    RATE_LIMIT_PRESETS.support,
  );
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  try {
    await saveSupportMessage(parsed.data);
    return jsonOk({ ok: true }, { status: 201 });
  } catch (error) {
    // Only the name: a database error message could quote the private text.
    console.error(
      '[POST /api/support] Unexpected error:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno ao enviar a mensagem.',
    );
  }
}
