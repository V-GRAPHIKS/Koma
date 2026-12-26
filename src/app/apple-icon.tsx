import { ImageResponse } from 'next/og';
import { KOMA_MARK_PATHS } from '@/components/shared/koma-mark-paths';

export const size = {
  width: 180,
  height: 180,
};
export const contentType = 'image/png';

export default function AppleIcon() {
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
          backgroundImage:
            'radial-gradient(circle at 28% 22%, rgba(145, 47, 64, 0.36), transparent 64%), radial-gradient(circle at 80% 82%, rgba(112, 38, 50, 0.32), transparent 62%)',
        }}
      >
        <svg
          width="132"
          height="132"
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
