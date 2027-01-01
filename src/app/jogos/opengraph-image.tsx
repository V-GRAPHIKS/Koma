import {
  renderShareImage,
  SHARE_IMAGE_SIZE,
} from '@/components/shared/share-image';

export const alt = 'Koma — Os teus jogos numa só coleção';
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export default function GamesShareImage() {
  return renderShareImage({
    heading: 'Os teus jogos, numa só coleção.',
    tagline: 'Abre a caixa, vê o trailer e guarda o que queres jogar. Grátis.',
    formats: [
      { label: 'Jogos', color: '#4FC3B0' },
    ],
    glow: ['rgba(31, 117, 103, 0.4)', 'rgba(22, 79, 70, 0.34)'],
  });
}
