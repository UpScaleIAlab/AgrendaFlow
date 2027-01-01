import Image from 'next/image';

type BrandLogoProps = {
  variant?: 'dark' | 'light';
  className?: string;
  compact?: boolean;
  responsive?: boolean;
};

/**
 * Shared FM Digital Growth Agenda identity.
 * "dark" is intended for light surfaces; "light" is intended for dark surfaces.
 */
export function BrandLogo({
  variant = 'dark',
  className = '',
  compact = false,
}: BrandLogoProps) {
  const src = variant === 'light' ? '/fmdg-logo-light.svg' : '/fmdg-logo.svg';

  return (
    <Image
      src={src}
      alt="FM Digital Growth Agenda, by FM Digital"
      width={760}
      height={160}
      priority
      unoptimized
      className={[
        'block h-auto max-w-full',
        compact ? 'w-[205px]' : '',
        className,
      ].filter(Boolean).join(' ')}
      draggable={false}
    />
  );
}
