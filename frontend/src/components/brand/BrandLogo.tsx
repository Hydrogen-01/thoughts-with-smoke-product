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
      {/* Brand Symbol SVG */}
      <svg
        viewBox="0 0 40 40"
        width={size}
        height={size}
        className="shrink-0 rounded-[10px] shadow-sm transition-transform duration-200"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="11" fill="#212121" />
        <path
          d="M20.5 20C13 16.5 25.5 12.5 18.5 6.5"
          fill="none"
          stroke="#9A9CA0"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect x="9" y="24" width="22" height="8" rx="4" fill="#F2F3F4" />
        <rect x="21" y="24" width="10" height="8" rx="4" fill="#F48037" />
      </svg>

      {/* Typography */}
      {showText && !isCollapsed && (
        <div className="flex flex-col min-w-0">
          <div className="flex items-baseline">
            <span className="font-sans font-bold text-base sm:text-lg tracking-tight text-foreground truncate">
              Thoughts<span className="text-brand-orange font-normal"> with</span> Smoke
            </span>
          </div>
          {showTagline && (
            <span className="text-xs text-muted-foreground font-sans font-normal truncate">
              Where Thoughts Take Shape.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
