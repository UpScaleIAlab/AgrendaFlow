import Image from 'next/image';

type BrandLogoProps = {
  variant?: 'dark' | 'light';
  className?: string;
  compact?: boolean;
  responsive?: boolean;
};

export function BrandLogo({ variant = 'dark', className = '', compact = false, responsive = false }: BrandLogoProps) {
  const light = variant === 'light';
  const mainColor = light ? 'text-white' : 'text-[#172B3A]';
  const accentColor = light ? 'text-[#A9D1C7]' : 'text-[#218A52]';
  const symbol = light ? '/agenda-flow-symbol-light.svg' : '/agenda-flow-symbol.svg';

  const iconSize = compact ? 42 : 58;
  const iconClass = compact
    ? 'h-10 w-10 shrink-0'
    : responsive
      ? 'h-10 w-10 shrink-0 sm:h-12 sm:w-12'
      : 'h-11 w-11 shrink-0 sm:h-12 sm:w-12';

  const titleSize = compact
    ? 'text-[15px] sm:text-[16px]'
    : responsive
      ? 'text-[clamp(17px,4.5vw,28px)] sm:text-[32px]'
      : 'text-[29px] sm:text-[34px]';

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} role="img" aria-label="FM Digital Growth Agenda by FM Digital">
      <Image
        src={symbol}
        alt=""
        aria-hidden
        width={iconSize}
        height={iconSize}
        priority
        className={iconClass}
      />
      <span className="flex min-w-0 flex-col">
        <span className={`whitespace-nowrap font-bold tracking-[-.045em] ${titleSize} ${mainColor}`}>
          FM <span className={accentColor}>Digital Growth</span>
        </span>
        <span className={`mt-0.5 whitespace-nowrap font-semibold tracking-[.08em] ${compact ? 'text-[7px]' : responsive ? 'text-[8px] sm:text-[9px] tracking-[.12em]' : 'text-[9px] tracking-[.12em]'} ${light ? 'text-white/75' : 'text-[#718087]'}`}>
          <span className={accentColor}>AGENDA</span> · by FM Digital
        </span>
      </span>
    </span>
  );
}
