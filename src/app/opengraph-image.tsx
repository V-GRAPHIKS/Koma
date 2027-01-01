import {
  renderShareImage,
  SHARE_IMAGE_SIZE,
} from '@/components/shared/share-image';

export const alt = 'Koma — Filmes, séries e animes num só sítio';
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return renderShareImage({
    heading: 'Os teus filmes, séries e animes, num só sítio.',
    tagline: 'Guarda, acompanha, dá nota e partilha. Grátis.',
    formats: [
      { label: 'Filmes', color: '#DF5B72' },
      { label: 'Séries', color: '#5896F0' },
      { label: 'Animes', color: '#C084FC' },
    ],
    glow: ['rgba(145, 47, 64, 0.34)', 'rgba(112, 38, 50, 0.28)'],
  });
}
