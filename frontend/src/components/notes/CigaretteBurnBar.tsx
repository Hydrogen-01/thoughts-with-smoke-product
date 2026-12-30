export interface CigaretteBurnBarProps {
  /** 0 = fresh unsmoked (full length), 100 = smoked down to the cork filter */
  burnPercent: number;
  isLit?: boolean;
  isInhaling?: boolean;
  isAshing?: boolean;
  exhaleKey?: number;
  compact?: boolean;
  className?: string;
}

/**
 * High-craft horizontal rolled cigarette visualization:
 * - Truly shrinks from 100% paper down to 6% smoked bud right against the cork ring.
 * - Glowing multi-stop ember flares bright white-hot orange during inhales.
 * - Emits continuous curling SVG smoke from the lit tip, billowing exhale plumes
 *   after each drag, falling ash crumbs, and accumulating grey ash trail behind the tip.
 */
export function CigaretteBurnBar({
  burnPercent,
  isLit = false,
  isInhaling = false,
  isAshing = false,
  exhaleKey = 0,
  compact = false,
  className = '',
}: CigaretteBurnBarProps) {
  const clamped = Math.max(0, Math.min(100, burnPercent));
  // Real linear shrinkage of the paper portion itself: 100% full -> 6% bud against the filter
  const paperLengthPct = Math.max(6, Math.min(100, 100 - clamped * 0.94));
  const ashCount = Math.min(10, Math.floor(clamped / 9));

  return (
    <div
      className={`relative w-full flex items-center select-none ${className}`}
      data-testid="cigarette-burn-bar"
      data-burn-percent={Math.round(clamped)}
    >
      {/* Recessed ashtray groove track */}
      <div
        className={`relative w-full flex items-center rounded-full bg-[#ded3c0] dark:bg-[#0e0907]/85 border border-brand-gold/30 dark:border-brand-gold/15 shadow-[inset_0_2px_6px_rgba(0,0,0,0.22)] dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)] ${
          compact ? 'h-5 p-[3px]' : 'h-9 p-1'
        }`}
      >
        {/* Fixed Honey-Cork Filter Tip */}
        <div
          className={`relative shrink-0 cork-filter-tip rounded-l-full shadow-[0_2px_6px_rgba(0,0,0,0.3)] z-10 ${
            compact ? 'w-12 h-full' : 'w-20 sm:w-24 h-full'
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

        {/* Remaining Length Track (paper + ash trail occupy 100% of remaining space) */}
        <div className="relative flex-1 min-w-0 h-full flex items-center">
          {/* Ribbed Rolled Paper — visibly shrinks leftwards with every character & puff */}
          <div
            data-testid="cigarette-paper-stick"
            className="relative h-full stick-paper-horizontal transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-end shadow-[0_3px_10px_rgba(0,0,0,0.28)] shrink-0"
            style={{ width: `${paperLengthPct}%` }}
          >
            {/* Cylindrical upper gloss */}
            <span
              className="pointer-events-none absolute inset-x-0 top-[2px] h-[26%] bg-gradient-to-b from-white/60 to-transparent"
              aria-hidden="true"
            />

            {/* Tiny heritage burgundy crest printed near cork ring */}
            {!compact && paperLengthPct > 28 && (
              <span
                className="absolute left-3 px-1.5 h-2.5 rounded-full crimson-ribbon border border-brand-gold-light/65 flex items-center justify-center opacity-90"
                aria-hidden="true"
              >
                <span className="w-2 h-[1px] bg-brand-ivory/80" />
              </span>
            )}

            {/* Charred ash cuff + glowing multi-stop ember core */}
            <div className="relative h-full flex items-center shrink-0">
              <span
                className={`h-full bg-gradient-to-r from-[#918980] via-[#4a443f] to-[#231f1c] ${
                  compact ? 'w-2' : 'w-3.5'
                }`}
                aria-hidden="true"
              />
              <span
                data-testid="cigarette-ember-tip"
                className={`relative h-full rounded-r-full transition-all duration-300 ${
                  compact ? 'w-2.5' : 'w-3.5'
                } ${
                  isAshing
                    ? 'bg-gradient-to-r from-[#6c655f] to-[#4e4843]'
                    : isLit
                      ? isInhaling
                        ? 'bg-gradient-to-r from-[#ff1e00] via-[#ff9d00] to-[#fffad1] animate-ember-inhale'
                        : 'bg-gradient-to-r from-[#ff2e00] via-[#ff7b14] to-[#fff0a8] ember-glow'
                      : 'bg-gradient-to-r from-[#928a81] to-[#6d665f]'
                }`}
                aria-hidden="true"
              >
                {/* Warm radial heat bloom on inhale */}
                {isLit && isInhaling && !compact && (
                  <span
                    className="pointer-events-none absolute -inset-4 rounded-full blur-md opacity-85"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255,152,32,0.85) 0%, rgba(255,58,0,0.35) 55%, transparent 78%)',
                    }}
                  />
                )}
              </span>

              {/* Continuous silky SVG curling smoke streams rising straight off the lit tip */}
              {(isLit || isAshing) && (
                <svg
                  viewBox="0 0 60 88"
                  className={`pointer-events-none absolute overflow-visible ${
                    compact ? '-right-3 -top-12 w-8 h-12 opacity-65' : '-right-5 -top-20 w-14 h-22 opacity-85'
                  }`}
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="tws-tip-smoke-grad" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0%" stopColor="rgba(255,248,236,0.78)" />
                      <stop offset="48%" stopColor="rgba(222,212,198,0.42)" />
                      <stop offset="100%" stopColor="rgba(222,212,198,0)" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M28 86 C 12 68, 46 50, 24 32 C 10 18, 36 8, 26 0"
                    fill="none"
                    stroke="url(#tws-tip-smoke-grad)"
                    strokeWidth={isInhaling ? '4.8' : isAshing ? '5' : '3.2'}
                    strokeLinecap="round"
                    className="animate-tip-smoke"
                  />
                  <path
                    d="M32 86 C 44 68, 14 52, 34 32 C 46 18, 20 8, 30 0"
                    fill="none"
                    stroke="url(#tws-tip-smoke-grad)"
                    strokeWidth={isInhaling ? '2.8' : '1.9'}
                    strokeLinecap="round"
                    opacity="0.72"
                    className="animate-tip-smoke"
                    style={{ animationDelay: '-1.1s' }}
                  />
                </svg>
              )}

              {/* Exhaled smoke plume bursts triggered after each drag while typing */}
              {isLit && !compact && exhaleKey > 0 && (
                <div
                  key={exhaleKey}
                  className="pointer-events-none absolute -right-2 -top-4 z-30"
                  aria-hidden="true"
                >
                  <span
                    className="absolute -left-2 -top-3 w-20 h-14 rounded-full blur-xl animate-exhale-plume"
                    style={{
                      background:
                        'radial-gradient(ellipse, rgba(246,240,228,0.58) 0%, rgba(208,196,180,0.28) 52%, transparent 78%)',
                    }}
                  />
                  <span
                    className="absolute -left-6 -top-1 w-24 h-16 rounded-full blur-2xl animate-exhale-plume-wide"
                    style={{
                      background:
                        'radial-gradient(ellipse, rgba(235,226,214,0.44) 0%, rgba(190,178,162,0.18) 58%, transparent 80%)',
                    }}
                  />
                  {/* Falling tiny grey ash flake dropping into the tray groove */}
                  <span
                    className="absolute right-0 top-5 w-1.5 h-1 rounded-full bg-[#8f877f] animate-ash-flake-drop"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Accumulating realistic grey ash trail filling the burned portion */}
          {ashCount > 0 && (
            <div
              className="flex-1 h-full flex items-center justify-around px-2 overflow-hidden opacity-75"
              aria-hidden="true"
            >
              {Array.from({ length: ashCount }).map((_, idx) => (
                <span
                  key={idx}
                  className={`rounded-full shrink-0 ${
                    idx % 3 === 0
                      ? 'w-2 h-1.5 bg-[#7a7269]'
                      : idx % 3 === 1
                        ? 'w-3 h-[3px] bg-[#5e5750]'
                        : 'w-1.5 h-1 bg-[#9c948b]'
                  }`}
                  style={{ transform: `translateY(${idx % 2 === 0 ? 4 : -3}px)` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
