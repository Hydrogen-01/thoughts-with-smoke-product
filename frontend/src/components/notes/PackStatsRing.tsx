import { Flame, CircleDot, Pin } from 'lucide-react';

export interface PackStatsRingProps {
  totalSaved: number;
  freshLeft: number;
  packCapacity: number;
  pinnedCount: number;
  activeBurnPercent: number;
  onPullNew: () => void;
  onViewAshtray: () => void;
}

/**
 * Gallery-grade glowing circular stats ring card inspired by the reference dashboard,
 * styled in Gold Flake honey-cork amber, ivory paper, and heritage crimson.
 */
export function PackStatsRing({
  totalSaved,
  freshLeft,
  packCapacity,
  pinnedCount,
  activeBurnPercent,
  onPullNew,
  onViewAshtray,
}: PackStatsRingProps) {
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const smokedRatio = Math.max(
    0.08,
    Math.min(1, (packCapacity - freshLeft) / packCapacity || activeBurnPercent / 100 || 0.14)
  );
  const strokeDashoffset = circumference * (1 - smokedRatio);

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-brand-gold/25 dark:border-brand-gold/18 bg-card/90 backdrop-blur-xl p-5 flex flex-col justify-between shadow-[0_24px_54px_-28px_rgba(0,0,0,0.45)] dark:shadow-[0_24px_54px_-26px_rgba(0,0,0,0.75)]"
      data-testid="pack-stats-ring"
    >
      {/* Subtle warm ember vignette from bottom edge */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-36 opacity-18 dark:opacity-50"
        style={{
          background:
            'radial-gradient(ellipse 95% 100% at 50% 112%, rgba(182, 42, 38, 0.55), rgba(216, 145, 36, 0.22) 52%, transparent 80%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-center justify-between">
        <h3 className="font-serif font-bold text-xl tracking-wide text-foreground">
          Pack &amp; Ashtray
        </h3>
        <button
          type="button"
          onClick={onViewAshtray}
          className="text-[11px] font-mono text-brand-gold-deep dark:text-brand-gold hover:underline tracking-wide"
        >
          See all →
        </button>
      </div>

      {/* Glowing Concentric Progress Ring */}
      <div className="relative z-10 flex items-center justify-center my-3">
        <svg className="w-[158px] h-[158px] -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
          <defs>
            <linearGradient id="tws-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F3D693" />
              <stop offset="48%" stopColor="#DB9528" />
              <stop offset="100%" stopColor="#B42724" />
            </linearGradient>
            <filter id="tws-ring-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Delicate outer dashed tick ring */}
          <circle
            cx="70"
            cy="70"
            r={66}
            fill="none"
            stroke="currentColor"
            className="text-brand-gold/25"
            strokeWidth="1"
            strokeDasharray="2 5"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-foreground/10"
            strokeWidth="11"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="url(#tws-ring-grad)"
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            filter="url(#tws-ring-glow)"
            className="transition-all duration-700 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-muted-foreground">
            In Ashtray
          </span>
          <span className="font-serif font-bold text-4xl text-foreground leading-none mt-1 tabular-nums">
            {totalSaved}
          </span>
          <span className="text-[10px] font-mono text-brand-gold-deep dark:text-brand-gold font-semibold mt-1 tabular-nums">
            {freshLeft}/{packCapacity} fresh
          </span>
        </div>
      </div>

      {/* Bottom 3 Tactile Stat Badges */}
      <div className="relative z-10 grid grid-cols-3 gap-2 text-center pt-1">
        <button
          type="button"
          onClick={onPullNew}
          className="group flex flex-col items-center gap-1.5 rounded-2xl py-2 hover:bg-foreground/[0.05] transition-colors"
        >
          <span className="w-10 h-10 rounded-full crimson-ribbon flex items-center justify-center shadow-md ring-1 ring-brand-gold/30 group-hover:scale-105 transition-transform">
            <Flame className="w-4 h-4 text-brand-gold-light" />
          </span>
          <span className="font-bold text-sm text-foreground leading-none tabular-nums">{freshLeft}</span>
          <span className="text-[10px] font-mono text-muted-foreground">Fresh</span>
        </button>

        <button
          type="button"
          onClick={onViewAshtray}
          className="group flex flex-col items-center gap-1.5 rounded-2xl py-2 hover:bg-foreground/[0.05] transition-colors"
        >
          <span className="w-10 h-10 rounded-full bg-brand-gold/20 border border-brand-gold/45 flex items-center justify-center group-hover:scale-105 transition-transform">
            <CircleDot className="w-4 h-4 text-brand-gold-deep dark:text-brand-gold" />
          </span>
          <span className="font-bold text-sm text-foreground leading-none tabular-nums">{totalSaved}</span>
          <span className="text-[10px] font-mono text-muted-foreground">Saved</span>
        </button>

        <div className="flex flex-col items-center gap-1.5 rounded-2xl py-2">
          <span className="w-10 h-10 rounded-full bg-brand-gold/18 border border-brand-gold/40 flex items-center justify-center">
            <Pin className="w-4 h-4 text-brand-gold-deep dark:text-brand-gold-light" />
          </span>
          <span className="font-bold text-sm text-foreground leading-none tabular-nums">{pinnedCount}</span>
          <span className="text-[10px] font-mono text-muted-foreground">Pinned</span>
        </div>
      </div>
    </div>
  );
}
