'use client';

import type { ImageProps } from 'next/image';
import { useState } from 'react';
import { MediaImage } from './media-image';
import { NoCover } from './no-cover';

/** A poster, or a picture of ours when there is none or it no longer loads. */
export function PosterImage({
  src,
  alt,
  seed,
  ...props
}: Omit<ImageProps, 'src' | 'onError'> & {
  src: string | null;
  /** The id of the title: picks the picture that stands for its cover. */
  seed: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return <NoCover seed={seed} />;
  }

  return (
    <MediaImage
      {...props}
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
    />
  );
}
