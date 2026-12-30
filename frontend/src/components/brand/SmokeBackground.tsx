export interface SmokeBackgroundProps {
  className?: string;
}

/**
 * Atmospheric heritage background for Thoughts with Smoke.
 * Subtle rising GPU-composited smoke wisps and warm gold/crimson ember washes.
 * Zero JS loops, zero canvas overhead, respects prefers-reduced-motion.
 */
export function SmokeBackground({ className = '' }: SmokeBackgroundProps) {
  return (
    <div
      className={`fixed inset-0 pointer-events-none overflow-hidden -z-10 transition-opacity duration-700 ${className}`}
      aria-hidden="true"
    >
      {/* Light theme cigarette-paper ivory + honey-cork gold gradient */}
      <div className="absolute inset-0 dark:hidden smoke-gradient-light opacity-100" />

      {/* Dark theme toasted tobacco + glowing honey-cork + crimson ember gradient */}
      <div className="absolute inset-0 hidden dark:block smoke-gradient-dark opacity-100" />

      {/* Subtle horizontal ribbed cigarette-paper texture whisper */}
      <div
        className="absolute inset-0 opacity-[0.045] dark:opacity-[0.04]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(132, 92, 42, 0.5) 0px, rgba(132, 92, 42, 0.5) 1px, transparent 1px, transparent 6px)',
        }}
      />

      {/* Ambient honey-cork gold & crimson ember corner washes */}
      <div className="absolute -top-36 -left-32 w-[560px] h-[560px] rounded-full bg-brand-cork/[0.24] dark:bg-brand-cork/[0.2] blur-[120px]" />
      <div className="absolute -bottom-40 -right-32 w-[520px] h-[520px] rounded-full bg-brand-crimson/[0.11] dark:bg-brand-crimson/[0.2] blur-[130px]" />
      <div className="absolute top-[28%] right-[18%] w-[420px] h-[420px] rounded-full bg-brand-gold-light/[0.28] dark:bg-brand-gold/[0.1] blur-[120px]" />

      {/* Soft rising smoke plumes */}
      <div
        className="absolute bottom-[-12%] left-[12%] w-64 h-[520px] rounded-full bg-gradient-to-t from-brand-gold-light/25 via-brand-grey/15 to-transparent dark:from-brand-gold-light/10 dark:via-white/[0.04] dark:to-transparent blur-3xl animate-smoke-rise"
      />
      <div
        className="absolute bottom-[-16%] right-[16%] w-72 h-[560px] rounded-full bg-gradient-to-t from-brand-gold/20 via-brand-grey/12 to-transparent dark:from-brand-gold/10 dark:via-white/[0.035] dark:to-transparent blur-3xl animate-smoke-rise-alt"
        style={{ animationDelay: '-6s' }}
      />
      <div
        className="absolute bottom-[-14%] left-[48%] w-56 h-[480px] rounded-full bg-gradient-to-t from-brand-ivory/40 via-brand-grey/10 to-transparent dark:from-brand-gold-light/8 dark:via-white/[0.03] dark:to-transparent blur-3xl animate-smoke-rise"
        style={{ animationDelay: '-11s', animationDuration: '20s' }}
      />
    </div>
  );
}
