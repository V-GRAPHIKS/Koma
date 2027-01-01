'use client';

import { motion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/components/providers/preferences-provider';
import type { GameDetails } from '@/types/games';
import type { SiteSection } from '@/types/media';

/** The same as the trailers of films, series and anime. */
const TRAILER_VOLUME = 0.2;

function TrailerVideo({ url, poster }: { url: string; poster: string }) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.volume = TRAILER_VOLUME;
    let isCurrent = true;
    let stop = () => {};
    const start = () => {
      video.play().catch(() => {
        // Sound may be refused, but a silent trailer never is.
        if (isCurrent) {
          video.muted = true;
          video.play().catch(() => {});
        }
      });
    };

    // Only downloaded here: nothing else on the site plays this format.
    void import('hls.js')
      .then(({ default: Hls }) => {
        if (!isCurrent) {
          return;
        }
        if (!Hls.isSupported()) {
          video.src = url;
          start();
          return;
        }
        const hls = new Hls({ capLevelToPlayerSize: true });
        stop = () => hls.destroy();
        hls.on(Hls.Events.MANIFEST_PARSED, start);
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setHasFailed(true);
          }
        });
        hls.loadSource(url);
        hls.attachMedia(video);
      })
      .catch(() => {
        if (isCurrent) {
          setHasFailed(true);
        }
      });

    return () => {
      isCurrent = false;
      stop();
    };
  }, [url]);

  return hasFailed ? (
    <p className="grid h-full place-items-center text-sm text-white/80">
      {t.games.trailerError}
    </p>
  ) : (
    <video
      ref={videoRef}
      controls
      playsInline
      poster={poster}
      onError={() => setHasFailed(true)}
      className="h-full w-full object-contain"
    />
  );
}

/** The trailer in the middle, with the pictures below it. */
export function GameTrailer({
  title,
  trailer,
  images,
  renderTrailer,
  accent,
  onClose,
}: {
  title: string;
  trailer: Pick<
    NonNullable<GameDetails['trailer']>,
    'url' | 'thumbnailUrl'
  > | null;
  images: GameDetails['images'];
  /** For a trailer that is not a video file. Gets its `url`. */
  renderTrailer?: (url: string) => ReactNode;
  /** Takes the colours of this section instead of the brand red. */
  accent?: SiteSection;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const stripRef = useRef<HTMLUListElement | null>(null);
  const [index, setIndex] = useState(0);
  const slides = [
    ...(trailer
      ? [{ ...trailer, isTrailer: true, label: t.games.trailer }]
      : []),
    ...images.map((image, position) => ({
      ...image,
      isTrailer: false,
      label: `${t.games.image} ${position + 1}`,
    })),
  ];
  const count = slides.length;
  const slide = slides[index];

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
    // Capturing, so keys act here and not on the case behind it.
    const handleKeyDown = (event: KeyboardEvent) => {
      const isOnVideo = event.target instanceof HTMLVideoElement;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.key === 'Tab') {
        event.stopPropagation();
        const items = [
          ...(panelRef.current?.querySelectorAll<HTMLElement>(
            'button, video',
          ) ?? []),
        ];
        const edge = event.shiftKey ? items[0] : items.at(-1);
        if (document.activeElement === edge) {
          event.preventDefault();
          (event.shiftKey ? items.at(-1) : items[0])?.focus();
        }
      } else if (
        !isOnVideo &&
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      ) {
        event.preventDefault();
        event.stopPropagation();
        const step = event.key === 'ArrowRight' ? 1 : -1;
        setIndex((current) => (current + step + count) % count);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [count, onClose]);

  // Keeps the chosen picture in the middle of the strip.
  useEffect(() => {
    const strip = stripRef.current;
    const item = strip?.children[index];
    if (strip && item instanceof HTMLElement) {
      strip.scrollTo({
        left: item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2,
        behavior: 'smooth',
      });
    }
  }, [index]);

  const move = (step: 1 | -1) => setIndex((index + step + count) % count);

  return createPortal(
    <motion.div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-accent={accent}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45 }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      // The page behind must not scroll with the wheel.
      onWheel={(event) => event.stopPropagation()}
      className="game-trailer"
    >
      <div className="game-trailer-panel">
        <div className="game-trailer-screen">
          {slide.isTrailer ? (
            (renderTrailer?.(slide.url) ?? (
              <TrailerVideo url={slide.url} poster={slide.thumbnailUrl} />
            ))
          ) : (
            <motion.img
              key={slide.url}
              src={slide.url}
              alt={`${title}: ${slide.label}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="h-full w-full object-contain"
            />
          )}
        </div>
        <div className="game-trailer-strip">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label={t.games.previousImage}
            className="game-trailer-arrow"
          >
            ‹
          </button>
          <ul ref={stripRef}>
            {slides.map((option, position) => (
              <li key={option.url}>
                <button
                  type="button"
                  aria-label={option.label}
                  aria-current={position === index || undefined}
                  onClick={() => setIndex(position)}
                  className="game-trailer-thumb"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={option.thumbnailUrl} alt="" />
                  {option.isTrailer ? <span aria-hidden="true">▶</span> : null}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label={t.games.nextImage}
            className="game-trailer-arrow"
          >
            ›
          </button>
        </div>
      </div>
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label={t.detailModal.close}
        className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line-strong bg-elevated text-xl text-ink transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
      >
        <span aria-hidden="true">×</span>
      </button>
    </motion.div>,
    document.body,
  );
}
