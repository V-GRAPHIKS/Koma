import {
  MAX_PROFILE_IMAGE_BYTES,
  type ProfileImageKind,
} from '@/lib/profile-images';

const AVATAR_SIZE = 512;
const COVER_MAX_SIDE = 1920;
const JPEG_QUALITIES = [0.86, 0.7, 0.5];

export const PROFILE_IMAGE_ACCEPT = 'image/jpeg,image/png';

/**
 * Turns the chosen file into a small JPEG: square for the avatar, whole for the
 * cover. Redrawing it also drops metadata such as where the photo was taken.
 */
export async function prepareProfileImage(
  file: File,
  kind: ProfileImageKind,
): Promise<Blob> {
  if (!PROFILE_IMAGE_ACCEPT.split(',').includes(file.type)) {
    throw new Error('Unsupported image type.');
  }

  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const source =
      kind === 'avatar'
        ? { width: side, height: side }
        : { width: bitmap.width, height: bitmap.height };
    const scale = Math.min(
      1,
      (kind === 'avatar' ? AVATAR_SIZE : COVER_MAX_SIDE) /
        Math.max(source.width, source.height),
    );

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas is not available.');
    }

    // JPEG has no transparency: transparent PNGs get the app's dark background.
    context.fillStyle = '#15151c';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      bitmap,
      (bitmap.width - source.width) / 2,
      (bitmap.height - source.height) / 2,
      source.width,
      source.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    for (const quality of JPEG_QUALITIES) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality),
      );
      if (blob && blob.size <= MAX_PROFILE_IMAGE_BYTES) {
        return blob;
      }
    }
    throw new Error('Image is still too large.');
  } finally {
    bitmap.close();
  }
}
