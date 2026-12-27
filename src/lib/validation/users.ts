import { z } from 'zod';
import {
  listEntriesQuerySchema,
  type ListEntriesQueryInput,
} from './entries';

const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;

export const usernameParamSchema = z
  .string({
    error: 'O parâmetro "username" é obrigatório.',
  })
  .trim()
  .min(3, 'O username deve ter pelo menos 3 caracteres.')
  .max(30, 'O username não pode exceder 30 caracteres.')
  .regex(
    USERNAME_REGEX,
    'O username só pode conter letras, números, "_" ou "-".',
  );

export const userSearchQuerySchema = z.object({
  q: z
    .string({
      error: 'O parâmetro "q" é obrigatório.',
    })
    .trim()
    .transform((value) => value.replace(/^@/, ''))
    .pipe(
      z
        .string()
        .min(2, 'O parâmetro "q" deve ter pelo menos 2 caracteres.')
        .max(100, 'O parâmetro "q" não pode exceder 100 caracteres.'),
    ),
});

export const publicProfileQuerySchema = listEntriesQuerySchema;

export type UsernameParamInput = z.infer<typeof usernameParamSchema>;
export type PublicProfileQueryInput = ListEntriesQueryInput;
