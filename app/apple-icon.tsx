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
          background: '#F5F7F4',
        }}
      >
        <svg width="132" height="132" viewBox="0 0 160 160" fill="none">
          <rect width="160" height="160" rx="38" fill="#F5F7F4"/>
          <rect x="35" y="39" width="90" height="84" rx="18" fill="#FFFFFF" stroke="#174A4B" strokeWidth="7"/>
          <path d="M57 30V48M103 30V48" stroke="#174A4B" strokeWidth="9" strokeLinecap="round"/>
          <path d="M49 64H111" stroke="#DCEBE6" strokeWidth="6" strokeLinecap="round"/>
          <path d="M54 87L70 103L108 65" stroke="#079B55" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M51 113H109" stroke="#DCEBE6" strokeWidth="5" strokeLinecap="round"/>
        </svg>
      </div>
    ),
    { ...size },
  );
}
