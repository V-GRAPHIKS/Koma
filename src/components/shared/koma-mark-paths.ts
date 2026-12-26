/**
 * The Koma mark on a 40x40 viewBox: three slanted manga panels ("koma"), one
 * per format, with a play triangle in the tall one. Shared by the on-page logo,
 * the favicons and the OpenGraph images.
 */
function panel(d: string, color: string, strokeWidth = 3) {
  return {
    d,
    fill: color,
    stroke: color,
    strokeWidth,
    strokeLinejoin: 'round' as const,
  };
}

export const KOMA_MARK_PATHS = [
  panel('M4.5 4.5H17.8L12.8 35.5H4.5Z', '#C2465C'),
  panel('M23.6 4.5H35.5V17H21.6Z', '#FFFFFA'),
  panel('M20.9 23H35.5V35.5H18.9Z', '#912F40'),
  panel('M7.4 16.2L12.6 20L7.4 23.8Z', '#FFFFFA', 1.4),
];
