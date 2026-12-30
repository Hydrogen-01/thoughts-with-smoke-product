export interface FirstPersonHandCigaretteProps {
  burnPercent: number;
  isInhaling?: boolean;
  isAshing?: boolean;
  exhaleKey?: number;
  onTapAsh?: () => void;
}

/**
 * First-person POV foreground hand holding the shrinking lit Gold Flake cigarette
 * between index & middle fingers angled across the antique manuscript page.
 * Dramatic chiaroscuro detective-lamp shading with warm ember rim-light on fingertips,
 * real paper shortening (100% -> 10% bud), continuous curling tip smoke,
 * and thick staggered rolling smoke chunks exhaled after each inhale!
 */
export function FirstPersonHandCigarette({
  burnPercent,
  isInhaling = false,
  isAshing = false,
  exhaleKey = 0,
  onTapAsh,
}: FirstPersonHandCigaretteProps) {
  const clamped = Math.max(0, Math.min(100, burnPercent));
  const paperLengthPx = Math.max(18, Math.round(132 * (1 - clamped * 0.86)));

  return (
    <div
      className={`pointer-events-none select-none relative w-[250px] h-[240px] ${
        isInhaling ? 'animate-hand-inhale' : 'animate-hand-sway'
      }`}
      aria-label="First-person hand holding lit cigarette"
    >
      {/* Dynamic lit cigarette nestled between index & middle fingers */}
      <div
        className="absolute right-[98px] bottom-[98px] origin-right flex flex-row-reverse items-center"
        style={{ transform: 'rotate(24deg)' }}
      >
        {/* Fixed Honey-Cork Filter Tip pinched between fingers */}
        <div className="relative shrink-0 w-[44px] h-[15px] cork-filter-tip rounded-r-full shadow-[0_3px_8px_rgba(0,0,0,0.48)] z-20">
          <span className="pointer-events-none absolute inset-x-1 top-[2px] h-[26%] rounded-full bg-gradient-to-b from-white/38 to-transparent" />
          <span className="absolute left-0 inset-y-0 w-[3px] bg-gradient-to-b from-[#fae6ad] via-[#c78b2f] to-[#744c12]" />
        </div>

        {/* Ribbed Rolled Paper — visibly shrinks toward the cork filter as you write */}
        <div
          className="relative h-[15px] stick-paper-horizontal transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-start shadow-[0_4px_12px_rgba(0,0,0,0.42)] z-10"
          style={{ width: `${paperLengthPx}px` }}
        >
          <span className="pointer-events-none absolute inset-x-0 top-[2px] h-[24%] bg-gradient-to-b from-white/60 to-transparent" />
          {paperLengthPx > 46 && (
            <span
              className="absolute right-3 w-3 h-2 rounded-full crimson-ribbon border border-brand-gold-light/70 opacity-90"
              aria-hidden="true"
            />
          )}

          {/* Charred ash cuff + glowing clickable ember tip */}
          <div className="relative h-full flex flex-row-reverse items-center shrink-0">
            <span className="h-full w-3 bg-gradient-to-l from-[#8d857c] via-[#4a443f] to-[#211d1a]" />
            <button
              type="button"
              onClick={() => onTapAsh?.()}
              disabled={isAshing || !onTapAsh}
              title="Tap ash / take a drag"
              aria-label="Tap ash and exhale smoke"
              className={`pointer-events-auto relative h-full w-3.5 rounded-l-full focus:outline-hidden transition-transform cursor-pointer hover:scale-110 ${
                isAshing
                  ? 'bg-gradient-to-l from-[#6c655f] to-[#46413d]'
                  : isInhaling
                    ? 'bg-gradient-to-l from-[#ff1e00] via-[#ff9d00] to-[#fffad1] animate-ember-inhale'
                    : 'bg-gradient-to-l from-[#ff2e00] via-[#ff7b14] to-[#fff0a8] ember-glow'
              }`}
            >
              {isInhaling && !isAshing && (
                <span
                  className="pointer-events-none absolute -inset-5 rounded-full blur-md opacity-90"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,152,32,0.88) 0%, rgba(255,58,0,0.4) 55%, transparent 80%)',
                  }}
                />
              )}
            </button>

            {/* Continuous silky SVG curling smoke rising straight upward off the hand-held tip */}
            {!isAshing && (
              <svg
                viewBox="0 0 64 120"
                className="pointer-events-none absolute -left-8 -top-[116px] w-16 h-[120px] overflow-visible opacity-90"
                style={{ transform: 'rotate(-24deg)' }}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="tws-hand-smoke-grad" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stopColor="rgba(255,248,236,0.9)" />
                    <stop offset="48%" stopColor="rgba(218,206,190,0.52)" />
                    <stop offset="100%" stopColor="rgba(218,206,190,0)" />
                  </linearGradient>
                </defs>
                <path
                  d="M32 118 C 10 92, 54 68, 24 44 C 8 24, 42 10, 28 0"
                  fill="none"
                  stroke="url(#tws-hand-smoke-grad)"
                  strokeWidth={isInhaling ? '6' : '4'}
                  strokeLinecap="round"
                  className="animate-tip-smoke"
                />
                <path
                  d="M36 118 C 52 90, 12 68, 38 42 C 54 22, 18 10, 34 0"
                  fill="none"
                  stroke="url(#tws-hand-smoke-grad)"
                  strokeWidth={isInhaling ? '3.5' : '2.2'}
                  strokeLinecap="round"
                  opacity="0.78"
                  className="animate-tip-smoke"
                  style={{ animationDelay: '-1.1s' }}
                />
              </svg>
            )}

            {/* Heavy rolling exhaled smoke chunks bursting across the antique page */}
            {!isAshing && exhaleKey > 0 && (
              <div
                key={exhaleKey}
                className="pointer-events-none absolute -left-8 -top-8 z-40"
                style={{ transform: 'rotate(-24deg)' }}
                aria-hidden="true"
              >
                <span className="absolute -left-16 -top-10 w-40 h-28 rounded-full blur-xl animate-exhale-plume dark:bg-[radial-gradient(ellipse,rgba(248,242,232,0.72)_0%,rgba(212,200,184,0.42)_52%,transparent_78%)] bg-[radial-gradient(ellipse,rgba(148,136,120,0.46)_0%,rgba(178,166,150,0.24)_56%,transparent_80%)]" />
                <span
                  className="absolute -left-24 -top-12 w-48 h-32 rounded-full blur-2xl animate-exhale-plume-wide dark:bg-[radial-gradient(ellipse,rgba(242,234,222,0.68)_0%,rgba(196,184,168,0.34)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(136,124,110,0.42)_0%,rgba(168,156,142,0.22)_58%,transparent_82%)]"
                  style={{ animationDelay: '90ms' }}
                />
                <span
                  className="absolute -left-20 -top-16 w-56 h-36 rounded-full blur-3xl animate-exhale-plume-center dark:bg-[radial-gradient(ellipse,rgba(250,244,234,0.6)_0%,rgba(210,198,182,0.3)_56%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(142,130,116,0.38)_0%,rgba(172,160,146,0.18)_58%,transparent_82%)]"
                  style={{ animationDelay: '180ms' }}
                />
                <span
                  className="absolute -left-10 -top-4 w-36 h-24 rounded-full blur-2xl animate-exhale-plume-wide dark:bg-[radial-gradient(ellipse,rgba(244,238,228,0.55)_0%,rgba(198,186,170,0.25)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(130,118,104,0.35)_0%,rgba(162,150,136,0.18)_60%,transparent_82%)]"
                  style={{ animationDelay: '300ms' }}
                />
                <span className="absolute left-0 top-6 w-2 h-1.5 rounded-full bg-[#8f877f] animate-ash-flake-drop" />
                <span
                  className="absolute -left-2 top-5 w-1.5 h-1 rounded-full bg-[#6d655d] animate-ash-flake-drop"
                  style={{ animationDelay: '170ms' }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chiaroscuro First-Person Detective Hand & Coat Cuff Silhouette */}
      <svg
        viewBox="0 0 260 250"
        className="w-full h-full overflow-visible drop-shadow-[0_18px_24px_rgba(0,0,0,0.62)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="tws-skin-main" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isInhaling ? '#f2c39a' : '#d8a782'} />
            <stop offset="48%" stopColor="#a97553" />
            <stop offset="100%" stopColor="#4f2e1b" />
          </linearGradient>
          <linearGradient id="tws-skin-shadow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8c5c3e" />
            <stop offset="100%" stopColor="#2e180c" />
          </linearGradient>
          <linearGradient id="tws-coat-sleeve" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3c2a1e" />
            <stop offset="55%" stopColor="#1e140e" />
            <stop offset="100%" stopColor="#0f0906" />
          </linearGradient>
        </defs>

        {/* Rear thumb / palm shadow */}
        <path
          d="M118 148 C 122 126, 146 112, 168 122 L 222 178 C 204 202, 166 212, 138 192 Z"
          fill="url(#tws-skin-shadow)"
          opacity="0.92"
        />

        {/* Middle finger (resting beneath cigarette filter) */}
        <path
          d="M106 138 C 110 120, 128 110, 152 120 L 182 134 C 186 142, 180 154, 168 156 L 122 150 C 110 148, 104 144, 106 138 Z"
          fill="url(#tws-skin-main)"
        />

        {/* Ring & pinky softly curled downward */}
        <path
          d="M126 154 C 138 148, 166 150, 186 164 L 198 184 C 176 196, 148 192, 130 176 Z"
          fill="url(#tws-skin-shadow)"
        />

        {/* Index finger (resting gently above cigarette filter) */}
        <path
          d="M112 114 C 118 96, 138 90, 162 102 L 196 122 C 202 130, 198 142, 186 144 L 126 128 C 114 125, 110 120, 112 114 Z"
          fill="url(#tws-skin-main)"
        />

        {/* Warm ember rim-light highlight along fingertips */}
        <path
          d="M114 114 C 122 100, 138 95, 154 102"
          fill="none"
          stroke={isInhaling ? 'rgba(255,186,92,0.95)' : 'rgba(255,212,152,0.5)'}
          strokeWidth={isInhaling ? '3' : '1.6'}
          strokeLinecap="round"
        />

        {/* Back of hand */}
        <path
          d="M156 124 C 180 118, 212 132, 232 162 L 260 202 L 204 236 L 154 188 C 142 170, 144 134, 156 124 Z"
          fill="url(#tws-skin-main)"
        />

        {/* Subtle shirt cuff edge */}
        <path
          d="M196 226 L 248 190 L 258 206 L 206 244 Z"
          fill="#d9cdb8"
          opacity="0.88"
        />

        {/* Dark detective coat / tweed sleeve */}
        <path
          d="M204 240 L 260 198 L 285 260 L 218 268 Z"
          fill="url(#tws-coat-sleeve)"
        />
      </svg>
    </div>
  );
}
