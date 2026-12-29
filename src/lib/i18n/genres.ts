import type { Locale } from './types';

/** Open Library and AniList only have their genres in English. */
const GENRES_PT: Record<string, string> = {
  'Science fiction': 'Ficção científica',
  Fantasy: 'Fantasia',
  Horror: 'Terror',
  Mystery: 'Mistério',
  Thriller: 'Thriller',
  Romance: 'Romance',
  'Historical fiction': 'Ficção histórica',
  Comics: 'Banda desenhada',
  Manga: 'Mangá',
  Programming: 'Programação',
  Cooking: 'Culinária',
  Business: 'Negócios',
  Science: 'Ciência',
  Art: 'Arte',
  Travel: 'Viagens',
  Religion: 'Religião',
  "Children's books": 'Infantil',
  Poetry: 'Poesia',
  Biography: 'Biografia',
  Philosophy: 'Filosofia',
  Psychology: 'Psicologia',
  'Young adult': 'Jovem adulto',
  Classics: 'Clássicos',
  History: 'História',
  Fiction: 'Ficção',
  Action: 'Ação',
  Adventure: 'Aventura',
  Comedy: 'Comédia',
  Drama: 'Drama',
  Ecchi: 'Ecchi',
  'Mahou Shoujo': 'Raparigas mágicas',
  Mecha: 'Mecha',
  Music: 'Música',
  Psychological: 'Psicológico',
  'Sci-Fi': 'Ficção científica',
  'Slice of Life': 'Quotidiano',
  Sports: 'Desporto',
  Supernatural: 'Sobrenatural',
};

/** Genres that already come translated stay as they are. */
export function translateGenre(genre: string, locale: Locale): string {
  return locale === 'pt' ? (GENRES_PT[genre] ?? genre) : genre;
}
