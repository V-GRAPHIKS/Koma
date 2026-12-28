'use client';

import Image, { type ImageProps } from 'next/image';
import { useState, type ReactNode } from 'react';

/** A poster, or `fallback` when there is none or the source no longer has it. */
export function PosterImage({
  src,
  alt,
  fallback,
  ...props
}: Omit<ImageProps, 'src' | 'onError'> & {
  src: string | null;
  fallback: ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return fallback;
  }

  return (
    <Image {...props} src={src} alt={alt} onError={() => setFailedSrc(src)} />
  );
}
