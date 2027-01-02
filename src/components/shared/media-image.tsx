'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';
import {
  getTmdbImage,
  isDirectImage,
  isTmdbImage,
  toTmdbOriginal,
} from '@/lib/media-image';

/**
 * `next/image` that asks TMDB, IGDB and Steam for their own sizes. The free
 * plan of Vercel only resizes 5000 pictures a month, and stops showing new ones
 * after that: a picture that it does not resize loads from where it comes from.
 */
export function MediaImage(props: ImageProps) {
  const { src, alt } = props;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (typeof src === 'string' && isTmdbImage(src)) {
    return (
      <Image
        {...props}
        alt={alt}
        src={toTmdbOriginal(src)}
        loader={({ src: url, width }) => getTmdbImage(url, width)}
      />
    );
  }
  const isUnoptimized =
    props.unoptimized ||
    (typeof src === 'string' && (isDirectImage(src) || failedSrc === src));
  return (
    <Image
      {...props}
      alt={alt}
      unoptimized={isUnoptimized}
      onError={
        typeof src === 'string' && !isUnoptimized
          ? () => setFailedSrc(src)
          : props.onError
      }
    />
  );
}
