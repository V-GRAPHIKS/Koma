'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useDialogKeyboard } from '@/components/home/use-dialog-keyboard';
import { useI18n } from '@/components/providers/preferences-provider';
import { getSpineSize } from '@/lib/books/spine-layout';
import type { SiteSection } from '@/types/media';
import { BOOK_FONT_VARIABLES } from './book-fonts';
import { BookCover } from './book-cover';
import {
  getBookVariables,
  SpineFace,
  toSpineBook,
  type ShelfBook,
} from './spine-face';
import { useCoverPalette } from './use-cover-palette';
import './books.css';

const LEAVES = 4;
const LEAF_GAP = 0.18;
const LEAF_DELAY_MS = 90;
const EASE = 'cubic-bezier(.3,.8,.25,1)';
const TURN_EASE = 'cubic-bezier(.45,.05,.25,1)';
/** The cover starts to open while the book is still settling into place. */
const TURN_START = 0.62;
/** A game case is always as thick for its width, and has no pages to turn. */
const CASE_DEPTH = 0.1;
/** How far a case turns in the air, enough to show its spine. */
const CASE_TILT = 'rotateX(7deg) rotateY(38deg)';
const CASE_HOVER_TILT = 26;
const CASE_TURN_MS = 850;
const FRONT =
  'translate3d(0,0,0) scale3d(1,1,1) rotateX(0deg) rotateY(0deg)';

interface StageLayout {
  /** Two open pages; phones get a single sheet instead. */
  isSpread: boolean;
  /** Two halves joined at the spine, instead of a thin cover on a block. */
  isCase: boolean;
  width: number;
  height: number;
  thickness: number;
  spine: { width: number; height: number };
}

function measureLayout(
  book: ShelfBook,
  origin: BookOrigin,
  isCase: boolean,
): StageLayout {
  const viewWidth = window.innerWidth;
  const viewHeight = window.innerHeight;
  const isSpread = viewWidth >= 760 && viewHeight >= 480;
  const width = isSpread
    ? Math.floor(Math.min(450, (viewWidth - 110) / 2) / 2) * 2
    : Math.min(270, viewWidth * 0.66);
  // Never taller than a cover, or its sides would be cut off.
  const height = isSpread
    ? Math.min(660, viewHeight - 60, width * 1.5)
    : width * 1.5;
  const onShelf =
    origin === 'spine'
      ? findOrigin(book, origin)?.getBoundingClientRect()
      : undefined;
  const spine = onShelf
    ? { width: onShelf.width, height: onShelf.height }
    : getSpineSize(toSpineBook(book), viewWidth);
  return {
    isSpread,
    isCase,
    width,
    height,
    thickness: isCase ? width * CASE_DEPTH : (spine.width * height) / spine.height,
    spine,
  };
}

/** Where the book was picked: its spine on a shelf, or a cover on display. */
export type BookOrigin = 'spine' | 'cover';

function findOrigin(book: ShelfBook, origin: BookOrigin): HTMLElement | null {
  const attribute = origin === 'spine' ? 'data-book' : 'data-cover';
  return document.querySelector<HTMLElement>(
    `[${attribute}="${CSS.escape(book.externalId)}"]`,
  );
}

/** Degrees a cover is turned on the page, when it does not face the front. */
function getRestTilt(source: HTMLElement | null): number {
  return Number(source?.dataset.tilt ?? 0);
}

function play(
  element: Element | null,
  keyframes: Keyframe[],
  duration: number,
  easing = EASE,
  delay = 0,
): Promise<unknown> {
  if (!element) {
    return Promise.resolve();
  }
  const isQuick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return element.animate(keyframes, {
    duration: isQuick ? 1 : duration,
    delay: isQuick ? 0 : delay,
    easing,
    fill: 'both',
  }).finished;
}

/**
 * Shows the book without an animation: one on its opacity, even finished,
 * flattens the book and its pages turn without any depth.
 */
function showModel(model: HTMLElement | null) {
  if (model) {
    model.style.opacity = '1';
  }
}

