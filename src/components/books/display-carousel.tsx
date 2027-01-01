'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BOOK_FONT_VARIABLES } from './book-fonts';
import './books.css';

function Arrow({
  direction,
  label,
  isDisabled,
  onClick,
}: {
  direction: 1 | -1;
  label: string;
  isDisabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      aria-label={label}
      className="book-display-arrow"
      data-direction={direction}
    >
      <svg aria-hidden="true" viewBox="0 0 20 36" fill="none" className="h-9 w-5">
        <path
          d={direction === 1 ? 'M3 3l14 15L3 33' : 'M17 3L3 18l14 15'}
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/** A row of covers on display, moved by whole covers. */
export function DisplayCarousel({
  label,
  previousLabel,
  nextLabel,
  children,
}: {
  label: string;
  previousLabel: string;
  nextLabel: string;
  children: ReactNode;
}) {
  const listRef = useRef<HTMLUListElement | null>(null);
  const [edges, setEdges] = useState({ isStart: true, isEnd: false });

  const updateEdges = useCallback(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }
    const isStart = list.scrollLeft <= 2;
    const isEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
    setEdges((previous) =>
      previous.isStart === isStart && previous.isEnd === isEnd
        ? previous
        : { isStart, isEnd },
    );
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }
    const observer = new ResizeObserver(updateEdges);
    observer.observe(list);
    return () => observer.disconnect();
  }, [updateEdges]);

  function scrollPage(direction: 1 | -1) {
    const list = listRef.current;
    const step = list?.firstElementChild?.getBoundingClientRect().width;
    if (!list || !step) {
      return;
    }
    // Whole covers only, so the one cut at the edge comes next.
    const visible = Math.max(1, Math.floor(list.clientWidth / step));
    list.scrollBy({
      left: direction * visible * step,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  }

  return (
    <section
      aria-label={label}
      className={`relative ${BOOK_FONT_VARIABLES}`}
    >
      <Arrow
        direction={-1}
        label={previousLabel}
        isDisabled={edges.isStart}
        onClick={() => scrollPage(-1)}
      />
      <ul ref={listRef} onScroll={updateEdges} className="book-display-list">
        {children}
      </ul>
      <Arrow
        direction={1}
        label={nextLabel}
        isDisabled={edges.isEnd}
        onClick={() => scrollPage(1)}
      />
    </section>
  );
}
