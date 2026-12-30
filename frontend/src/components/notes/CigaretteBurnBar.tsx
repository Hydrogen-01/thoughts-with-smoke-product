export interface CigaretteBurnBarProps {
  /** 0 = fresh unsmoked (full length), 100 = smoked down to the cork filter */
  burnPercent: number;
  isLit?: boolean;
  isAshing?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * High-craft horizontal rolled cigarette visualization with realistic cylinder shading,
 * speckled honey-cork filter, metallic gold ring, glowing white-hot ember core,
 * charred ash edge, and delicate animated SVG curling smoke ribbon.
 */
export function CigaretteBurnBar({
  burnPercent,
  isLit = false,
  isAshing = false,
  compact = false,
  className = '',
}: CigaretteBurnBarProps) {
  const clamped = Math.max(0, Math.min(100, burnPercent));
  const paperRemainingPct = Math.max(14, 100 - clamped * 0.84);

  return (
    <div className={`relative w-full flex items-center select-none ${className}`}>
      {/* Recessed ashtray groove track */}
      <div
        className={`relative w-full flex items-center rounded-full bg-[#ded3c0] dark:bg-[#0e0907]/85 border border-brand-gold/30 dark:border-brand-gold/15 shadow-[inset_0_2px_6px_rgba(0,0,0,0.22)] dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)] ${
          compact ? 'h-5 p-[3px]' : 'h-8 p-1'
        }`}
      >
        {/* Fixed Honey-Cork Filter Tip */}
        <div
          className={`relative shrink-0 cork-filter-tip rounded-l-full shadow-[0_2px_6px_rgba(0,0,0,0.3)] ${
            compact ? 'w-12 h-full' : 'w-24 h-full'
          }`}
        >
          {/* Subtle top cylindrical highlight */}
          <span
            className="pointer-events-none absolute inset-x-1 top-[2px] h-[28%] rounded-full bg-gradient-to-b from-white/35 to-transparent"
            aria-hidden="true"
          />
          {/* Embossed metallic gold divider ring */}
          <span
            className="absolute right-0 inset-y-0 w-[3px] bg-gradient-to-b from-[#f7e2a8] via-[#c88d32] to-[#7c5215]"
            aria-hidden="true"
          />
        </div>

        {/* Ribbed Rolled Paper — physically shrinks as you type / smoke */}
        <div
          className="relative h-full stick-paper-horizontal transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-end shadow-[0_3px_10px_rgba(0,0,0,0.28)]"
          style={{
            width: `calc(${paperRemainingPct}% - ${compact ? '48px' : '96px'})`,
            minWidth: compact ? '20px' : '32px',
          }}
        >
          {/* Subtle cylindrical gloss along upper curve */}
          <span
            className="pointer-events-none absolute inset-x-0 top-[2px] h-[26%] bg-gradient-to-b from-white/60 to-transparent"
            aria-hidden="true"
          />

          {/* Tiny heritage burgundy crest printed near cork ring */}
          {!compact && paperRemainingPct > 32 && (
            <span
              className="absolute left-3.5 px-1.5 h-2.5 rounded-full crimson-ribbon border border-brand-gold-light/65 flex items-center justify-center opacity-90"
              aria-hidden="true"
            >
              <span className="w-2 h-[1px] bg-brand-ivory/80" />
            </span>
          )}

          {/* Charred ash cuff + glowing multi-stop ember core */}
          <div className="relative h-full flex items-center shrink-0">
            <span
              className={`h-full bg-gradient-to-r from-[#827b73] via-[#4a443f] to-[#231f1c] ${
                compact ? 'w-2' : 'w-3.5'
              }`}
              aria-hidden="true"
            />
            <span
              className={`h-full rounded-r-full transition-all duration-500 ${
                compact ? 'w-2' : 'w-3'
              } ${
                isAshing
                  ? 'bg-gradient-to-r from-[#6c655f] to-[#4e4843]'
                  : isLit
                    ? 'bg-gradient-to-r from-[#ff2e00] via-[#ff7b14] to-[#fff0a8] ember-glow'
                    : 'bg-gradient-to-r from-[#928a81] to-[#6d665f]'
              }`}
              aria-hidden="true"
            />

            {/* Delicate animated SVG curling smoke ribbon from tip */}
            {(isLit || isAshing) && (
              <svg
                viewBox="0 0 48 64"
                className="pointer-events-none absolute -right-4 -top-14 w-10 h-16 overflow-visible opacity-75"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="tws-smoke-grad" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stopColor="rgba(244,239,228,0.55)" />
                    <stop offset="55%" stopColor="rgba(218,208,192,0.28)" />
                    <stop offset="100%" stopColor="rgba(218,208,192,0)" />
                  </linearGradient>
                </defs>
                <path
                  d="M22 62 C 12 48, 34 38, 20 24 C 10 14, 28 8, 22 0"
                  fill="none"
                  stroke="url(#tws-smoke-grad)"
                  strokeWidth={isAshing ? '4.5' : '3'}
                  strokeLinecap="round"
                  className="animate-pulse"
                />
                <path
                  d="M24 62 C 30 50, 14 40, 26 26 C 34 16, 18 8, 26 0"
                  fill="none"
                  stroke="url(#tws-smoke-grad)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  opacity="0.6"
                />
              </svg>
            )}
          </div>
        </div>

        {/* Fine realistic ash trail left behind as paper burns shorter */}
        {clamped > 12 && (
          <div
            className="flex-1 flex items-center justify-end gap-1.5 pr-2.5 opacity-60 overflow-hidden"
            aria-hidden="true"
          >
            <span className="w-1.5 h-1 rounded-full bg-[#8b837b]" />
            <span className="w-2.5 h-[3px] rounded-full bg-[#645d56]" />
            {clamped > 38 && <span className="w-1 h-1 rounded-full bg-[#9d958c]" />}
            {clamped > 65 && <span className="w-2 h-1 rounded-full bg-[#575049]" />}
          </div>
        )}
      </div>
    </div>
  );
}
