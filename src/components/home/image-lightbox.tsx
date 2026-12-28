'use client';

import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/components/providers/preferences-provider';
import { toLargeImage } from '@/lib/large-image';

/** One picture over the page. Mount it to open, unmount it to close. */
export function ImageLightbox({
  src,
  alt,
  isSquare = false,
  onClose,
}: {
  src: string;
  alt: string;
  /** Profile photos: always the same large square, however small the file. */
  isSquare?: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [currentSrc, setCurrentSrc] = useState(() => toLargeImage(src));
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) {
        opener.focus();
      }
    };
  }, []);

  useEffect(() => {
    // Capturing, so Escape closes the picture and not the dialog behind it.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      // The dialog behind must not scroll with the wheel.
      onWheel={(event) => event.stopPropagation()}
      className="fixed inset-0 z-[60] flex cursor-zoom-out items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-8"
    >
      <div
        className={`relative cursor-default overflow-hidden rounded-2xl border border-line-strong bg-elevated shadow-2xl ${
          isSquare
            ? `aspect-square w-[min(100%,calc(100dvh-1.5rem),32rem)] ${isLoaded ? '' : 'velvet-shimmer'}`
            : isLoaded
              ? ''
              : 'velvet-shimmer aspect-video w-full max-w-4xl'
        }`}
      >
        {/* Straight from the source: optimizing a one-off view is a waste. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onLoad={() => setIsLoaded(true)}
          onError={() => {
            if (currentSrc === src) {
              onClose();
            } else {
              setCurrentSrc(src);
            }
          }}
          className={
            !isLoaded
              ? 'absolute inset-0 opacity-0'
              : isSquare
                ? 'block h-full w-full object-cover'
                : 'block h-auto max-h-[calc(100dvh-1.5rem)] w-auto max-w-full sm:max-h-[calc(100dvh-4rem)]'
          }
        />
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t.landing.search.closeImage}
          className="absolute right-2 top-2 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-black/75 text-lg text-white transition hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright sm:right-3 sm:top-3"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </motion.div>,
    document.body,
  );
}
