import { Cinzel, Oswald, Playfair_Display } from 'next/font/google';

const serif = Playfair_Display({
  variable: '--font-book-serif',
  subsets: ['latin'],
  weight: '700',
  preload: false,
});
const display = Cinzel({
  variable: '--font-book-display',
  subsets: ['latin'],
  weight: '700',
  preload: false,
});
const condensed = Oswald({
  variable: '--font-book-condensed',
  subsets: ['latin'],
  weight: '600',
  preload: false,
});

/** Title fonts of the spines, for the element that holds the books. */
export const BOOK_FONT_VARIABLES = `${serif.variable} ${display.variable} ${condensed.variable}`;
