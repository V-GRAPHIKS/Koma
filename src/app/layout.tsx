import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Geist } from 'next/font/google';
import { PreferencesProvider } from '@/components/providers/preferences-provider';
import { LocalizedTitle } from '@/components/shared/localized-title';
import { MotionProvider } from '@/components/shared/motion-primitives';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { resolveSiteUrl } from '@/lib/site-url';
import './globals.css';

const bricolageDisplay = Bricolage_Grotesque({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
});

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

/** For shared links and search engines; the tab has a shorter title. */
const SHARE_TITLE = 'Koma — Filmes, séries e animes num só sítio';
const SITE_DESCRIPTION =
  'Guarda o que queres ver, acompanha cada episódio, dá a tua nota e partilha o teu perfil. Grátis.';

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: dictionaries.pt.pageTitles.home,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SHARE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: 'Koma',
    locale: 'pt_PT',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: SHARE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

/** Colours the browser bar of phones like the page. */
export const viewport: Viewport = {
  themeColor: '#080705',
};

const LOCALE_INIT_SCRIPT = `(function(){try{var l=localStorage.getItem('koma-locale');if(l==='en'||l==='pt'){document.documentElement.lang=l;}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="pt"
      suppressHydrationWarning
      className={`${bricolageDisplay.variable} ${geistSans.variable} dark h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: LOCALE_INIT_SCRIPT,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col overflow-x-clip bg-canvas font-sans text-ink selection:bg-accent/30 selection:text-ink">
        <PreferencesProvider>
          <LocalizedTitle />
          <MotionProvider>{children}</MotionProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
