import { SmokeBackground } from '@/components/brand/SmokeBackground';

export function AuthLoadingSplash() {
  return (
    <div
      className="relative min-h-screen w-full flex flex-col items-center justify-center p-6 select-none bg-background text-foreground"
      data-testid="auth-loading-splash"
      role="status"
      aria-live="polite"
    >
      <SmokeBackground />

      <div className="relative z-10 flex flex-col items-center text-center space-y-4">
        {/* Pulsing Brand Emblem */}
        <div className="relative flex items-center justify-center">
          <div className="absolute inset-0 rounded-2xl bg-brand-orange/20 dark:bg-brand-orange/15 blur-xl animate-pulse" />
          <svg
            viewBox="0 0 40 40"
            width={52}
            height={52}
            className="relative shrink-0 rounded-2xl shadow-md animate-pulse"
            aria-hidden="true"
          >
            <rect width="40" height="40" rx="11" fill="#212121" />
            <path
              d="M20.5 20C13 16.5 25.5 12.5 18.5 6.5"
              fill="none"
              stroke="#9A9CA0"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <rect x="9" y="24" width="22" height="8" rx="4" fill="#F2F3F4" />
            <rect x="21" y="24" width="10" height="8" rx="4" fill="#F48037" />
          </svg>
        </div>

        {/* Wordmark and contemplative tagline */}
        <div className="space-y-1">
          <h2 className="font-sans font-bold text-lg tracking-tight text-foreground">
            Thoughts<span className="text-brand-orange font-normal"> with</span> Smoke
          </h2>
          <p className="font-sans text-xs text-muted-foreground font-medium tracking-wide">
            Where Thoughts Take Shape.
          </p>
        </div>

        {/* Accessible screen-reader notice */}
        <span className="sr-only">Loading application session...</span>
      </div>
    </div>
  );
}