/** Where the closed book must be to match its spine on the shelf. */
function shelfTransform(rect: DOMRect, layout: StageLayout, lift = 0): string {
  const scale = rect.height / layout.height;
  const x = rect.left + rect.width / 2 - window.innerWidth / 2;
  const y = rect.top + rect.height / 2 - window.innerHeight / 2 - lift;
  return `translate3d(${x}px,${y}px,${(-layout.width * scale) / 2}px) scale3d(${scale},${scale},${scale}) rotateX(0deg) rotateY(90deg)`;
}

/** Where the closed book must be to match its cover on display. */
function coverTransform(rect: DOMRect, layout: StageLayout, tilt = 0): string {
  const scale = rect.height / layout.height;
  const x = rect.left + rect.width / 2 - window.innerWidth / 2;
  const y = rect.top + rect.height / 2 - window.innerHeight / 2;
  return `translate3d(${x}px,${y}px,${(-layout.thickness * scale) / 2}px) scale3d(${scale},${scale},${scale}) rotateX(0deg) rotateY(${tilt}deg)`;
}

/** The height at which the front turns: a case opens around its middle. */
function hingeZ(layout: StageLayout): number {
  return layout.isCase ? 0 : layout.thickness / 2;
}

/** Where the middle of the book lies: open, its spine is centred on screen. */
function restX(layout: StageLayout): number {
  return layout.isSpread ? layout.width / 2 : 0;
}

function restTransform(layout: StageLayout): string {
  return layout.isSpread
    ? `translate3d(${restX(layout)}px,0,${-hingeZ(layout)}px) scale3d(1,1,1) rotateX(0deg) rotateY(0deg)`
    : FRONT;
}

/** A point between the place the book was picked from and where it rests. */
function pathX(rect: DOMRect, layout: StageLayout, progress: number): number {
  const from = rect.left + rect.width / 2 - window.innerWidth / 2;
  return from + (restX(layout) - from) * progress;
}

/** The four plastic walls of one half of a case, with its half of the spine. */
function CaseEdges({
  half,
  spine,
}: {
  half: 'lid' | 'base';
  spine: ReactNode;
}) {
  return (
    <div className="case-edges" data-half={half} aria-hidden="true">
      <div className="case-edge case-edge-top" />
      <div className="case-edge case-edge-bottom" />
      <div className="case-edge case-edge-fore" />
      <div className="case-edge case-edge-spine">
        <div className="case-edge-print">{spine}</div>
      </div>
    </div>
  );
}

/** Closes the open book and runs `after` once it is back in its place. */
type CloseBook = (after?: () => void) => Promise<void>;

const CloseBookContext = createContext<CloseBook>(async () => {});

export function useCloseBook(): CloseBook {
  return useContext(CloseBookContext);
}

/**
 * Takes a book out of its shelf, turns it to the cover and opens it. Its
 * pages close it with `useCloseBook`.
 */
