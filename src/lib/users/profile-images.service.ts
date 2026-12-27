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

/** Choosing a preset, or no image, also deletes the uploaded photo. */
export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput,
) {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(users)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        name: users.name,
        username: users.username,
        avatarUrl: users.avatarUrl,
        coverUrl: users.coverUrl,
        coverPosition: users.coverPosition,
        bio: users.bio,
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
