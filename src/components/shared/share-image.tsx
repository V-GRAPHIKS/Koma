import { ImageResponse } from 'next/og';
import { KOMA_MARK_PATHS } from '@/components/shared/koma-mark-paths';
import { resolveSiteUrl } from '@/lib/site-url';

export const SHARE_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

/** Picture shown with a shared link to one of the public pages. */
export function renderShareImage({
  heading,
  tagline,
  formats,
  glow,
}: {
  heading: string;
  tagline: string;
  formats: readonly { label: string; color: string }[];
  /** Colours of the light in the top right and bottom left corners. */
  glow: readonly [string, string];
}) {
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
          backgroundImage: `radial-gradient(circle at 86% 18%, ${glow[0]}, transparent 55%), radial-gradient(circle at 12% 84%, ${glow[1]}, transparent 55%)`,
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
            {heading}
          </div>
          <div
            style={{
              fontSize: '24px',
              color: '#B4B6C2',
              lineHeight: 1.35,
            }}
          >
            {tagline}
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
            {formats.map(({ label, color }) => (
              <div key={label} style={{ flex: 1, backgroundColor: color }} />
            ))}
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
              {formats.map(({ label, color }) => (
                <div
                  key={label}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <div
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '999px',
                      backgroundColor: color,
                    }}
                  />
                  <span>{label}</span>
                </div>
              ))}
            </div>

            <span style={{ color: '#FFFFFA', fontWeight: 700 }}>
              {resolveSiteUrl().host}
            </span>
          </div>
        </div>
      </div>
    ),
    { ...SHARE_IMAGE_SIZE },
  );
}
