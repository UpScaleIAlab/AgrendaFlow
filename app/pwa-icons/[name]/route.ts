import { createElement as h } from 'react';
import { ImageResponse } from 'next/og';

export const runtime = 'edge';

type RouteContext = {
  params: Promise<{ name: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { name } = await context.params;
  const size = name.endsWith('192.png') ? 192 : name.endsWith('512.png') ? 512 : 0;
  if (!size) return new Response('Not found', { status: 404 });

  const maskable = name.startsWith('icon-maskable-');
  const background = maskable ? '#172F3A' : '#F4F8F5';
  const card = maskable ? '#203B43' : '#FFFFFF';
  const outline = maskable ? '#DDEBE5' : '#07534D';
  const accent = maskable ? '#39C77D' : '#079B55';

  const artwork = h(
    'svg',
    { xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: '0 0 160 160', fill: 'none' },
    h('rect', { width: 160, height: 160, rx: 34, fill: background }),
    h('rect', { x: 23, y: 38, width: 114, height: 100, rx: 21, fill: card, stroke: outline, strokeWidth: 9 }),
    h('path', { d: 'M48 23V48M112 23V48', stroke: outline, strokeWidth: 10, strokeLinecap: 'round' }),
    h('path', { d: 'M45 82L61 97L89 67', stroke: accent, strokeWidth: 10, strokeLinecap: 'round', strokeLinejoin: 'round' }),
    h('path', { d: 'M25 120C58 123 86 102 133 65', stroke: accent, strokeWidth: 9, strokeLinecap: 'round' }),
    h('path', { d: 'M115 67L135 61L130 82', stroke: accent, strokeWidth: 8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
    h('rect', { x: 79, y: 116, width: 12, height: 15, rx: 3, fill: maskable ? '#A4E8BF' : '#83D9A7' }),
    h('rect', { x: 97, y: 101, width: 12, height: 30, rx: 3, fill: maskable ? '#6AD79A' : '#55C98A' }),
    h('rect', { x: 115, y: 83, width: 12, height: 48, rx: 3, fill: accent }),
  );

  return new ImageResponse(artwork, {
    width: size,
    height: size,
    headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
