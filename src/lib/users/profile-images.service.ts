import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { profileImages, users } from '@/db/schema';
import { uploadedImageUrl, type ProfileImageKind } from '@/lib/profile-images';
import type { UpdateProfileInput } from '@/lib/validation/profile';

export async function findProfileImage(id: string): Promise<Buffer | null> {
  const [row] = await db
    .select({ data: profileImages.data })
    .from(profileImages)
    .where(eq(profileImages.id, id))
    .limit(1);

  return row?.data ?? null;
}

/**
 * Stores the photo and puts it on the profile, replacing the previous one.
 * Every upload gets a new id, so a cached address never shows an old photo.
 */
export async function saveProfileImage(
  userId: string,
  kind: ProfileImageKind,
  data: Buffer,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(profileImages)
      .values({ userId, kind, data })
      .onConflictDoUpdate({
        target: [profileImages.userId, profileImages.kind],
        set: { id: sql`gen_random_uuid()`, data },
      })
      .returning({ id: profileImages.id });

    if (!row) {
      throw new Error('Profile image was not stored.');
    }

    const url = uploadedImageUrl(row.id);
    await tx
      .update(users)
      .set(kind === 'avatar' ? { avatarUrl: url } : { coverUrl: url })
      .where(eq(users.id, userId));

    return url;
  });
}

const USERNAME_CHANGE_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000;

export class UsernameTakenError extends Error {
  constructor() {
    super('Este username já está em uso.');
    this.name = 'UsernameTakenError';
  }
}

export class UsernameChangeTooSoonError extends Error {
  constructor(readonly availableAt: Date) {
    super('O username só pode ser alterado uma vez a cada 30 dias.');
    this.name = 'UsernameChangeTooSoonError';
  }
}

function isUniqueViolation(error: unknown): boolean {
  const cause = error instanceof Error ? error.cause : undefined;
  return [error, cause].some(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      'code' in item &&
      item.code === '23505',
  );
}

/** Choosing a preset, or no image, also deletes the uploaded photo. */
export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput,
) {
  return db.transaction(async (tx) => {
    const now = new Date();
    let usernameChangedAt: Date | undefined;

    if (input.username !== undefined) {
      // Locked, so two requests at once cannot both pass the time limit.
      const [current] = await tx
        .select({
          username: users.username,
          changedAt: users.usernameChangedAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .for('update');

      if (current && current.username !== input.username) {
        const availableAt =
          (current.changedAt?.getTime() ?? 0) + USERNAME_CHANGE_INTERVAL_MS;
        if (current.changedAt && availableAt > now.getTime()) {
          throw new UsernameChangeTooSoonError(new Date(availableAt));
        }
        usernameChangedAt = now;
      }
    }

    const [updated] = await tx
      .update(users)
      .set({ ...input, usernameChangedAt, updatedAt: now })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        name: users.name,
        username: users.username,
        avatarUrl: users.avatarUrl,
        coverUrl: users.coverUrl,
        coverPosition: users.coverPosition,
        bio: users.bio,
        isPrivate: users.isPrivate,
      })
      .catch((error: unknown) => {
        // The username is the only unique column that can change here.
        throw isUniqueViolation(error) ? new UsernameTakenError() : error;
      });

    if (!updated) {
      return null;
    }

    const replacedKinds: ProfileImageKind[] = [];
    if (input.avatarUrl !== undefined) {
      replacedKinds.push('avatar');
    }
    if (input.coverUrl !== undefined) {
      replacedKinds.push('cover');
    }
    for (const kind of replacedKinds) {
      await tx
        .delete(profileImages)
        .where(
          and(eq(profileImages.userId, userId), eq(profileImages.kind, kind)),
        );
    }

    return updated;
  });
}
