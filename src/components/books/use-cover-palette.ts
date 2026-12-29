'use client';

import { getImageProps } from 'next/image';
import { useEffect, useState } from 'react';
import {
  extractCoverPalette,
  type CoverPalette,
} from '@/lib/books/cover-palette';
import { isDirectImage } from '@/lib/media-image';
import { getNoCover } from '@/lib/no-cover';

const SAMPLE_WIDTH = 48;
const SAMPLE_HEIGHT = 72;
const palettes = new Map<string, CoverPalette | null>();

/** The small one is a same-origin copy, so that its pixels can be read. */
export function getCoverUrl(posterUrl: string, width: 128 | 320): string {
  if (width === 320 && isDirectImage(posterUrl)) {
    return posterUrl;
  }
  return getImageProps({
    src: posterUrl,
    alt: '',
    width,
    height: Math.round(width * 1.5),
  }).props.src;
}

/** The colours of the picture that a book without a cover gets. */
function getPlainPalette(seed: string): CoverPalette {
  const { background, accent } = getNoCover(seed);
  return {
    background,
    ink: '#fffaf0',
    accent,
    focusX: 50,
    focusY: 60,
  };
}

async function loadPalette(posterUrl: string): Promise<CoverPalette | null> {
  const image = new window.Image();
  image.src = getCoverUrl(posterUrl, 128);
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_WIDTH;
    canvas.height = SAMPLE_HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      return null;
    }
    context.drawImage(image, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    return extractCoverPalette(
      context.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT).data,
      SAMPLE_WIDTH,
      SAMPLE_HEIGHT,
    );
  } catch {
    return null;
  }
}

/** False while it loads: it may still have one. */
export function isCoverMissing(posterUrl: string | null): boolean {
  return !posterUrl || palettes.get(posterUrl) === null;
}

/** `hasCover` turns true once the cover is known to load. */
export function useCoverPalette(
  posterUrl: string | null,
  seed: string,
): { palette: CoverPalette; hasCover: boolean } {
  const [, setLoadedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!posterUrl || palettes.get(posterUrl)) {
      return;
    }
    let isCurrent = true;
    void loadPalette(posterUrl).then((palette) => {
      palettes.set(posterUrl, palette);
      if (isCurrent) {
        setLoadedUrl(posterUrl);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [posterUrl]);

  const palette = posterUrl ? palettes.get(posterUrl) : null;
  return {
    palette: palette ?? getPlainPalette(seed),
    hasCover: Boolean(palette),
  };
}
