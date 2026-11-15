export interface SmokeBackgroundProps {
  className?: string;
}

/**
 * Restrained atmospheric background for Thoughts with Smoke.
 *
 * Implements subtle, calm gradient washes using 100% CSS.
 * Completely disables movement when prefers-reduced-motion is active.
 * Zero CPU loops, zero particle canvases, purely GPU-composited radial gradients.
 */
export function SmokeBackground({ className = '' }: SmokeBackgroundProps) {
  return (
    <div
      className={`fixed inset-0 pointer-events-none overflow-hidden -z-10 transition-opacity duration-700 ${className}`}
      aria-hidden="true"
    >
      {/* Light theme atmospheric wash */}
      <div className="absolute inset-0 dark:hidden smoke-gradient-light opacity-90" />

      {/* Dark theme atmospheric wash */}
      <div className="absolute inset-0 hidden dark:block smoke-gradient-dark opacity-95" />

      {/* Subtle brand glow accents in top right and bottom left */}
      <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-brand-orange/[0.035] dark:bg-brand-orange/[0.045] blur-3xl" />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-brand-grey/[0.04] dark:bg-brand-charcoal/[0.6] blur-3xl" />
    </div>
  );
}
