import { useId } from 'react';
import type { SiteSection } from '@/types/media';

/** Points to a gradient, pattern or clip of the same drawing. */
type Ref = (name: string) => string;
type Stops = readonly (readonly [offset: number, color: string])[];

const STEEL: Stops = [[0, '#f4f5f9'], [0.45, '#a9adbb'], [1, '#5b5f6e']];
const SHELL: Stops = [[0, '#4a4e5e'], [0.5, '#2b2e3a'], [1, '#171920']];
const WELL: Stops = [[0, '#0c0d12'], [1, '#2a2d38']];
const RED: Stops = [[0, '#f0708a'], [0.5, '#b83a50'], [1, '#6e2232']];
const GOLD: Stops = [[0, '#ffe3a0'], [0.5, '#eab34b'], [1, '#a86f16']];
const PAPER: Stops = [[0, '#fffaf0'], [1, '#d9cfbb']];

function Gradient({ id, stops }: { id: string; stops: Stops }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0.25" y2="1">
      {stops.map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </linearGradient>
  );
}

/** A clapperboard in front of a film reel. */
function FilmArt({ url }: { url: Ref }) {
  return (
    <>
      <path d="M146 104c10 26 22 34 46 32v17c-32 4-54-10-64-42z" fill="#14161d" stroke="#5b5f6e" />
      <path d="M145 118c9 20 22 27 45 25" stroke="#a9adbb" strokeWidth="4" strokeDasharray="4 5" strokeLinecap="butt" />

      <circle cx="140" cy="62" r="45" fill={url('steel')} />
      <circle cx="140" cy="62" r="40" fill={url('shell')} stroke="#14161d" />
      <circle cx="140" cy="62" r="36" stroke="#fff" strokeOpacity="0.14" />
      {[0, 72, 144, 216, 288].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 140 62)`}>
          <circle cx="140" cy="39" r="10.5" fill="#0b0c11" stroke={url('steel')} strokeWidth="2.5" />
        </g>
      ))}
      <circle cx="140" cy="62" r="9" fill={url('gold')} />
      <circle cx="140" cy="62" r="3.5" fill="#171920" />

      <rect x="18" y="76" width="122" height="82" rx="9" fill={url('shell')} stroke="#8a8e9d" />
      <path d="M27 78.5h104" stroke="#fff" strokeOpacity="0.35" />
      <g clipPath={url('slate')}>
        <rect x="18" y="76" width="122" height="19" fill="#f4f1ea" />
        <path d="M22 95l12-19h15L37 95zM52 95l12-19h15L67 95zM82 95l12-19h15L97 95zM112 95l12-19h15l-12 19z" fill={url('red')} stroke="none" />
        <rect x="18" y="89" width="122" height="6" fill="#000" fillOpacity="0.18" />
      </g>
      <path d="M18 95h122M18 114h122M58 95v19M99 95v19" stroke="#8a8e9d" strokeOpacity="0.6" strokeWidth="1.5" />
      <path d="M26 105h22M67 105h14M108 105h20" stroke="#f4f1ea" strokeOpacity="0.8" strokeWidth="3" />
      <path d="M27 127h20M27 136h28M27 145h16M112 145h18" stroke="#f4f1ea" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="84" cy="136" r="16" fill={url('gold')} />
      <circle cx="84" cy="136" r="12.5" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M80 128.5l12 7.5-12 7.5z" fill="#2a1a05" stroke="#2a1a05" />

      <g transform="rotate(-17 25 70)">
        <rect x="18" y="55" width="122" height="19" rx="4" fill="#f4f1ea" />
        <g clipPath={url('arm')}>
          <path d="M22 55l12 19h15L37 55zM52 55l12 19h15L67 55zM82 55l12 19h15L97 55zM112 55l12 19h15l-12-19z" fill={url('red')} />
          <rect x="18" y="68" width="122" height="6" fill="#000" fillOpacity="0.2" />
          <rect x="18" y="55" width="122" height="3" fill="#fff" fillOpacity="0.5" />
        </g>
        <rect x="18" y="55" width="122" height="19" rx="4" stroke="#8a8e9d" />
      </g>
      <path d="M18 64h17l7 22H18z" fill={url('steel')} stroke="#454957" />
      <circle cx="26" cy="71" r="3" fill="#2b2e3a" />
      <circle cx="29" cy="81" r="2" fill="#2b2e3a" />
    </>
  );
}

/** An open book on top of two closed ones. */
function BooksArt({ url }: { url: Ref }) {
  return (
    <>
      <path d="M36 139h128a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H36c-7 0-11-5-11-12s4-12 11-12z" fill={url('shell')} stroke="#8a8e9d" />
      <path d="M40 144h127v14H40c-8 0-8-14 0-14z" fill={url('paper')} />
      <path d="M42 148.5h125M42 153.5h125" stroke="#9c917b" strokeWidth="1" />
      <path d="M142 139v24M150 139v24" stroke={url('gold')} strokeWidth="3" strokeLinecap="butt" />

      <path d="M46 117h112c7 0 11 5 11 11s-4 11-11 11H46a5 5 0 0 1-5-5v-12a5 5 0 0 1 5-5z" fill={url('gold')} stroke="#6b4710" />
      <path d="M43 122h112c7 0 7 12 0 12H43z" fill={url('paper')} />
      <path d="M43 126h114M43 130h114" stroke="#9c917b" strokeWidth="1" />

      <path d="M100 36C80 22 48 20 16 26a5 5 0 0 0-4 5v77a5 5 0 0 0 6 5c30-5 58-3 76 8h12c18-11 46-13 76-8a5 5 0 0 0 6-5V31a5 5 0 0 0-4-5c-32-6-64-4-84 10z" fill={url('red')} stroke="#4d1723" />
      <path d="M19 30c30-5 62-3 81 11 19-14 51-16 81-11v76c-30-5-60-3-81 10-21-13-51-15-81-10z" fill="#b9ae98" />
      <path d="M22 25c30-5 60-1 78 14v74c-20-13-48-16-78-11z" fill={url('paper')} />
      <path d="M178 25c-30-5-60-1-78 14v74c20-13 48-16 78-11z" fill={url('paper')} />
      <path d="M22 25c30-5 60-1 78 14v74c-20-13-48-16-78-11z" fill={url('fold')} />
      <path d="M178 25c-30-5-60-1-78 14v74c20-13 48-16 78-11z" fill={url('foldBack')} />
      <path d="M100 39v74" stroke="#5e543f" strokeWidth="1.5" />

      <path d="M33 35c17-2 33 0 48 7v28c-15-7-31-9-48-7z" fill="#2b2e3a" />
      <path d="M33 63v-6l12-12 11 12 8-7 17 15v5c-15-7-31-9-48-7z" fill={url('red')} />
      <circle cx="68" cy="47" r="4" fill={url('gold')} />
      <path d="M33 74c17-2 33 0 50 7M33 83c17-2 33 0 50 7M33 92c12-1 22 0 32 3" stroke="#8f8570" />
      <path d="M118 43c8-4 14-5 22-6" stroke="#6e2232" strokeWidth="4" />
      <path d="M117 55c16-7 31-9 50-7M117 64c16-7 31-9 50-7M117 73c16-7 31-9 50-7M117 82c16-7 31-9 50-7M117 91c10-4 18-6 28-7" stroke="#8f8570" />

      <path d="M150 21l14 1v46l-7-7-7 6z" fill={url('red')} stroke="#4d1723" strokeWidth="1.2" />
      <path d="M153 23v38" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.5" />
    </>
  );
}

/** A gamepad seen from the front, with its cable unplugged. */
function GamesArt({ url }: { url: Ref }) {
  return (
    <>
      <path d="M100 48V34c0-14 34-4 34-18" stroke="#0b0c11" strokeWidth="7" />
      <path d="M100 48V34c0-14 34-4 34-18" stroke="#6d7182" strokeWidth="3.5" />
      <rect x="125" y="9" width="18" height="13" rx="3" fill={url('shell')} stroke="#8a8e9d" strokeWidth="1.5" />
      <path d="M128 1h12v8h-12z" fill={url('steel')} />
      <path d="M131 4h2M135 4h2" stroke="#2b2e3a" />

      <path d="M38 56c2-12 12-16 24-15l12 2v14H38zM162 56c-2-12-12-16-24-15l-12 2v14h36z" fill={url('steel')} stroke="#454957" />
      <path d="M60 47h80c22 0 34 10 40 32l13 50c5 21-4 36-18 36-9 0-15-5-21-14l-12-18c-3-4-6-6-11-6H69c-5 0-8 2-11 6l-12 18c-6 9-12 14-21 14-14 0-23-15-18-36l13-50c6-22 18-32 40-32z" fill={url('shell')} stroke="#8a8e9d" />
      <path d="M60 51h80c20 0 30 9 36 29M60 51c-20 0-30 9-36 29" stroke="#fff" strokeOpacity="0.32" />
      <path d="M12 131c-4 17 3 29 13 29 7 0 12-4 17-12l9-13c-14 5-29 4-39-4zM188 131c4 17-3 29-13 29-7 0-12-4-17-12l-9-13c14 5 29 4 39-4z" fill="#0b0c11" fillOpacity="0.55" />

      <path d="M80 53h40l-4 25a5 5 0 0 1-5 4H89a5 5 0 0 1-5-4z" fill={url('well')} stroke="#6d7182" strokeWidth="1.5" />
      <path d="M85 86h30" stroke={url('gold')} strokeWidth="4" />
      <path d="M71 59v7M129 59v7" stroke="#a9adbb" strokeWidth="3.5" />

      <circle cx="47" cy="82" r="21" fill={url('well')} />
      <path d="M42 66h10a2 2 0 0 1 2 2v7h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7v7a2 2 0 0 1-2 2H42a2 2 0 0 1-2-2v-7h-7a2 2 0 0 1-2-2V77a2 2 0 0 1 2-2h7v-7a2 2 0 0 1 2-2z" fill={url('steel')} stroke="#454957" strokeWidth="1.5" />
      <path d="M47 69l3 4h-6zM47 95l3-4h-6zM34 82l4-3v6zM60 82l-4-3v6z" fill="#2b2e3a" />

      <circle cx="153" cy="82" r="23" fill={url('well')} />
      {[
        { x: 153, y: 69, color: 'gold' },
        { x: 166, y: 82, color: 'red' },
        { x: 153, y: 95, color: 'gold' },
        { x: 140, y: 82, color: 'red' },
      ].map(({ x, y, color }) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="7" fill={url(color)} stroke="#0b0c11" strokeWidth="1.5" />
          <path d={`M${x - 4} ${y - 2}a4.5 4.5 0 0 1 7-1.5`} stroke="#fff" strokeOpacity="0.7" strokeWidth="1.5" />
        </g>
      ))}

      {[76, 124].map((x) => (
        <g key={x}>
          <circle cx={x} cy="112" r="17" fill={url('well')} stroke="#6d7182" strokeWidth="1.5" />
          <circle cx={x} cy="110" r="12.5" fill={url('steel')} />
          <circle cx={x} cy="110" r="9.5" fill={url('shell')} />
          <path d={`M${x - 6} 107a7 7 0 0 1 9-3.5`} stroke="#fff" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      ))}
      <circle cx="100" cy="102" r="4.5" fill={url('red')} stroke="#0b0c11" strokeWidth="1.2" />
      <path d="M96 114h.01M100 114h.01M104 114h.01M98 119h.01M102 119h.01" stroke="#0b0c11" />
    </>
  );
}

const ART = {
  entertainment: FilmArt,
  books: BooksArt,
  games: GamesArt,
} satisfies Record<SiteSection, unknown>;

/** Shown when a search finds nothing: each section has its own drawing. */
export function EmptySearchArt({ section }: { section: SiteSection }) {
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string) => `koma-search-${prefix}-${name}`;
  const Art = ART[section];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 180"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-40 w-44 shrink-0"
    >
      <defs>
        <Gradient id={id('steel')} stops={STEEL} />
        <Gradient id={id('shell')} stops={SHELL} />
        <Gradient id={id('well')} stops={WELL} />
        <Gradient id={id('red')} stops={RED} />
        <Gradient id={id('gold')} stops={GOLD} />
        <Gradient id={id('paper')} stops={PAPER} />
        {/* The shadow of the pages where they meet. */}
        <linearGradient id={id('fold')}>
          <stop offset="0.6" stopColor="#4a3f2a" stopOpacity="0" />
          <stop offset="1" stopColor="#4a3f2a" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={id('foldBack')}>
          <stop offset="0" stopColor="#4a3f2a" stopOpacity="0.45" />
          <stop offset="0.35" stopColor="#4a3f2a" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('floor')}>
          <stop offset="0" stopColor="#000" stopOpacity="0.6" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('slate')}>
          <path d="M18 95V85a9 9 0 0 1 9-9h104a9 9 0 0 1 9 9v10z" />
        </clipPath>
        <clipPath id={id('arm')}>
          <rect x="18" y="55" width="122" height="19" rx="4" />
        </clipPath>
      </defs>
      <ellipse cx="100" cy="165" rx="92" ry="13" fill={`url(#${id('floor')})`} />
      <Art url={(name) => `url(#${id(name)})`} />
    </svg>
  );
}
