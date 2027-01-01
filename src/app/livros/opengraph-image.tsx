import {
  renderShareImage,
  SHARE_IMAGE_SIZE,
} from '@/components/shared/share-image';

export const alt = 'Koma — Os teus livros numa só estante';
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export default function BooksShareImage() {
  return renderShareImage({
    heading: 'Os teus livros, numa só estante.',
    tagline: 'Guarda o que queres ler, marca a página e dá a tua nota. Grátis.',
    formats: [
      { label: 'Livros', color: '#A3C95B' },
      { label: 'Mangás', color: '#EE7FC4' },
    ],
    glow: ['rgba(86, 114, 42, 0.4)', 'rgba(61, 82, 29, 0.34)'],
  });
}
