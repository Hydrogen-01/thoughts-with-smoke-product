export interface FirstPersonHandCigaretteProps {
  burnPercent: number;
  isInhaling?: boolean;
  isAshing?: boolean;
  exhaleKey?: number;
  onTapAsh?: () => void;
}

/**
 * Exact Left-Hand POV modeled directly after the user's reference photo:
 * - Enters from the LEFT edge in the lower-left foreground.
 * - Relaxed arched index finger over the cigarette & curled middle/ring/pinky below.
 * - Full-length Gold Flake cigarette tilted diagonally UP-AND-RIGHT (~21° from vertical)
 *   nestled between the index & middle fingers — shrinks down toward the fingers as you write!
 * - Real 3-layer occlusion: back hand/middle finger (z-10) -> cigarette (z-20) -> front index finger (z-30).
 * - Continuous curling tip smoke + heavy staggered rolling smoke chunks + clickable Tap Ash.
 */
export function FirstPersonHandCigarette({
  burnPercent,
  isInhaling = false,
  isAshing = false,
  exhaleKey = 0,
  onTapAsh,
}: FirstPersonHandCigaretteProps) {
  const clamped = Math.max(0, Math.min(100, burnPercent));
  // Exact linear geometry synced 1:1 with CigaretteBurnBar:
  // Cork filter (52px) sits strictly behind the fingers (bottom 96px -> 148px).
  // Ribbed paper shrinks strictly above the fingers (180px fresh -> 24px smoked bud).
  // Ash cuff (12px) & ember tip (12px) stack ABOVE the paper so the ember NEVER hides behind fingers!
  const MAX_PAPER_PX = 180;
  const MIN_PAPER_PX = 24;
  const remainingRatio = Math.max(0, Math.min(1, 1 - clamped / 100));
  const paperHeightPx = Math.round(MIN_PAPER_PX + (MAX_PAPER_PX - MIN_PAPER_PX) * remainingRatio);

  return (
    <div
      className={`pointer-events-none select-none relative w-[270px] h-[360px] ${
        isInhaling ? 'animate-hand-inhale' : 'animate-hand-sway'
      }`}
      aria-label="Left hand holding lit cigarette"
      data-testid="left-hand-cigarette"
      data-burn-percent={Math.round(clamped)}
      data-paper-height={paperHeightPx}
    >
      {/* LAYER 1 (z-10): Wrist, dorsal palm, ring/pinky, thumb & middle finger behind cigarette */}
      <svg
        viewBox="0 0 280 300"
        className="absolute bottom-0 left-0 w-[270px] h-[300px] overflow-visible drop-shadow-[0_24px_30px_rgba(0,0,0,0.72)] z-10"
        aria-hidden="true"
      >
        <defs>
          {/* Natural warm overcast-lamp skin lighting matching reference photo */}
          <linearGradient id="tws-lh-top-light" x1="15%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor={isInhaling ? '#f6d2b6' : '#ecc9ad'} />
            <stop offset="32%" stopColor="#cf9f83" />
            <stop offset="68%" stopColor="#8a5a44" />
            <stop offset="100%" stopColor="#351f18" />
          </linearGradient>
          <linearGradient id="tws-lh-finger" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isInhaling ? '#f3cca9' : '#dfb394'} />
            <stop offset="45%" stopColor="#9c6b54" />
            <stop offset="100%" stopColor="#361e16" />
          </linearGradient>
          <linearGradient id="tws-lh-shadow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6b4232" />
            <stop offset="100%" stopColor="#1b0f0b" />
          </linearGradient>
          <linearGradient id="tws-lh-wrist" x1="0%" y1="15%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#1d120e" />
            <stop offset="42%" stopColor="#5e3c2e" />
            <stop offset="78%" stopColor="#9a6c56" />
            <stop offset="100%" stopColor="#3c231a" />
          </linearGradient>
          <linearGradient id="tws-lh-nail" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f5e2d3" />
            <stop offset="55%" stopColor="#d3a38d" />
            <stop offset="100%" stopColor="#8b5c49" />
          </linearGradient>
        </defs>

        {/* Tucked dark hollow palm recess behind fingers */}
        <path
          d="M28 205 C 62 186, 118 190, 146 218 L 116 254 C 78 264, 38 258, 12 246 Z"
          fill="#1b0e0a"
          opacity="0.9"
        />

        {/* Ring finger softly bent downward behind palm (matches lower-right peek in photo) */}
        <path
          d="M84 226 C 98 228, 114 242, 122 256 C 126 266, 114 274, 102 266 C 88 256, 76 242, 74 232 Z"
          fill="url(#tws-lh-shadow)"
        />
        <path
          d="M104 252 C 110 250, 118 254, 119 261 C 115 266, 107 265, 103 259 Z"
          fill="#8c6252"
          opacity="0.72"
        />

        {/* Middle finger curving downward right beneath the cigarette crook */}
        <path
          d="M66 196 C 92 184, 134 186, 162 204 C 172 212, 168 228, 154 230 C 132 232, 110 220, 88 214 C 74 210, 62 204, 66 196 Z"
          fill="url(#tws-lh-finger)"
        />
        {/* Middle finger underside shadow */}
        <path
          d="M90 212 C 116 216, 144 228, 162 222 C 154 230, 128 232, 92 218 Z"
          fill="rgba(22,10,6,0.65)"
        />

        {/* Wrist & back of left hand entering cleanly from the LEFT edge */}
        <path
          d="M-18 214 C 0 186, 20 158, 50 150 C 78 144, 118 146, 146 156 L 122 186 C 92 192, 68 206, 48 232 C 30 256, 4 274, -18 278 Z"
          fill="url(#tws-lh-wrist)"
        />
        {/* Top sunlit dorsal ridge of the left hand */}
        <path
          d="M-8 202 C 16 170, 38 156, 68 150 C 98 145, 126 148, 148 156"
          fill="none"
          stroke={isInhaling ? 'rgba(255,212,172,0.72)' : 'rgba(244,216,192,0.48)'}
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Subtle knuckle curve shading */}
        <path
          d="M36 164 Q 56 154 78 154"
          stroke="rgba(255,232,212,0.38)"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M108 152 Q 118 158 116 170"
          stroke="rgba(72,40,28,0.4)"
          strokeWidth="1.2"
          fill="none"
        />
      </svg>

      {/* LAYER 2 (z-20): Vertical-Diagonal Gold Flake Cigarette tilted UP-AND-RIGHT (~21°) */}
      <div
        className="absolute left-[132px] bottom-[96px] origin-bottom flex flex-col-reverse items-center z-20"
        style={{ transform: 'rotate(21deg)' }}
      >
        {/* 1. Cork Filter Base (52px) tucked cleanly behind the index & middle fingers */}
        <div className="relative shrink-0 w-[16px] h-[52px] cork-vertical-tip rounded-b-full shadow-[0_3px_10px_rgba(0,0,0,0.48)]">
          <span className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#7c5316] via-[#f8e5ad] to-[#7c5316]" />
        </div>

        {/* 2. Exposed Ribbed White Paper — shrinks cleanly from 180px down to 24px above the fingers */}
        <div
          data-testid="left-hand-paper-stick"
          className="relative w-[16px] stick-vertical-paper transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-[0_6px_14px_rgba(0,0,0,0.42)] shrink-0"
          style={{ height: `${paperHeightPx}px` }}
        >
          {/* Heritage burgundy crest medallion right above the fingers */}
          {paperHeightPx > 26 && (
            <span
              className="absolute bottom-[8px] left-1/2 -translate-x-1/2 w-[11px] h-[5px] rounded-full crimson-ribbon border border-brand-gold-light/75 opacity-95"
              aria-hidden="true"
            />
          )}
        </div>

        {/* 3. Charred Ash Cuff (12px) + Glowing Ember Tip (12px) stacked STRICTLY ABOVE the paper */}
        <div className="relative w-[16px] flex flex-col-reverse items-center shrink-0">
          <span className="w-full h-3 bg-gradient-to-t from-[#968e85] via-[#4a443f] to-[#201c19]" />
          <button
            type="button"
            onClick={() => onTapAsh?.()}
            disabled={isAshing || !onTapAsh}
            title="Tap ash / take a drag"
            aria-label="Tap ash and exhale smoke"
            className={`pointer-events-auto relative w-full h-3 rounded-t-full focus:outline-hidden transition-transform cursor-pointer hover:scale-110 ${
              isAshing
                ? 'bg-gradient-to-t from-[#6c655f] to-[#46413d]'
                : isInhaling
                  ? 'bg-gradient-to-t from-[#ff1e00] via-[#ff9d00] to-[#fffad1] animate-ember-inhale'
                  : 'bg-gradient-to-t from-[#ff2e00] via-[#ff7b14] to-[#fff0a8] ember-glow'
            }`}
          >
            {isInhaling && !isAshing && (
              <span
                className="pointer-events-none absolute -inset-5 rounded-full blur-md opacity-92"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,152,32,0.92) 0%, rgba(255,58,0,0.4) 55%, transparent 80%)',
                }}
              />
            )}
          </button>

          {/* Continuous wispy curling SVG smoke drifting upward & rightward */}
          {!isAshing && (
            <svg
              viewBox="0 0 90 120"
              className="pointer-events-none absolute -left-2 -top-[106px] w-[96px] h-[116px] overflow-visible opacity-90"
              style={{ transform: 'rotate(-21deg)' }}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="tws-lh-smoke-grad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="rgba(255,248,236,0.92)" />
                  <stop offset="48%" stopColor="rgba(220,210,196,0.52)" />
                  <stop offset="100%" stopColor="rgba(220,210,196,0)" />
                </linearGradient>
              </defs>
              <path
                d="M14 114 C 24 88, 60 82, 52 54 C 44 28, 78 22, 86 2"
                fill="none"
                stroke="url(#tws-lh-smoke-grad)"
                strokeWidth={isInhaling ? '6' : '3.8'}
                strokeLinecap="round"
                className="animate-tip-smoke"
              />
              <path
                d="M16 112 C 8 86, 48 68, 66 44 C 78 28, 56 14, 82 0"
                fill="none"
                stroke="url(#tws-lh-smoke-grad)"
                strokeWidth={isInhaling ? '3.4' : '2.2'}
                strokeLinecap="round"
                opacity="0.72"
                className="animate-tip-smoke"
                style={{ animationDelay: '-1.15s' }}
              />
            </svg>
          )}

          {/* Heavy rolling exhaled smoke chunks billowing upward & across the manuscript */}
          {!isAshing && exhaleKey > 0 && (
            <div
              key={exhaleKey}
              className="pointer-events-none absolute left-0 -top-6 z-40"
              style={{ transform: 'rotate(-21deg)' }}
              aria-hidden="true"
            >
              <span className="absolute -left-6 -top-10 w-44 h-28 rounded-full blur-xl animate-exhale-plume dark:bg-[radial-gradient(ellipse,rgba(248,242,232,0.74)_0%,rgba(212,200,184,0.42)_52%,transparent_78%)] bg-[radial-gradient(ellipse,rgba(148,136,120,0.46)_0%,rgba(178,166,150,0.24)_56%,transparent_80%)]" />
              <span
                className="absolute -left-14 -top-14 w-52 h-32 rounded-full blur-2xl animate-exhale-plume-wide dark:bg-[radial-gradient(ellipse,rgba(242,234,222,0.68)_0%,rgba(196,184,168,0.34)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(136,124,110,0.42)_0%,rgba(168,156,142,0.22)_58%,transparent_82%)]"
                style={{ animationDelay: '85ms' }}
              />
              <span
                className="absolute -left-10 -top-18 w-56 h-36 rounded-full blur-3xl animate-exhale-plume-center dark:bg-[radial-gradient(ellipse,rgba(250,244,234,0.62)_0%,rgba(210,198,182,0.32)_56%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(142,130,116,0.38)_0%,rgba(172,160,146,0.18)_58%,transparent_82%)]"
                style={{ animationDelay: '175ms' }}
              />
              <span
                className="absolute -left-2 -top-4 w-40 h-24 rounded-full blur-2xl animate-exhale-plume dark:bg-[radial-gradient(ellipse,rgba(244,238,228,0.56)_0%,rgba(198,186,170,0.26)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(130,118,104,0.36)_0%,rgba(162,150,136,0.18)_60%,transparent_82%)]"
                style={{ animationDelay: '290ms' }}
              />
              <span className="absolute left-3 top-4 w-2 h-1.5 rounded-full bg-[#8f877f] animate-ash-flake-drop" />
              <span
                className="absolute left-1 top-6 w-1.5 h-1 rounded-full bg-[#6d655d] animate-ash-flake-drop"
                style={{ animationDelay: '160ms' }}
              />
            </div>
          )}
        </div>
      </div>

      {/* LAYER 3 (z-30): Arched FRONT Index Finger + Thumb tip gripping cigarette cleanly (matches photo!) */}
      <svg
        viewBox="0 0 280 300"
        className="absolute bottom-0 left-0 w-[270px] h-[300px] overflow-visible pointer-events-none z-30"
        aria-hidden="true"
      >
        {/* Front arched index finger overlapping the lower cigarette shaft */}
        <path
          d="M52 156 C 84 148, 128 148, 158 158 C 178 166, 196 178, 194 190 C 192 200, 178 204, 162 198 C 142 188, 122 178, 96 178 C 72 178, 56 176, 52 168 Z"
          fill="url(#tws-lh-top-light)"
          filter="drop-shadow(0px 6px 8px rgba(0,0,0,0.48))"
        />
        {/* Bright soft top light grazing the arched index finger */}
        <path
          d="M66 154 C 98 148, 136 150, 164 162 C 178 168, 188 176, 190 183"
          fill="none"
          stroke={isInhaling ? 'rgba(255,214,170,0.88)' : 'rgba(248,224,202,0.58)'}
          strokeWidth={isInhaling ? '3' : '2'}
          strokeLinecap="round"
        />
        {/* Index finger knuckle creases */}
        <path d="M126 152 Q 134 160 130 168" stroke="rgba(78,44,30,0.42)" strokeWidth="1.2" fill="none" />
        <path d="M158 160 Q 162 168 158 176" stroke="rgba(78,44,30,0.36)" strokeWidth="1.1" fill="none" />
        {/* Delicate index fingernail tip edge */}
        <path
          d="M178 178 C 185 180, 190 184, 189 190 C 185 190, 180 186, 178 178 Z"
          fill="url(#tws-lh-nail)"
          opacity="0.72"
        />

        {/* Foreground Thumb rising gracefully from lower-left to pinch beneath the filter (exact photo pose!) */}
        <path
          d="M-12 248 C 22 246, 56 238, 86 216 C 106 202, 126 190, 142 192 C 154 194, 158 208, 148 220 C 134 234, 108 248, 76 262 C 42 276, 8 282, -12 280 Z"
          fill="url(#tws-lh-top-light)"
          filter="drop-shadow(0px -4px 10px rgba(0,0,0,0.45))"
        />
        {/* Thumb top rim highlight */}
        <path
          d="M14 246 C 50 238, 82 218, 118 198"
          fill="none"
          stroke={isInhaling ? 'rgba(255,212,172,0.72)' : 'rgba(244,218,196,0.46)'}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Thumb fingernail clearly visible just like the reference photo */}
        <path
          d="M126 196 C 134 194, 144 196, 148 202 C 147 210, 140 216, 132 215 C 125 212, 123 204, 126 196 Z"
          fill="url(#tws-lh-nail)"
          opacity="0.95"
        />
        <path
          d="M129 199 C 135 197, 141 198, 144 202"
          stroke="rgba(255,250,245,0.62)"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
