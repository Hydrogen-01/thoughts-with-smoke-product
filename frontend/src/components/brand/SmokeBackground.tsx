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
      {/* Light theme parchment + gold wash */}
      <div className="absolute inset-0 dark:hidden smoke-gradient-light opacity-95" />

      {/* Dark theme smoked obsidian + gold/crimson wash */}
      <div className="absolute inset-0 hidden dark:block smoke-gradient-dark opacity-100" />

      {/* Ambient corner foil & ember glows */}
      <div className="absolute -top-36 -right-36 w-[520px] h-[520px] rounded-full bg-brand-gold/[0.14] dark:bg-brand-gold/[0.09] blur-[110px]" />
      <div className="absolute -bottom-40 -left-32 w-[460px] h-[460px] rounded-full bg-brand-crimson/[0.06] dark:bg-brand-crimson/[0.1] blur-[120px]" />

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
