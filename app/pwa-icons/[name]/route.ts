import { createElement as h } from 'react';
import { ImageResponse } from 'next/og';

export const runtime = 'edge';

type RouteContext = {
  params: Promise<{ name: string }>;
};

const iconVariants: Record<string, { size: number; maskable: boolean }> = {
  'fmdg-launch-192-v2.png': { size: 192, maskable: false },
  'fmdg-launch-512-v2.png': { size: 512, maskable: false },
  'fmdg-maskable-192-v2.png': { size: 192, maskable: true },
  'fmdg-maskable-512-v2.png': { size: 512, maskable: true },
};

export async function GET(_request: Request, context: RouteContext) {
  const { name } = await context.params;
  const variant = iconVariants[name];
  if (!variant) return new Response('Not found', { status: 404 });

  const { size, maskable } = variant;
  const background = maskable ? '#172B3A' : '#F5F7F4';
  const tile = maskable ? '#244451' : '#FFFFFF';
  const outline = maskable ? '#C8E8D8' : '#174A4B';
  const accent = maskable ? '#6CE0A1' : '#079B55';
  const quiet = maskable ? '#45636A' : '#DCEBE6';

  const artwork = h(
    'svg',
    { xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: '0 0 160 160', fill: 'none' },
    h('rect', { width: 160, height: 160, rx: 38, fill: background }),
    h('circle', { cx: 80, cy: 80, r: 62, fill: maskable ? '#FFFFFF' : '#397D78', opacity: maskable ? 0.035 : 0.045 }),
    h('rect', { x: 35, y: 39, width: 90, height: 84, rx: 18, fill: tile, stroke: outline, strokeWidth: 7 }),
    h('path', { d: 'M57 30V48M103 30V48', stroke: outline, strokeWidth: 9, strokeLinecap: 'round' }),
    h('path', { d: 'M49 64H111', stroke: quiet, strokeWidth: 6, strokeLinecap: 'round' }),
    h('path', { d: 'M54 87L70 103L108 65', stroke: accent, strokeWidth: 11, strokeLinecap: 'round', strokeLinejoin: 'round' }),
    h('path', { d: 'M51 113H109', stroke: quiet, strokeWidth: 5, strokeLinecap: 'round', opacity: 0.9 }),
  );

  return new ImageResponse(artwork, {
    width: size,
    height: size,
    headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
