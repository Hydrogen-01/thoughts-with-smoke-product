export interface FirstPersonHandCigaretteProps {
  burnPercent: number;
  isInhaling?: boolean;
  isAshing?: boolean;
  exhaleKey?: number;
  onTapAsh?: () => void;
}

/**
 * Painterly chiaroscuro first-person anatomical hand holding the shrinking lit
 * Gold Flake cigarette pinched naturally between the index and middle fingers.
 * - Layered phalanges, knuckle creases, soft rounded fingernails, cast contact
 *   shadow on the lower finger, warm ember subsurface rim-light on fingertips.
 * - Index finger overlaps the cork filter naturally for convincing 3D occlusion.
 * - Dynamic paper shrinkage (100% -> 10% bud), continuous curling tip smoke,
 *   and heavy staggered rolling smoke chunks exhaled across the antique page.
 */
export function FirstPersonHandCigarette({
  burnPercent,
  isInhaling = false,
  isAshing = false,
  exhaleKey = 0,
  onTapAsh,
}: FirstPersonHandCigaretteProps) {
  const clamped = Math.max(0, Math.min(100, burnPercent));
  const paperLengthPx = Math.max(18, Math.round(138 * (1 - clamped * 0.86)));

  return (
    <div
      className={`pointer-events-none select-none relative w-[290px] h-[270px] ${
        isInhaling ? 'animate-hand-inhale' : 'animate-hand-sway'
      }`}
      aria-label="First-person hand holding lit cigarette"
    >
      {/* Back Hand Layer (palm, ring/pinky, thumb, middle finger underneath cigarette) */}
      <svg
        viewBox="0 0 300 280"
        className="absolute inset-0 w-full h-full overflow-visible drop-shadow-[0_22px_28px_rgba(0,0,0,0.68)] z-10"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="tws-skin-lit" cx="32%" cy="28%" r="72%">
            <stop offset="0%" stopColor={isInhaling ? '#f7cca4' : '#e6bd98'} />
            <stop offset="38%" stopColor="#c9936d" />
            <stop offset="72%" stopColor="#8d5c3e" />
            <stop offset="100%" stopColor="#462817" />
          </radialGradient>
          <linearGradient id="tws-skin-mid" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isInhaling ? '#eab68c' : '#d29e78'} />
            <stop offset="52%" stopColor="#996446" />
            <stop offset="100%" stopColor="#482716" />
          </linearGradient>
          <linearGradient id="tws-skin-deep" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#754930" />
            <stop offset="100%" stopColor="#261309" />
          </linearGradient>
          <linearGradient id="tws-nail" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f3dcc7" />
            <stop offset="65%" stopColor="#d7ac8d" />
            <stop offset="100%" stopColor="#a97859" />
          </linearGradient>
          <linearGradient id="tws-sleeve" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3f2d21" />
            <stop offset="48%" stopColor="#20150e" />
            <stop offset="100%" stopColor="#0d0805" />
          </linearGradient>
          <linearGradient id="tws-cuff" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#e8dcc6" />
            <stop offset="55%" stopColor="#c4b298" />
            <stop offset="100%" stopColor="#85745e" />
          </linearGradient>
        </defs>

        {/* Detective coat sleeve (woven dark wool) */}
        <path
          d="M208 242 L 288 194 L 325 285 L 222 298 Z"
          fill="url(#tws-sleeve)"
        />
        {/* Sleeve seam fold */}
        <path
          d="M232 232 L 278 278"
          stroke="rgba(255,220,175,0.08)"
          strokeWidth="2"
          fill="none"
        />

        {/* Linen shirt cuff peeking out */}
        <path
          d="M196 228 L 266 184 L 279 204 L 210 250 Z"
          fill="url(#tws-cuff)"
          opacity="0.95"
        />
        <path
          d="M202 233 L 269 190"
          stroke="rgba(68,46,24,0.35)"
          strokeWidth="1"
          fill="none"
        />

        {/* Wrist & dorsal hand mass */}
        <path
          d="M148 128 C 170 118, 208 126, 232 152 L 262 192 L 208 234 L 160 198 C 138 180, 134 146, 148 128 Z"
          fill="url(#tws-skin-mid)"
        />
        {/* Subtle tendon ridges on back of hand */}
        <path d="M168 158 Q 194 172 216 196" stroke="rgba(255,220,185,0.16)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M180 146 Q 204 162 226 184" stroke="rgba(255,220,185,0.14)" strokeWidth="2" fill="none" strokeLinecap="round" />

        {/* Curled Pinky Finger (deep shadow background) */}
        <path
          d="M168 192 C 184 186, 204 192, 212 204 C 216 212, 208 220, 194 218 L 168 210 Z"
          fill="url(#tws-skin-deep)"
        />

        {/* Curled Ring Finger */}
        <path
          d="M142 170 C 160 160, 188 164, 204 178 C 214 188, 212 202, 198 204 C 178 204, 152 196, 140 184 Z"
          fill="url(#tws-skin-deep)"
        />
        <path d="M174 174 Q 186 180 184 192" stroke="rgba(28,14,6,0.45)" strokeWidth="1.2" fill="none" />

        {/* Thumb resting warmly along lower palm */}
        <path
          d="M138 198 C 154 188, 178 190, 192 204 C 198 212, 192 224, 178 226 C 156 226, 136 218, 132 208 C 130 202, 134 200, 138 198 Z"
          fill="url(#tws-skin-mid)"
        />
        {/* Thumb knuckle crease */}
        <path d="M160 198 Q 168 206 164 216" stroke="rgba(68,36,18,0.45)" strokeWidth="1.2" fill="none" />

        {/* MIDDLE FINGER (sits directly BEHIND/UNDER cigarette filter!) */}
        <path
          d="M94 146 C 98 134, 114 128, 134 132 L 178 144 C 186 148, 188 160, 178 166 C 162 170, 126 166, 102 158 C 94 155, 92 150, 94 146 Z"
          fill="url(#tws-skin-lit)"
        />
        {/* Middle finger cast shadow from cigarette */}
        <path
          d="M106 144 L 160 154"
          stroke="rgba(28,14,6,0.48)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Middle finger nail */}
        <path
          d="M96 145 C 99 138, 108 136, 114 139 C 115 145, 112 151, 105 152 C 98 152, 95 149, 96 145 Z"
          fill="url(#tws-nail)"
          opacity="0.92"
        />
        {/* Middle knuckle lines */}
        <path d="M134 136 Q 139 144 136 152" stroke="rgba(68,36,18,0.38)" strokeWidth="1.1" fill="none" />
        <path d="M156 140 Q 162 148 158 157" stroke="rgba(68,36,18,0.35)" strokeWidth="1.1" fill="none" />
      </svg>

      {/* Dynamic Lit Cigarette Layer — pinched cleanly BETWEEN middle (z-10) & index (z-30) fingers! */}
      <div
        className="absolute right-[104px] bottom-[122px] origin-right flex flex-row-reverse items-center z-20"
        style={{ transform: 'rotate(19deg)' }}
      >
        {/* Fixed Honey-Cork Filter Tip pinched inside fingers */}
        <div className="relative shrink-0 w-[48px] h-[16px] cork-filter-tip rounded-r-full shadow-[0_3px_10px_rgba(0,0,0,0.52)]">
          <span className="pointer-events-none absolute inset-x-1 top-[2px] h-[26%] rounded-full bg-gradient-to-b from-white/42 to-transparent" />
          <span className="absolute left-0 inset-y-0 w-[3px] bg-gradient-to-b from-[#fae6ad] via-[#c78b2f] to-[#744c12]" />
        </div>

        {/* Full-Length Ribbed Rolled Paper — visibly shrinks toward the cork filter as you type */}
        <div
          className="relative h-[16px] stick-paper-horizontal transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-start shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
          style={{ width: `${paperLengthPx}px` }}
        >
          <span className="pointer-events-none absolute inset-x-0 top-[2px] h-[26%] bg-gradient-to-b from-white/62 to-transparent" />
          {paperLengthPx > 46 && (
            <span
              className="absolute right-3 w-3 h-2 rounded-full crimson-ribbon border border-brand-gold-light/70 opacity-92"
              aria-hidden="true"
            />
          )}

          {/* Charred ash cuff + glowing clickable ember tip */}
          <div className="relative h-full flex flex-row-reverse items-center shrink-0">
            <span className="h-full w-3.5 bg-gradient-to-l from-[#968e85] via-[#4a443f] to-[#201c19]" />
            <button
              type="button"
              onClick={() => onTapAsh?.()}
              disabled={isAshing || !onTapAsh}
              title="Tap ash / take a drag"
              aria-label="Tap ash and exhale smoke"
              className={`pointer-events-auto relative h-full w-4 rounded-l-full focus:outline-hidden transition-transform cursor-pointer hover:scale-110 ${
                isAshing
                  ? 'bg-gradient-to-l from-[#6c655f] to-[#46413d]'
                  : isInhaling
                    ? 'bg-gradient-to-l from-[#ff1e00] via-[#ff9d00] to-[#fffad1] animate-ember-inhale'
                    : 'bg-gradient-to-l from-[#ff2e00] via-[#ff7b14] to-[#fff0a8] ember-glow'
              }`}
            >
              {isInhaling && !isAshing && (
                <span
                  className="pointer-events-none absolute -inset-5 rounded-full blur-md opacity-92"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,152,32,0.9) 0%, rgba(255,58,0,0.4) 55%, transparent 80%)',
                  }}
                />
              )}
            </button>

            {/* Continuous silky SVG curling smoke rising straight upward off the hand-held tip */}
            {!isAshing && (
              <svg
                viewBox="0 0 64 126"
                className="pointer-events-none absolute -left-8 -top-[122px] w-16 h-[126px] overflow-visible opacity-92"
                style={{ transform: 'rotate(-19deg)' }}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="tws-hand-smoke-grad" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stopColor="rgba(255,248,236,0.92)" />
                    <stop offset="48%" stopColor="rgba(218,206,190,0.54)" />
                    <stop offset="100%" stopColor="rgba(218,206,190,0)" />
                  </linearGradient>
                </defs>
                <path
                  d="M32 124 C 10 96, 54 72, 24 46 C 8 24, 42 10, 28 0"
                  fill="none"
                  stroke="url(#tws-hand-smoke-grad)"
                  strokeWidth={isInhaling ? '6' : '4'}
                  strokeLinecap="round"
                  className="animate-tip-smoke"
                />
                <path
                  d="M36 124 C 52 94, 12 72, 38 44 C 54 22, 18 10, 34 0"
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

            {/* Heavy rolling exhaled smoke chunks drifting across the antique page */}
            {!isAshing && exhaleKey > 0 && (
              <div
                key={exhaleKey}
                className="pointer-events-none absolute -left-8 -top-8 z-40"
                style={{ transform: 'rotate(-19deg)' }}
                aria-hidden="true"
              >
                <span className="absolute -left-16 -top-10 w-44 h-28 rounded-full blur-xl animate-exhale-plume dark:bg-[radial-gradient(ellipse,rgba(248,242,232,0.74)_0%,rgba(212,200,184,0.42)_52%,transparent_78%)] bg-[radial-gradient(ellipse,rgba(148,136,120,0.46)_0%,rgba(178,166,150,0.24)_56%,transparent_80%)]" />
                <span
                  className="absolute -left-24 -top-12 w-52 h-32 rounded-full blur-2xl animate-exhale-plume-wide dark:bg-[radial-gradient(ellipse,rgba(242,234,222,0.68)_0%,rgba(196,184,168,0.34)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(136,124,110,0.42)_0%,rgba(168,156,142,0.22)_58%,transparent_82%)]"
                  style={{ animationDelay: '85ms' }}
                />
                <span
                  className="absolute -left-20 -top-16 w-56 h-36 rounded-full blur-3xl animate-exhale-plume-center dark:bg-[radial-gradient(ellipse,rgba(250,244,234,0.62)_0%,rgba(210,198,182,0.32)_56%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(142,130,116,0.38)_0%,rgba(172,160,146,0.18)_58%,transparent_82%)]"
                  style={{ animationDelay: '175ms' }}
                />
                <span
                  className="absolute -left-10 -top-4 w-40 h-24 rounded-full blur-2xl animate-exhale-plume-wide dark:bg-[radial-gradient(ellipse,rgba(244,238,228,0.56)_0%,rgba(198,186,170,0.26)_58%,transparent_82%)] bg-[radial-gradient(ellipse,rgba(130,118,104,0.36)_0%,rgba(162,150,136,0.18)_60%,transparent_82%)]"
                  style={{ animationDelay: '290ms' }}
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

      {/* Foreground INDEX FINGER overlapping top of the cork filter for real 3D grip occlusion */}
      <svg
        viewBox="0 0 300 280"
        className="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-30"
        aria-hidden="true"
      >
        <path
          d="M98 118 C 102 104, 120 98, 144 106 L 194 126 C 204 132, 202 146, 190 150 C 170 152, 130 140, 106 130 C 98 127, 96 122, 98 118 Z"
          fill="url(#tws-skin-lit)"
          filter="drop-shadow(0px 4px 5px rgba(0,0,0,0.42))"
        />
        {/* Fingernail with delicate crescent highlight */}
        <path
          d="M100 118 C 104 110, 114 108, 120 112 C 122 118, 118 124, 110 125 C 102 125, 99 122, 100 118 Z"
          fill="url(#tws-nail)"
        />
        <path
          d="M103 115 C 106 112, 112 111, 116 113"
          stroke="rgba(255,250,242,0.58)"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
        />
        {/* Phalange knuckle creases */}
        <path d="M138 112 Q 144 120 140 128" stroke="rgba(68,36,18,0.4)" strokeWidth="1.2" fill="none" />
        <path d="M164 120 Q 170 129 166 138" stroke="rgba(68,36,18,0.38)" strokeWidth="1.2" fill="none" />
        {/* Warm glowing ember rim-light kissing the upper fingertip */}
        <path
          d="M100 116 C 108 103, 126 99, 144 106"
          fill="none"
          stroke={isInhaling ? 'rgba(255,188,88,0.98)' : 'rgba(255,214,152,0.56)'}
          strokeWidth={isInhaling ? '3.4' : '1.8'}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
