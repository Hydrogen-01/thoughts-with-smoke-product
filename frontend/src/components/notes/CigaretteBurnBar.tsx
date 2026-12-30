export interface CigaretteBurnBarProps {
  /** 0 = fresh unsmoked (full length), 100 = smoked down to the cork filter */
  burnPercent: number;
  isLit?: boolean;
  isInhaling?: boolean;
  isAshing?: boolean;
  exhaleKey?: number;
  compact?: boolean;
  className?: string;
  /** Optional click handler on the glowing tip to manually take a drag / tap ash */
  onTapAsh?: () => void;
}

/**
 * High-craft horizontal rolled cigarette visualization:
 * - Truly shrinks from 100% paper down to 6% smoked bud right against the cork ring.
 * - Glowing multi-stop ember flares bright white-hot orange during inhales.
 * - Clicking the glowing tip taps ash, flares the ember, and exhales heavy smoke chunks.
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
  onTapAsh,
}: CigaretteBurnBarProps) {
  const clamped = Math.max(0, Math.min(100, burnPercent));
  // Exact linear proportion synced 1:1 with FirstPersonHandCigarette (100% fresh -> 13% smoked bud)
  const MIN_PAPER_PCT = 13;
  const remainingRatio = Math.max(0, Math.min(1, 1 - clamped / 100));
  const paperLengthPct = Number((MIN_PAPER_PCT + (100 - MIN_PAPER_PCT) * remainingRatio).toFixed(2));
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
              <button
                type="button"
                disabled={!isLit || !onTapAsh}
                onClick={() => onTapAsh?.()}
                title={isLit && onTapAsh ? 'Tap ash / take a drag' : undefined}
                aria-label={isLit && onTapAsh ? 'Tap ash and exhale smoke' : undefined}
                data-testid="cigarette-ember-tip"
                className={`relative h-full rounded-r-full transition-all duration-300 focus:outline-hidden ${
                  isLit && onTapAsh ? 'cursor-pointer hover:scale-110' : 'cursor-default'
                } ${compact ? 'w-2.5' : 'w-3.5'} ${
                  isAshing
                    ? 'bg-gradient-to-r from-[#6c655f] to-[#4e4843]'
                    : isLit
                      ? isInhaling
                        ? 'bg-gradient-to-r from-[#ff1e00] via-[#ff9d00] to-[#fffad1] animate-ember-inhale'
                        : 'bg-gradient-to-r from-[#ff2e00] via-[#ff7b14] to-[#fff0a8] ember-glow'
                      : 'bg-gradient-to-r from-[#928a81] to-[#6d665f]'
                }`}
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
              </button>

              {/* Continuous silky SVG curling smoke streams rising straight off the lit tip */}
              {(isLit || isAshing) && (
                <svg
                  viewBox="0 0 64 110"
                  className={`pointer-events-none absolute overflow-visible ${
                    compact ? '-right-3 -top-14 w-9 h-14 opacity-72' : '-right-6 -top-28 w-16 h-28 opacity-92'
                  }`}
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="tws-tip-smoke-grad" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0%" stopColor="rgba(255,248,236,0.9)" />
                      <stop offset="46%" stopColor="rgba(214,202,186,0.55)" />
                      <stop offset="100%" stopColor="rgba(214,202,186,0)" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M30 108 C 8 84, 52 62, 24 40 C 6 22, 42 10, 28 0"
                    fill="none"
                    stroke="url(#tws-tip-smoke-grad)"
                    strokeWidth={isInhaling ? '6' : isAshing ? '5.5' : '4'}
                    strokeLinecap="round"
                    className="animate-tip-smoke"
                  />
                  <path
                    d="M34 108 C 50 84, 10 64, 38 40 C 52 22, 18 10, 34 0"
                    fill="none"
                    stroke="url(#tws-tip-smoke-grad)"
                    strokeWidth={isInhaling ? '3.8' : '2.4'}
                    strokeLinecap="round"
                    opacity="0.78"
                    className="animate-tip-smoke"
                    style={{ animationDelay: '-1.1s' }}
                  />
                </svg>
              )}

              {/* Thick multi-chunk exhaled smoke billows released after each inhale */}
              {isLit && !compact && exhaleKey > 0 && (
                <div
                  key={exhaleKey}
                  className="pointer-events-none absolute -right-4 -top-6 z-40"
                  aria-hidden="true"
                >
                  {/* Chunk 1: dense core puff */}
                  <span
                    className="absolute -left-8 -top-6 w-36 h-24 rounded-full blur-xl animate-exhale-plume dark:bg-[radial-gradient(ellipse,rgba(248,242,232,0.72)_0%,rgba(212,200,184,0.42)_52%,transparent_78%)] bg-[radial-gradient(ellipse,rgba(138,128,116,0.52)_0%,rgba(168,158,144,0.28)_55%,transparent_80%)]"
                  />
                  {/* Chunk 2: rolling heavy upper-left billow */}
                  <span
                    className="absolute -left-16 -top-8 w-44 h-28 rounded-full blur-2xl animate-exhale-plume-wide dark:bg-[radial-gradient(ellipse,rgba(242,234,222,0.68)_0%,rgba(196,184,168,0.34)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(128,118,106,0.48)_0%,rgba(162,152,138,0.24)_58%,transparent_82%)]"
                    style={{ animationDelay: '75ms' }}
                  />
                  {/* Chunk 3: thick central rising cloud */}
                  <span
                    className="absolute -left-14 -top-10 w-52 h-32 rounded-full blur-2xl animate-exhale-plume-center dark:bg-[radial-gradient(ellipse,rgba(250,244,234,0.66)_0%,rgba(210,198,182,0.36)_54%,transparent_80%)] bg-[radial-gradient(ellipse,rgba(146,136,124,0.46)_0%,rgba(176,166,152,0.22)_56%,transparent_80%)]"
                    style={{ animationDelay: '140ms' }}
                  />
                  {/* Chunk 4: fast trailing right puff */}
                  <span
                    className="absolute -left-2 -top-4 w-32 h-20 rounded-full blur-xl animate-exhale-plume dark:bg-[radial-gradient(ellipse,rgba(246,240,230,0.62)_0%,rgba(202,190,174,0.32)_55%,transparent_80%)] bg-[radial-gradient(ellipse,rgba(134,124,112,0.42)_0%,rgba(166,156,142,0.2)_58%,transparent_82%)]"
                    style={{ animationDelay: '220ms' }}
                  />
                  {/* Chunk 5: wide canopy exhale haze */}
                  <span
                    className="absolute -left-24 -top-12 w-64 h-36 rounded-full blur-3xl animate-exhale-plume-center dark:bg-[radial-gradient(ellipse,rgba(238,230,218,0.54)_0%,rgba(188,176,160,0.26)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(122,112,100,0.38)_0%,rgba(154,144,132,0.18)_60%,transparent_84%)]"
                    style={{ animationDelay: '300ms' }}
                  />
                  {/* Chunk 6: secondary swirling left-curl chunk */}
                  <span
                    className="absolute -left-10 -top-2 w-36 h-24 rounded-full blur-2xl animate-exhale-plume-wide dark:bg-[radial-gradient(ellipse,rgba(244,238,228,0.58)_0%,rgba(198,186,170,0.28)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(132,122,110,0.4)_0%,rgba(164,154,140,0.2)_60%,transparent_82%)]"
                    style={{ animationDelay: '370ms' }}
                  />
                  {/* Chunk 7: lingering soft upper cloud */}
                  <span
                    className="absolute -left-20 -top-10 w-56 h-32 rounded-full blur-3xl animate-exhale-plume dark:bg-[radial-gradient(ellipse,rgba(240,232,220,0.48)_0%,rgba(192,180,164,0.22)_60%,transparent_84%)] bg-[radial-gradient(ellipse,rgba(126,116,104,0.34)_0%,rgba(158,148,136,0.16)_62%,transparent_84%)]"
                    style={{ animationDelay: '450ms' }}
                  />

                  {/* Staggered falling grey ash flakes dropping into the tray groove */}
                  <span className="absolute right-0 top-6 w-2 h-1.5 rounded-full bg-[#8f877f] animate-ash-flake-drop" />
                  <span
                    className="absolute right-2 top-5 w-1.5 h-1 rounded-full bg-[#6d655d] animate-ash-flake-drop"
                    style={{ animationDelay: '160ms' }}
                  />
                  <span
                    className="absolute -right-1 top-7 w-1 h-1 rounded-full bg-[#aba298] animate-ash-flake-drop"
                    style={{ animationDelay: '320ms' }}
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
