import React from 'react';

interface CountryFlagProps {
  code?: string;
  flag?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  xs: { svg: 'w-4 h-3', text: 'text-sm leading-none' },
  sm: { svg: 'w-[18px] h-[13px]', text: 'text-base leading-none' },
  md: { svg: 'w-6 h-[17px]', text: 'text-xl leading-none' },
  lg: { svg: 'w-7 h-5', text: 'text-2xl leading-none' },
};

export const SyriaNewFlagSvg: React.FC<{ className?: string }> = ({
  className = 'w-[18px] h-[13px]',
}) => (
  <svg
    viewBox="0 0 36 24"
    className={`inline-block shrink-0 rounded-[2px] border border-black/15 dark:border-white/20 ${className}`}
    role="img"
    aria-label="علم سوريا"
  >
    {/* Top Green Stripe */}
    <rect x="0" y="0" width="36" height="8" fill="#007A3D" />
    {/* Middle White Stripe */}
    <rect x="0" y="8" width="36" height="8" fill="#FFFFFF" />
    {/* Bottom Black Stripe */}
    <rect x="0" y="16" width="36" height="8" fill="#000000" />
    {/* 3 Red Five-Pointed Stars Horizontally Aligned */}
    {[9.5, 18, 26.5].map((cx) => (
      <polygon
        key={cx}
        points={`${cx},9.3 ${cx + 0.65},11.2 ${cx + 2.6},11.2 ${cx + 1.05},12.35 ${cx + 1.65},14.25 ${cx},13.1 ${cx - 1.65},14.25 ${cx - 1.05},12.35 ${cx - 2.6},11.2 ${cx - 0.65},11.2`}
        fill="#CE1126"
      />
    ))}
  </svg>
);

export const CountryFlag: React.FC<CountryFlagProps> = ({
  code,
  flag,
  className = '',
  size = 'sm',
}) => {
  const isSyria =
    code?.toUpperCase() === 'SY' || flag === '🇸🇾' || flag === 'SY';

  if (isSyria) {
    return <SyriaNewFlagSvg className={`${SIZE_CLASSES[size].svg} ${className}`} />;
  }

  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size].text} ${className}`}>
      {flag || ''}
    </span>
  );
};
