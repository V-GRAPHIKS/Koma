import { z } from 'zod';
import {
  PROFILE_IMAGE_PRESETS,
  type ProfileImageKind,
} from '@/lib/profile-images';
import { usernameParamSchema } from '@/lib/validation/users';

const profileNameSchema = z
  .string({
    error: 'O nome deve ser uma string válida.',
  })
  .trim()
  .min(1, 'O nome não pode estar vazio.')
  .max(80, 'O nome não pode exceder 80 caracteres.');

/** Uploaded photos have their own endpoint: here only presets, or none. */
function presetImageSchema(kind: ProfileImageKind) {
  return z.union([z.enum(PROFILE_IMAGE_PRESETS[kind]), z.null()], {
    error: 'Escolhe uma das imagens disponíveis.',
  });
}

const bioStringSchema = z
  .string({
    error: 'A biografia deve ser uma string válida.',
  })
  .trim()
  .max(160, 'A biografia não pode exceder 160 caracteres.')
  .transform((value) => (value.length === 0 ? null : value));

export const updateProfileSchema = z
  .object({
    name: profileNameSchema.optional(),
    username: usernameParamSchema.optional(),
    isPrivate: z.boolean().optional(),
    avatarUrl: presetImageSchema('avatar').optional(),
    coverUrl: presetImageSchema('cover').optional(),
    coverPosition: z.int().min(0).max(100).optional(),
    bio: z.union([bioStringSchema, z.null()]).optional(),
  })
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    { error: 'Pelo menos um campo do perfil deve ser fornecido.' },
  );

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
