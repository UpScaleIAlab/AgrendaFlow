import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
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
          background: '#F4F8F5',
          borderRadius: 42,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 116,
            height: 104,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#FFFFFF',
            border: '11px solid #07534D',
            borderRadius: 23,
          }}
        >
          <div style={{ position: 'absolute', top: -22, left: 20, width: 12, height: 27, background: '#07534D', borderRadius: 8 }} />
          <div style={{ position: 'absolute', top: -22, right: 20, width: 12, height: 27, background: '#07534D', borderRadius: 8 }} />
          <div style={{ position: 'absolute', left: 28, top: 42, width: 14, height: 39, background: '#079B55', borderRadius: 8, transform: 'rotate(-45deg)' }} />
          <div style={{ position: 'absolute', left: 53, top: 27, width: 14, height: 68, background: '#079B55', borderRadius: 8, transform: 'rotate(45deg)' }} />
          <div style={{ position: 'absolute', right: 7, bottom: 8, display: 'flex', alignItems: 'flex-end', gap: 4 }}>
            <div style={{ width: 9, height: 12, background: '#83D9A7', borderRadius: 3 }} />
            <div style={{ width: 9, height: 22, background: '#55C98A', borderRadius: 3 }} />
            <div style={{ width: 9, height: 34, background: '#079B55', borderRadius: 3 }} />
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
