import { type ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { SmokeBackground } from '@/components/brand/SmokeBackground';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { cn } from '@/lib/utils';

export interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
  className,
}: AuthCardProps) {
  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 select-none overflow-x-hidden">
      <SmokeBackground />

      {/* Subtle gold ambient spotlight behind the card */}
      <div
        className="pointer-events-none fixed inset-0 flex items-center justify-center -z-10"
        aria-hidden="true"
      >
        <div className="w-[560px] h-[560px] rounded-full bg-brand-gold/[0.11] dark:bg-brand-gold/[0.08] blur-[120px]" />
      </div>

      {/* Floating Theme Toggle top-right */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle />
      </div>

      {/* Clean, focused luxury Auth Card — the 3D box is the reveal after sign-in */}
      <div
        className={cn(
          'relative z-10 w-full max-w-[440px] mx-auto rounded-3xl border border-brand-gold/35 bg-card/90 dark:bg-card/92 backdrop-blur-xl overflow-hidden shadow-[0_32px_70px_-24px_rgba(32,20,6,0.38)] dark:shadow-[0_36px_80px_-22px_rgba(0,0,0,0.85)] text-card-foreground flex flex-col ribbed-paper animate-fade-in',
          className
        )}
        data-testid="auth-card"
      >
        {/* Honey-cork & crimson heritage top seal */}
        <div className="h-2.5 w-full cork-tip-band" aria-hidden="true" />
        <div className="h-[3px] w-full crimson-ribbon" aria-hidden="true" />

        <div className="p-6 sm:p-8 flex flex-col flex-1">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <BrandLogo size={44} showText={true} showTagline={true} className="justify-center mb-4" />
            <h1 className="font-serif font-bold text-2xl sm:text-3xl tracking-wide text-foreground">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground font-sans max-w-xs">
                {subtitle}
              </p>
            )}
          </div>

          {/* Card Content */}
          <div className="flex-1 select-text">{children}</div>

          {/* Card Footer */}
          {footer && (
            <div className="mt-6 pt-5 border-t border-brand-gold/25 text-center text-xs text-muted-foreground">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
