'use client';

import { useEffect, type RefObject } from 'react';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), a[href], iframe';

const WHEEL_LINE_PX = 40;
const WHEEL_GESTURE_GAP_MS = 200;

/**
 * While open: locks page scroll, sends the wheel to the panel's visible
 * `data-dialog-scroll` element wherever the cursor is, sends Escape to
 * `onEscape` and keeps Tab inside the panel.
 */
export function useDialogKeyboard(
  isOpen: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onEscape: () => void,
): void {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let targetTop = 0;
    let lastWheelAt = -Infinity;

    const handleWheel = (event: WheelEvent) => {
      const scroller = Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          '[data-dialog-scroll]',
        ) ?? [],
      ).find((element) => element.offsetParent !== null);

      // Over the content itself the browser already scrolls; ctrl is zoom.
      if (
        !scroller ||
        event.ctrlKey ||
        scroller.contains(event.target as Node)
      ) {
        return;
      }

      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? WHEEL_LINE_PX
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? scroller.clientHeight
            : 1;
      const delta = event.deltaY * unit;

      // Quick notches add up instead of restarting from mid-animation.
      if (event.timeStamp - lastWheelAt > WHEEL_GESTURE_GAP_MS) {
        targetTop = scroller.scrollTop;
      }
      lastWheelAt = event.timeStamp;
      targetTop = Math.min(
        Math.max(targetTop + delta, 0),
        scroller.scrollHeight - scroller.clientHeight,
      );

      const isNotch = Math.abs(delta) >= WHEEL_LINE_PX;
      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      scroller.scrollTo({
        top: targetTop,
        behavior: isNotch && !reducedMotion ? 'smooth' : 'auto',
      });
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [isOpen, panelRef]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onEscape();
        return;
      }

      const panel = panelRef.current;
      if (event.key !== 'Tab' || !panel) {
        return;
      }

      // Hidden views stay mounted, so skip what is not rendered.
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }

      const active = document.activeElement;
      const isOutside = !panel.contains(active);

      if (event.shiftKey && (active === first || isOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || isOutside)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onEscape, panelRef]);
}
