'use client';

import { useEffect, type RefObject } from 'react';
import { useDialogScroll } from '@/components/shared/use-dialog-scroll';
import { useFocusTrap } from '@/components/shared/use-focus-trap';

/**
 * While open: keeps scrolling inside the dialog, sends Escape to `onEscape` and
 * keeps Tab inside the panel.
 */
export function useDialogKeyboard(
  isOpen: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onEscape: () => void,
): void {
  useDialogScroll(isOpen);
  useFocusTrap(isOpen, panelRef);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onEscape();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onEscape]);
}
