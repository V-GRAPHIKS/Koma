import { cacheLife } from 'next/cache';
import { fetchBookScores } from '@/lib/adapters/openlibrary.adapter';

/** A book on the banner. */
export interface BookBanner {
  /** Open Library work number. */
  id: string;
  year: number;
  author: string;
  title: Record<'pt' | 'en', string>;
  summary: Record<'pt' | 'en', string>;
  coverUrl: string | null;
  /** From 0 to 10. */
  score: number | null;
}

/** Open Library has no summaries in Portuguese, so these are written here. */
const BANNER_BOOKS: readonly Omit<BookBanner, 'coverUrl' | 'score'>[] = [
  {
    id: '893414',
    year: 1965,
    author: 'Frank Herbert',
    title: { pt: 'Dune', en: 'Dune' },
    summary: {
      pt: 'Paul Atreides chega a Arrakis, o planeta deserto que todos querem controlar, e descobre que o destino dele se decide na areia.',
      en: 'Paul Atreides arrives on Arrakis, the desert planet everyone wants to control, and finds his fate waiting in the sand.',
    },
  },
  {
    id: '1168083',
    year: 1949,
    author: 'George Orwell',
    title: { pt: '1984', en: '1984' },
    summary: {
      pt: 'Num país onde tudo é vigiado, Winston Smith começa um diário em segredo. Pensar por si próprio já é um crime.',
      en: 'In a country where everything is watched, Winston Smith starts a secret diary. Thinking for himself is already a crime.',
    },
  },
  {
    id: '27482',
    year: 1937,
    author: 'J.R.R. Tolkien',
    title: { pt: 'O Hobbit', en: 'The Hobbit' },
    summary: {
      pt: 'Bilbo Baggins só queria sossego, até treze anões e um feiticeiro o arrastarem para uma aventura com um dragão no fim.',
      en: 'Bilbo Baggins only wanted peace and quiet, until thirteen dwarves and a wizard pull him into an adventure with a dragon at the end.',
    },
  },
  {
    id: '27420',
    year: 1995,
    author: 'José Saramago',
    title: { pt: 'Ensaio sobre a Cegueira', en: 'Blindness' },
    summary: {
      pt: 'Uma cegueira branca espalha-se por uma cidade inteira. Só uma mulher continua a ver, e vê tudo o que os outros se tornam.',
      en: 'A white blindness spreads through a whole city. Only one woman can still see, and she sees everything the others become.',
    },
  },
  {
    id: '21745884',
    year: 2021,
    author: 'Andy Weir',
    title: { pt: 'Projeto Hail Mary', en: 'Project Hail Mary' },
    summary: {
      pt: 'Um homem acorda sozinho numa nave, sem se lembrar do nome. Aos poucos percebe que é a última esperança da Terra.',
      en: 'A man wakes up alone on a spaceship, unable to remember his name. Little by little he learns that he is Earth’s last hope.',
    },
  },
  {
    id: '82563',
    year: 1997,
    author: 'J. K. Rowling',
    title: {
      pt: 'Harry Potter e a Pedra Filosofal',
      en: 'Harry Potter and the Philosopher’s Stone',
    },
    summary: {
      pt: 'Harry vive num armário debaixo das escadas até ao dia em que uma carta lhe diz que é feiticeiro.',
      en: 'Harry lives in a cupboard under the stairs until the day a letter tells him that he is a wizard.',
    },
  },
  {
    id: '10263',
    year: 1943,
    author: 'Antoine de Saint-Exupéry',
    title: { pt: 'O Principezinho', en: 'The Little Prince' },
    summary: {
      pt: 'Um piloto perdido no deserto encontra um rapaz que veio de outro planeta e que faz as perguntas certas.',
      en: 'A pilot lost in the desert meets a boy from another planet who asks all the right questions.',
    },
  },
  {
    id: '17075811',
    year: 2011,
    author: 'Yuval Noah Harari',
    title: { pt: 'Sapiens', en: 'Sapiens' },
    summary: {
      pt: 'A história da nossa espécie, das primeiras fogueiras aos laboratórios de hoje, e das ideias que nos puseram a trabalhar juntos.',
      en: 'The story of our species, from the first campfires to today’s laboratories, and of the ideas that got us to work together.',
    },
  },
  {
    id: '8479867',
    year: 2007,
    author: 'Patrick Rothfuss',
    title: { pt: 'O Nome do Vento', en: 'The Name of the Wind' },
    summary: {
      pt: 'Kvothe, o mago mais famoso do seu tempo, esconde-se atrás de um balcão e aceita contar a verdade sobre a sua vida.',
      en: 'Kvothe, the most famous wizard of his time, hides behind a bar and agrees to tell the truth about his life.',
    },
  },
  {
    id: '66554',
    year: 1813,
    author: 'Jane Austen',
    title: { pt: 'Orgulho e Preconceito', en: 'Pride and Prejudice' },
    summary: {
      pt: 'Elizabeth Bennet decide que Mr. Darcy é insuportável. Darcy pensa o mesmo dela. Estão os dois enganados.',
      en: 'Elizabeth Bennet decides that Mr. Darcy is unbearable. He thinks the same of her. They are both wrong.',
    },
  },
];

/** Always the same books: only covers and scores depend on the catalogue. */
export async function getBookBanners(): Promise<BookBanner[]> {
  'use cache';

  try {
    const found = await fetchBookScores(BANNER_BOOKS.map((book) => book.id));
    cacheLife('days');
    return BANNER_BOOKS.map((book) => {
      const { coverUrl = null, rating = null } = found.get(book.id) ?? {};
      return { ...book, coverUrl, score: rating ? rating * 2 : null };
    });
  } catch (error) {
    console.error(
      '[getBookBanners] Open Library failed:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
    return BANNER_BOOKS.map((book) => ({
      ...book,
      coverUrl: null,
      score: null,
    }));
  }
}
