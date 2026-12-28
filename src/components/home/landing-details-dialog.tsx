'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useRef } from 'react';
import { createPortal } from 'react-dom';
import type { LibraryChangeHandler } from '@/components/home/landing-library-button';
import { LandingMediaDetails } from '@/components/home/landing-media-details';
import { useDialogKeyboard } from '@/components/home/use-dialog-keyboard';
import { useI18n } from '@/components/providers/preferences-provider';
import { SPRING_MODAL } from '@/components/shared/motion-primitives';
import type { UnifiedMediaItem } from '@/types/media';

/** The details view of one title, opened straight from its cover. */
export function LandingDetailsDialog({
  item,
  onClose,
  onLibraryChange,
}: {
  item: UnifiedMediaItem | null;
  onClose: () => void;
  onLibraryChange?: LibraryChangeHandler;
}) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useDialogKeyboard(item !== null, panelRef, onClose);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {item ? (
        <motion.div
          key="landing-details"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              onClose();
            }
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4"
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${t.landing.catalogSection.detailsAriaPrefix} ${item.title}`}
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={SPRING_MODAL}
            className="velvet-surface flex h-[92dvh] w-full min-w-0 max-w-4xl flex-col overflow-hidden rounded-t-3xl border-line-strong text-ink shadow-2xl sm:h-[calc(100dvh-3rem)] sm:rounded-3xl"
          >
            {/* The key starts each title at the top, even when it opens while
                the previous one is still animating out. */}
            <LandingMediaDetails
              key={`${item.source}:${item.type}:${item.externalId}`}
              item={item}
              onClose={onClose}
              onLibraryChange={onLibraryChange}
            />
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
