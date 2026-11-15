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
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 select-none">
      <SmokeBackground />

      {/* Floating Theme Toggle top-right */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle />
      </div>

      <div
        className={cn(
          'relative z-10 w-full max-w-[440px] rounded-3xl border border-border/80 bg-card/85 dark:bg-card/90 backdrop-blur-xl p-6 sm:p-8 shadow-2xl shadow-brand-charcoal/5 dark:shadow-black/40 text-card-foreground flex flex-col',
          className
        )}
        data-testid="auth-card"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <BrandLogo size={42} showText={true} showTagline={true} className="justify-center mb-4" />
          <h1 className="font-sans font-bold text-xl sm:text-2xl tracking-tight text-foreground">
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
          <div className="mt-6 pt-5 border-t border-border/60 text-center text-xs text-muted-foreground">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
