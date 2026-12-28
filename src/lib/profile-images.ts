/** Shared by the browser and the server: keep it free of server-only imports. */

export const PROFILE_IMAGE_KINDS = ['avatar', 'cover'] as const;
export type ProfileImageKind = (typeof PROFILE_IMAGE_KINDS)[number];

const PRESET_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** Ready-made images, served from `public/`. */
export const PROFILE_IMAGE_PRESETS: Record<
  ProfileImageKind,
  readonly string[]
> = {
  avatar: PRESET_NUMBERS.map((number) => `/avatars/${number}.svg`),
  cover: PRESET_NUMBERS.map((number) => `/covers/${number}.svg`),
};

/** Uploads are shrunk to JPEG in the browser, well below this. */
export const MAX_PROFILE_IMAGE_BYTES = 1_500_000;

const UPLOADED_IMAGE_PREFIX = '/api/images/';

export function uploadedImageUrl(imageId: string): string {
  return `${UPLOADED_IMAGE_PREFIX}${imageId}`;
}

export function isUploadedImageUrl(url: string | null): boolean {
  return url !== null && url.startsWith(UPLOADED_IMAGE_PREFIX);
}

/** Every preset is equally likely. */
export function randomPreset(kind: ProfileImageKind): string {
  const presets = PROFILE_IMAGE_PRESETS[kind];
  return presets[Math.floor(Math.random() * presets.length)] ?? presets[0];
}
