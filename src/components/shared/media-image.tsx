'use client';

import Image, { type ImageProps } from 'next/image';
import {
  getTmdbImage,
  isDirectImage,
  isTmdbImage,
  toTmdbOriginal,
} from '@/lib/media-image';

/**
 * `next/image` that asks TMDB, AniList, IGDB and Steam for their own sizes. The free
 * plan of Vercel only resizes 5000 pictures a month, and stops showing new ones
 * after that.
 */
export function MediaImage(props: ImageProps) {
  const { src, alt } = props;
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
  return (
    <Image
      {...props}
      alt={alt}
      unoptimized={
        props.unoptimized || (typeof src === 'string' && isDirectImage(src))
      }
    />
  );
}
