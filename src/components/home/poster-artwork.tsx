/** Drawn covers, for titles without a picture. */
export const CATALOG_CARD_VISUALS: Record<
  string,
  {
    gradient: string;
    motif:
      'astral' | 'eclipse' | 'corridor' | 'threads' | 'horizon' | 'botanical';
  }
> = {
  frieren: {
    gradient: 'from-[#180E25] via-[#3F1F5C] to-[#702632]',
    motif: 'astral',
  },
  'dune-2': {
    gradient: 'from-[#1A0A0B] via-[#702632] to-[#B57C14]',
    motif: 'eclipse',
  },
  severance: {
    gradient: 'from-[#0A131E] via-[#1B3A57] to-[#40434E]',
    motif: 'corridor',
  },
  'past-lives': {
    gradient: 'from-[#141321] via-[#3A2742] to-[#912F40]',
    motif: 'threads',
  },
  shogun: {
    gradient: 'from-[#150B0E] via-[#531E29] to-[#40434E]',
    motif: 'horizon',
  },
  apothecary: {
    gradient: 'from-[#12161E] via-[#4C2446] to-[#912F40]',
    motif: 'botanical',
  },
};

export function PosterArtworkSvg({
  motif,
}: {
  motif:
    'astral' | 'eclipse' | 'corridor' | 'threads' | 'horizon' | 'botanical';
}) {
  if (motif === 'eclipse') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 270"
        className="absolute inset-0 h-full w-full opacity-90"
      >
        <circle cx="90" cy="102" r="44" fill="#EAB34B" fillOpacity="0.24" />
        <circle cx="96" cy="102" r="36" fill="#080705" fillOpacity="0.9" />
        <path
          d="M0 198 Q64 166 180 210 L180 270 L0 270 Z"
          fill="#120708"
          fillOpacity="0.72"
        />
        <path
          d="M0 222 Q98 190 180 230 L180 270 L0 270 Z"
          fill="#080705"
          fillOpacity="0.88"
        />
      </svg>
    );
  }

  if (motif === 'corridor') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 270"
        className="absolute inset-0 h-full w-full opacity-85"
      >
        <rect
          x="32"
          y="42"
          width="116"
          height="186"
          fill="none"
          stroke="#FFFFFA"
          strokeOpacity="0.22"
          strokeWidth="1.4"
        />
        <rect
          x="56"
          y="72"
          width="68"
          height="128"
          fill="none"
          stroke="#5896F0"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <line
          x1="90"
          y1="26"
          x2="90"
          y2="244"
          stroke="#FFFFFA"
          strokeOpacity="0.24"
          strokeWidth="1.2"
        />
        <circle cx="90" cy="136" r="14" fill="#5896F0" fillOpacity="0.32" />
      </svg>
    );
  }

  if (motif === 'astral') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 270"
        className="absolute inset-0 h-full w-full opacity-90"
      >
        <circle
          cx="90"
          cy="112"
          r="50"
          fill="none"
          stroke="#C084FC"
          strokeOpacity="0.36"
          strokeWidth="1.4"
        />
        <circle
          cx="90"
          cy="112"
          r="30"
          fill="none"
          stroke="#EAB34B"
          strokeOpacity="0.45"
          strokeDasharray="4 4"
          strokeWidth="1.2"
        />
        <path
          d="M90 54 L96 106 L142 112 L96 118 L90 170 L84 118 L38 112 L84 106 Z"
          fill="#FFFFFA"
          fillOpacity="0.34"
        />
      </svg>
    );
  }

  if (motif === 'horizon') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 270"
        className="absolute inset-0 h-full w-full opacity-85"
      >
        <circle cx="90" cy="96" r="34" fill="#912F40" fillOpacity="0.55" />
        <line
          x1="16"
          y1="140"
          x2="164"
          y2="140"
          stroke="#FFFFFA"
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />
        <path
          d="M28 176 L90 124 L152 176 L152 270 L28 270 Z"
          fill="#080705"
          fillOpacity="0.72"
        />
      </svg>
    );
  }

  if (motif === 'botanical') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 180 270"
        className="absolute inset-0 h-full w-full opacity-85"
      >
        <circle
          cx="90"
          cy="118"
          r="46"
          fill="none"
          stroke="#DF5B72"
          strokeOpacity="0.38"
          strokeWidth="1.4"
        />
        <path
          d="M90 66 C118 96, 118 140, 90 170 C62 140, 62 96, 90 66 Z"
          fill="#EAB34B"
          fillOpacity="0.22"
        />
        <circle cx="90" cy="118" r="8" fill="#FFFFFA" fillOpacity="0.6" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 270"
      className="absolute inset-0 h-full w-full opacity-85"
    >
      <path
        d="M18 205 C62 118, 118 118, 162 64"
        fill="none"
        stroke="#EAB34B"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <path
        d="M18 68 C70 132, 112 138, 162 206"
        fill="none"
        stroke="#FFFFFA"
        strokeOpacity="0.3"
        strokeWidth="1.5"
      />
      <circle cx="90" cy="136" r="7" fill="#DF5B72" fillOpacity="0.88" />
    </svg>
  );
}
