import type { MetadataRoute } from 'next';

/** Lets phones and computers install Koma like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Koma',
    short_name: 'Koma',
    description:
      'Filmes, séries, animes, jogos e livros numa só biblioteca.',
    lang: 'pt',
    start_url: '/',
    display: 'standalone',
    background_color: '#080705',
    theme_color: '#080705',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        // Room around the mark: Android cuts these to its own shape.
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
