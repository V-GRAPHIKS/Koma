import { hashText } from '@/lib/books/spine-layout';

/** The main colours of each picture in `public/posters`, in order. */
const PICTURES = [
  { background: '#5a1526', accent: '#ff9aac' },
  { background: '#141a4d', accent: '#c9c2ff' },
  { background: '#12315f', accent: '#bfe0ff' },
  { background: '#24471a', accent: '#d6f0a4' },
  { background: '#0c4442', accent: '#a5fff0' },
  { background: '#6b1a52', accent: '#ffd3ec' },
  { background: '#5c3608', accent: '#ffe3a3' },
  { background: '#2b1257', accent: '#d3b5ff' },
] as const;

/** A picture for a title without a cover: always the same for each title. */
export function getNoCover(seed: string) {
  const index = hashText(seed) % PICTURES.length;
  return { url: `/posters/${index + 1}.svg`, ...PICTURES[index] };
}
