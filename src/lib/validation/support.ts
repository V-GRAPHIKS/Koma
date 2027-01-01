import { z } from 'zod';
import { REPORT_REASONS } from '@/lib/report-reasons';

export const MAX_REPORT_DETAILS_LENGTH = 1000;
export const MAX_SUPPORT_MESSAGE_LENGTH = 2000;

/** PostgreSQL cannot store NUL characters. */
function cleanText(value: string): string {
  return value.replaceAll('\u0000', '').trim();
}

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS, { error: 'Escolhe um motivo válido.' }),
  details: z
    .string()
    .transform(cleanText)
    .pipe(z.string().max(MAX_REPORT_DETAILS_LENGTH))
    .optional(),
});

export const supportMessageSchema = z.object({
  email: z
    .string({ error: 'O email é obrigatório.' })
    .trim()
    .max(254)
    .pipe(z.email('Email inválido.')),
  message: z
    .string({ error: 'A mensagem é obrigatória.' })
    .transform(cleanText)
    .pipe(
      z
        .string()
        .min(10, 'A mensagem deve ter pelo menos 10 caracteres.')
        .max(MAX_SUPPORT_MESSAGE_LENGTH),
    ),
});

export type ReportInput = z.infer<typeof reportSchema>;
export type SupportMessageInput = z.infer<typeof supportMessageSchema>;
