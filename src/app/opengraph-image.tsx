import { ImageResponse } from 'next/og';
import { KOMA_MARK_PATHS } from '@/components/shared/koma-mark-paths';
import { resolveSiteUrl } from '@/lib/site-url';

export const alt = 'Koma — Filmes, séries e animes num só sítio';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#080705',
          backgroundImage:
            'radial-gradient(circle at 86% 18%, rgba(145, 47, 64, 0.34), transparent 55%), radial-gradient(circle at 12% 84%, rgba(112, 38, 50, 0.28), transparent 55%)',
          color: '#FFFFFA',
          padding: '56px 64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <svg
              width="50"
              height="50"
              viewBox="0 0 40 40"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {KOMA_MARK_PATHS.map((path) => (
                <path key={path.d} {...path} />
              ))}
            </svg>
            <div style={{ display: 'flex', alignItems: 'flex-start' }}>
              <span
                style={{
                  fontSize: '34px',
                  fontWeight: 800,
                  letterSpacing: '-0.04em',
                  color: '#FFFFFA',
                  lineHeight: 1,
                }}
              >
                KO
              </span>
              <span
                style={{
                  fontSize: '34px',
                  fontWeight: 800,
                  letterSpacing: '-0.04em',
                  color: '#DF5B72',
                  lineHeight: 1,
                }}
              >
                MA
              </span>
            </div>
          </div>

        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '22px',
            maxWidth: '1000px',
          }}
        >
          <div
            style={{
              fontSize: '66px',
              fontWeight: 800,
              letterSpacing: '-0.035em',
              color: '#FFFFFA',
              lineHeight: 1.06,
            }}
          >
            Os teus filmes, séries e animes, num só sítio.
          </div>
          <div
            style={{
              fontSize: '24px',
              color: '#B4B6C2',
              lineHeight: 1.35,
            }}
          >
            Guarda, acompanha, dá nota e partilha. Grátis.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div
            style={{
              display: 'flex',
              height: '10px',
              width: '100%',
              borderRadius: '999px',
              overflow: 'hidden',
              backgroundColor: '#181920',
            }}
          >
            <div style={{ flex: 1, backgroundColor: '#DF5B72' }} />
            <div style={{ flex: 1, backgroundColor: '#5896F0' }} />
            <div style={{ flex: 1, backgroundColor: '#C084FC' }} />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '16px',
              color: '#B4B6C2',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '26px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '999px',
                    backgroundColor: '#DF5B72',
                  }}
                />
                <span>Filmes</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '999px',
                    backgroundColor: '#5896F0',
                  }}
                />
                <span>Séries</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '999px',
                    backgroundColor: '#C084FC',
                  }}
                />
                <span>Animes</span>
              </div>
            </div>

            <span style={{ color: '#FFFFFA', fontWeight: 700 }}>
              {resolveSiteUrl().host}
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
