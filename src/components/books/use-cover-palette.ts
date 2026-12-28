'use client';

import { getImageProps } from 'next/image';
import { useEffect, useState } from 'react';
import {
  extractCoverPalette,
  type CoverPalette,
} from '@/lib/books/cover-palette';
import { hashText } from '@/lib/books/spine-layout';

const SAMPLE_WIDTH = 48;
const SAMPLE_HEIGHT = 72;
const palettes = new Map<string, CoverPalette | null>();

/** Same-origin copy of the cover, so that its pixels can be read. */
export function getCoverUrl(posterUrl: string, width: 128 | 320): string {
  return getImageProps({
    src: posterUrl,
    alt: '',
    width,
    height: Math.round(width * 1.5),
  }).props.src;
}

/** Quiet colours for a book without a cover, or while it loads. */
function getPlainPalette(seed: string): CoverPalette {
  const hue = hashText(seed) % 360;
  return {
    background: `hsl(${hue} 18% 24%)`,
    ink: '#fffaf0',
    accent: `hsl(${hue} 40% 60%)`,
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
