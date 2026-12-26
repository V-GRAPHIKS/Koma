import { ImageResponse } from 'next/og';
import { KOMA_MARK_PATHS } from '@/components/shared/koma-mark-paths';

export const size = {
  width: 64,
  height: 64,
};
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#080705',
          borderRadius: '14px',
        }}
      >
        <svg
          width="56"
          height="56"
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {KOMA_MARK_PATHS.map((path) => (
            <path key={path.d} {...path} />
          ))}
        </svg>
      </div>
    ),
    { ...size },
  );
}
