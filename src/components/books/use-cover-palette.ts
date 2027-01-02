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
/** Resized copies that Vercel did not make, as when its limit is reached. */
const failedCopies = new Set<string>();

/** The small one is a same-origin copy, so that its pixels can be read. */
export function getCoverUrl(posterUrl: string, width: 128 | 320): string {
  if (width === 320 && isDirectImage(posterUrl)) {
    return posterUrl;
  }
  const copyUrl = getImageProps({
    src: posterUrl,
    alt: '',
    width,
    height: Math.round(width * 1.5),
  }).props.src;
  return failedCopies.has(copyUrl) ? posterUrl : copyUrl;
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

async function loadImage(
  url: string,
  crossOrigin: 'anonymous' | null = null,
): Promise<HTMLImageElement> {
  const image = new window.Image();
  image.crossOrigin = crossOrigin;
  image.src = url;
  await image.decode();
  return image;
}

function readPalette(image: HTMLImageElement): CoverPalette | null {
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
}

async function loadPalette(
  posterUrl: string,
  seed: string,
): Promise<CoverPalette | null> {
  const copyUrl = getCoverUrl(posterUrl, 128);
  if (copyUrl !== posterUrl) {
    try {
      return readPalette(await loadImage(copyUrl));
    } catch {
      failedCopies.add(copyUrl);
    }
  }
  try {
    return readPalette(await loadImage(posterUrl, 'anonymous'));
  } catch {
    // Not every source lets its pixels be read: the cover still shows.
    try {
      await loadImage(posterUrl);
      return getPlainPalette(seed);
    } catch {
      return null;
    }
  }
}

/** The large cover, from its source when there is no resized copy of it. */
export function useLargeCoverUrl(posterUrl: string | null): string | null {
  const [, setFailedUrl] = useState<string | null>(null);
  const url = posterUrl ? getCoverUrl(posterUrl, 320) : null;

  useEffect(() => {
    if (!url || url === posterUrl) {
      return;
    }
    let isCurrent = true;
    loadImage(url).catch(() => {
      failedCopies.add(url);
      if (isCurrent) {
        setFailedUrl(url);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [url, posterUrl]);

  return url;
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
    void loadPalette(posterUrl, seed).then((palette) => {
      palettes.set(posterUrl, palette);
      if (isCurrent) {
        setLoadedUrl(posterUrl);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [posterUrl, seed]);

  const palette = posterUrl ? palettes.get(posterUrl) : null;
  return {
    palette: palette ?? getPlainPalette(seed),
    hasCover: Boolean(palette),
  };
}