export function BookStage({
  book,
  origin = 'spine',
  readShare = 0.04,
  left,
  right,
  caseFront,
  caseSpine,
  accent,
  onClosed,
}: {
  book: ShelfBook;
  origin?: BookOrigin;
  /** From 0 to 1: how many pages lie on the left side. */
  readShare?: number;
  left: ReactNode;
  right: ReactNode;
  /** What is printed on a game case: opens a case instead of a book. */
  caseFront?: ReactNode;
  caseSpine?: ReactNode;
  /** Takes the colours of this section instead of the brand red. */
  accent?: SiteSection;
  onClosed: () => void;
}) {
  const { t } = useI18n();
  const isCase = caseFront !== undefined;
  const { palette, hasCover } = useCoverPalette(
    book.posterUrl,
    book.externalId,
  );
  const [layout, setLayout] = useState(() =>
    measureLayout(book, origin, isCase),
  );
  const layoutRef = useRef(layout);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const phaseRef = useRef<'opening' | 'open' | 'closing'>('opening');
  const { isSpread, width, height, thickness, spine } = layout;

  const turnPages = useCallback(async (isOpening: boolean, duration: number, delay = 0) => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const hinge = hingeZ(layoutRef.current);
    // The cover comes last in the document, but it is the first to open.
    const sheets = [
      ...stage.querySelectorAll('.book-3d-cover'),
      ...stage.querySelectorAll('.book-3d-leaf'),
    ];
    const total = sheets.length - 1;
    await Promise.all(
      sheets.map((sheet, index) => {
        const transform = (angle: number) =>
          `translateZ(${hinge - index * LEAF_GAP}px) rotateY(${angle}deg)`;
        // The blank leaves fade as they land, to uncover the page on the left.
        // Never the cover: animating its opacity would flatten its two sides.
        const frame = (angle: number, opacity: number): Keyframe =>
          index === 0
            ? { transform: transform(angle) }
            : { transform: transform(angle), opacity };
        const closed = frame(0, 1);
        const landing = frame(-108, 1);
        const turned = frame(-180, 0);
        return play(
          sheet,
          isOpening
            ? [closed, { ...landing, offset: 0.6 }, turned]
            : [turned, { ...landing, offset: 0.4 }, closed],
          Math.max(1, duration - LEAF_DELAY_MS * total),
          TURN_EASE,
          duration > 1
            ? delay + LEAF_DELAY_MS * (isOpening ? index : total - index)
            : 0,
        );
      }),
    );
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    let isCurrent = true;
    const find = (selector: string) =>
      stage.querySelector<HTMLElement>(selector);
    const current = layoutRef.current;
    const model = find('.book-3d');
    const source = findOrigin(book, origin);
    const rect = source?.getBoundingClientRect();
    // A case under the cursor is already turned on the page.
    const restTilt = getRestTilt(source);
    const startTilt =
      (isCase || restTilt > 0) && source?.matches(':hover')
        ? CASE_HOVER_TILT
        : restTilt;

    const rest = restTransform(current);
    const turnAfter = (flight: number) =>
      current.isSpread
        ? turnPages(true, isCase ? CASE_TURN_MS : 1050, flight * TURN_START)
        : Promise.resolve();

    async function openBook() {
      showModel(model);
      void play(find('.book-stage-veil'), [{ opacity: 0 }, { opacity: 1 }], 520);
      if (!rect) {
        // The whole stage, not the book: see `showModel`.
        play(stage, [{ opacity: 0 }, { opacity: 1 }], 300).catch(() => {});
      }
      if (rect && origin === 'cover') {
        await Promise.all([
          play(
            model,
            [
              { transform: coverTransform(rect, current, startTilt) },
              {
                transform: `translate3d(${pathX(rect, current, 0.7)}px,-10px,60px) scale3d(1,1,1) ${isCase ? CASE_TILT : 'rotateX(2deg) rotateY(-14deg)'}`,
                offset: 0.7,
              },
              { transform: rest },
            ],
            isCase ? 1100 : 820,
            'cubic-bezier(.4,.05,.25,1)',
          ),
          turnAfter(isCase ? 1100 : 820),
        ]);
      } else if (rect) {
        const start = shelfTransform(rect, current);
        const lifted = shelfTransform(rect, current, rect.height * 0.1);
        await play(
          model,
          [
            { transform: start },
            { transform: lifted },
          ],
          240,
          'ease-out',
        );
        if (!isCurrent) {
          return;
        }
        await Promise.all([
          play(
            model,
            [
              { transform: lifted },
              {
                transform: `translate3d(${pathX(rect, current, 0.6)}px,-10px,-160px) scale3d(.9,.9,.9) rotateX(5deg) rotateY(58deg)`,
                offset: 0.45,
              },
              {
                transform: `translate3d(${pathX(rect, current, 0.94)}px,0,40px) scale3d(1,1,1) rotateX(2deg) rotateY(-9deg)`,
                offset: 0.82,
              },
              { transform: rest },
            ],
            1050,
            'cubic-bezier(.4,.05,.25,1)',
          ),
          turnAfter(1050),
        ]);
      } else {
        await Promise.all([
          play(
            model,
            [
              {
                transform: `translate3d(${restX(current)}px,60px,0) scale3d(.9,.9,.9) rotateX(6deg) rotateY(62deg)`,
              },
              { transform: rest },
            ],
            760,
          ),
          turnAfter(760),
        ]);
      }
      if (!isCurrent) {
        return;
      }
      if (!current.isSpread) {
        await Promise.all([
          play(model, [{ opacity: 1 }, { opacity: 0 }], 250, EASE, 260),
          play(
            find('.book-sheet'),
            [
              { opacity: 0, transform: 'translateY(40px)' },
              { opacity: 1, transform: 'none' },
            ],
            320,
            EASE,
            260,
          ),
        ]);
      }
      if (isCurrent) {
        phaseRef.current = 'open';
      }
    }

    phaseRef.current = 'opening';
    closeRef.current?.focus({ preventScroll: true });
    // A cancelled animation rejects when the stage goes away half-way.
    openBook().catch(() => {});

    return () => {
      isCurrent = false;
      stage
        .getAnimations({ subtree: true })
        // Those from the style sheets, as the disc of a game, start only once.
        .filter((animation) => !(animation instanceof CSSAnimation))
        .forEach((animation) => animation.cancel());
    };
    // The stage is keyed by book: it opens once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(
    async (after?: () => void) => {
      const stage = stageRef.current;
      if (!stage || phaseRef.current !== 'open') {
        return;
      }
      phaseRef.current = 'closing';
      const model = stage.querySelector('.book-3d');
      const current = layoutRef.current;

      try {
        if (current.isSpread) {
          await turnPages(false, 680);
        } else {
          await Promise.all([
            play(
              stage.querySelector('.book-sheet'),
              [{ opacity: 1 }, { opacity: 0 }],
              180,
            ),
            play(model, [{ opacity: 0 }, { opacity: 1 }], 180),
          ]);
        }
        // Looked up only now: a saved change may have moved the spine.
        const target = findOrigin(book, origin);
        target?.scrollIntoView({ block: 'nearest' });
        const rect = target?.getBoundingClientRect();
        const rest = restTransform(current);
        void play(
          stage.querySelector('.book-stage-veil'),
          [{ opacity: 1 }, { opacity: 0 }],
          560,
        );
        await play(
          model,
          rect && origin === 'cover'
            ? [
                { transform: rest },
                ...(current.isCase
                  ? [
                      {
                        transform: `translate3d(${pathX(rect, current, 0.6)}px,0,0) scale3d(.8,.8,.8) ${CASE_TILT}`,
                        offset: 0.4,
                      },
                    ]
                  : []),
                { transform: coverTransform(rect, current, getRestTilt(target)) },
              ]
            : rect
            ? [
                { transform: rest },
                {
                  transform: `translate3d(${pathX(rect, current, 0.6)}px,0,-120px) scale3d(.9,.9,.9) rotateX(3deg) rotateY(50deg)`,
                  offset: 0.4,
                },
                { transform: shelfTransform(rect, current) },
              ]
            : [{ opacity: 1 }, { opacity: 0 }],
          rect ? 700 : 260,
          'cubic-bezier(.45,.05,.3,1)',
        );
      } catch {
        // Cancelled: the stage is already gone.
      }
      onClosed();
      after?.();
    },
    [book, onClosed, origin, turnPages],
  );

  const handleEscape = useCallback(() => void close(), [close]);
  useDialogKeyboard(true, stageRef, handleEscape);

  // Only the width counts: a touch keyboard also changes the height.
  useEffect(() => {
    let lastWidth = window.innerWidth;
    const handleResize = () => {
      if (window.innerWidth === lastWidth || phaseRef.current !== 'open') {
        return;
      }
      lastWidth = window.innerWidth;
      const next = measureLayout(book, origin, isCase);
      layoutRef.current = next;
      setLayout(next);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [book, isCase, origin]);

  useEffect(() => {
    if (phaseRef.current !== 'open') {
      return;
    }
    const stage = stageRef.current;
    if (layout.isSpread) {
      const model = stage?.querySelector('.book-3d') ?? null;
      const rest = { transform: restTransform(layout) };
      model?.getAnimations().forEach((animation) => animation.cancel());
      play(model, [rest, rest], 1).catch(() => {});
      void turnPages(true, 1).catch(() => {});
    } else if (stage) {
      play(stage.querySelector('.book-3d'), [{ opacity: 0 }, { opacity: 0 }], 1).catch(
        () => {},
      );
      play(
        stage.querySelector('.book-sheet'),
        [{ opacity: 1 }, { opacity: 1 }],
        1,
      ).catch(() => {});
    }
  }, [layout, turnPages]);

  const share = Math.min(1, Math.max(0, readShare));

  // On a sheet it has a bar of its own, so the pages never scroll under it.
  const closeButton = (
    <button
      ref={closeRef}
      type="button"
      onClick={() => void close()}
      aria-label={t.detailModal.close}
      className={`${isSpread ? 'absolute right-4 top-4 z-10 h-11 w-11' : 'h-10 w-10 shrink-0'} inline-flex items-center justify-center rounded-xl border border-line-strong bg-elevated text-ink transition hover:border-accent-bright/70 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright`}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4">
        <path
          d="M4 4l8 8M12 4l-8 8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );

  return createPortal(
    <CloseBookContext value={close}>
    <div
      ref={stageRef}
      role="dialog"
      aria-modal="true"
      aria-label={book.title}
      data-accent={accent}
      className={`book-stage text-ink ${isCase ? 'game-stage' : ''} ${BOOK_FONT_VARIABLES}`}
      style={
        {
          ...getBookVariables(book, palette, hasCover),
          '--book-w': `${width}px`,
          '--book-h': `${height}px`,
          '--book-t': `${thickness}px`,
          '--book-left': `${3 + share * 15}px`,
          '--book-right': `${3 + (1 - share) * 15}px`,
        } as CSSProperties
      }
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest('.book-page, .book-sheet, button')) {
          void close();
        }
      }}
    >
      <div className="book-stage-veil" />
      <div className="book-3d">
        <div className="book-3d-side book-3d-rear" />
        {isCase ? (
          <CaseEdges half="base" spine={caseSpine} />
        ) : (
          <>
            <div className="book-3d-side book-3d-fore" />
            <div className="book-3d-side book-3d-top" />
            <div className="book-3d-side book-3d-spine">
              <div
                style={{
                  transform: `scale(${height / spine.height})`,
                  transformOrigin: '0 0',
                }}
              >
                <SpineFace book={book} size={spine} />
              </div>
            </div>
          </>
        )}
        <div className="book-3d-side book-3d-right">
          {isSpread ? (
            <>
              <div className="book-3d-pages" />
              <div className="book-page" data-dialog-scroll>
                {right}
              </div>
            </>
          ) : null}
        </div>
        {isSpread && !isCase
          ? Array.from({ length: LEAVES }, (_, index) => (
              <div
                key={index}
                className="book-3d-leaf"
                style={{
                  transform: `translateZ(${thickness / 2 - (index + 1) * LEAF_GAP}px)`,
                  backfaceVisibility: 'visible',
                }}
              />
            ))
          : null}
        <div className="book-3d-cover">
          <div className="book-3d-inside">
            {isSpread ? (
              <>
                <div className="book-3d-pages" />
                <div className="book-page">{left}</div>
              </>
            ) : null}
          </div>
          {isCase ? (
            <>
              <div className="book-3d-front">{caseFront}</div>
              <CaseEdges half="lid" spine={caseSpine} />
            </>
          ) : (
            <BookCover
              book={book}
              hasCover={hasCover}
              className="book-3d-front"
            />
          )}
        </div>
      </div>

      {isSpread ? null : (
        <div className="book-sheet velvet-surface">
          <div className="book-sheet-bar">{closeButton}</div>
          <div className="book-sheet-scroll" data-dialog-scroll>
            <div className="book-page">{left}</div>
            <div className="book-page">{right}</div>
          </div>
        </div>
      )}

      {isSpread ? closeButton : null}
    </div>
    </CloseBookContext>,
    document.body,
  );
}
