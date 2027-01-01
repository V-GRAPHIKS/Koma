import { z } from 'zod';

export const MAX_MESSAGE_LENGTH = 1000;

export const sendMessageSchema = z.object({
  body: z
    .string({ error: 'A mensagem deve ser texto.' })
    // PostgreSQL cannot store NUL characters.
    .transform((value) => value.replaceAll('\u0000', '').trim())
    .pipe(
      z
        .string()
        .min(1, 'A mensagem não pode estar vazia.')
        .max(
          MAX_MESSAGE_LENGTH,
          `A mensagem não pode exceder ${MAX_MESSAGE_LENGTH} caracteres.`,
        ),
    ),
});

export const messageIdSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

/** `before`: id of the oldest message already shown. */
export const messageCursorSchema = messageIdSchema.optional();
