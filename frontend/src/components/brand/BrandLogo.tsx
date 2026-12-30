export interface BrandLogoProps {
  size?: number;
  showText?: boolean;
  showTagline?: boolean;
  className?: string;
  isCollapsed?: boolean;
}

export function BrandLogo({
  size = 36,
  showText = true,
  showTagline = false,
  className = '',
  isCollapsed = false,
}: BrandLogoProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Gold Heritage Pack Emblem SVG */}
      <svg
        viewBox="0 0 40 40"
        width={size}
        height={size}
        className="shrink-0 rounded-[10px] shadow-md transition-transform duration-200 ring-1 ring-brand-gold/40"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="tws-gold-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6C785" />
            <stop offset="50%" stopColor="#C8923A" />
            <stop offset="100%" stopColor="#85581C" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="10" fill="#1C1611" />
        {/* Smoke wisp */}
        <path
          d="M21 15C15.5 12 24.5 9 19.5 4.5"
          fill="none"
          stroke="#C8BDAE"
          strokeWidth="1.9"
          strokeLinecap="round"
          opacity="0.85"
        />
        {/* Rolled ivory stick emerging from gold pack */}
        <rect x="17" y="13" width="6" height="14" rx="2" fill="#F4EFE4" />
        <rect x="17" y="13" width="6" height="5" rx="1.5" fill="#DD9534" />
        {/* Gold flip-top collar & base */}
        <rect x="9" y="23" width="22" height="12" rx="3" fill="url(#tws-gold-grad)" />
        <rect x="9" y="27" width="22" height="2.6" fill="#9E1F1E" />
      </svg>

      {/* Typography */}
      {showText && !isCollapsed && (
        <div className="flex flex-col min-w-0">
          <div className="flex items-baseline gap-1">
            <span className="font-serif font-bold text-lg sm:text-xl tracking-wide text-foreground truncate leading-none">
              Thoughts <span className="italic font-semibold text-brand-gold-deep dark:text-brand-gold">with</span> Smoke
            </span>
          </div>
          {showTagline && (
            <span className="text-[11px] text-muted-foreground font-mono uppercase tracking-[0.14em] truncate mt-1">
              Where Thoughts Take Shape
            </span>
          )}
        </div>
      )}
    </div>
  );
}
