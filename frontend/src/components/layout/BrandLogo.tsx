'use client';

import Image from 'next/image';

interface BrandLogoProps {
  variant?: 'mark' | 'full';
  surface?: 'dark' | 'light';
  size?: 'sm' | 'md';
  subtitle?: string;
  hideTextOnMobile?: boolean;
}

/**
 * Shared TalentHub brand mark and full horizontal wordmark using the official assets.
 */
export function BrandLogo({
  variant = 'mark',
  surface = 'dark',
  size = 'md',
  subtitle,
  hideTextOnMobile = false,
}: BrandLogoProps) {
  if (variant === 'full') {
    return (
      <Image
        src="/logo-full.png"
        alt="TalentHub"
        width={730}
        height={224}
        priority
        className={size === 'sm' ? 'h-8 w-auto object-contain sm:h-9' : 'h-10 w-auto object-contain sm:h-11'}
      />
    );
  }

  const iconSizeClass = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textClass = size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 font-bold">
      <Image
        src="/logo-mark.png"
        alt="TalentHub"
        width={176}
        height={176}
        priority
        className={`${iconSizeClass} shrink-0 rounded-xl object-contain ${
          surface === 'dark' ? 'ring-1 ring-white/15 shadow-sm' : 'shadow-sm'
        }`}
      />
      <span className={`leading-none ${hideTextOnMobile ? 'hidden sm:inline' : ''}`}>
        <span className={`${textClass} tracking-tight ${surface === 'dark' ? 'text-white' : 'text-[#0F2147]'}`}>
          Talent
        </span>
        <span className={`${textClass} tracking-tight text-[#F97316]`}>Hub</span>
        {subtitle && (
          <span className="mt-0.5 block text-[10px] font-medium text-slate-400">{subtitle}</span>
        )}
      </span>
    </span>
  );
}
