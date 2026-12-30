import { useState, type CSSProperties } from 'react';
import { Flame, RotateCw, CircleDot, ArrowDown, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { NoteWithRelations } from '@/lib/api/types';

export type RitualPhase = 'idle' | 'pulling' | 'lighting' | 'lit' | 'ashing';

export interface SmokeRitualShowcaseProps {
  phase: RitualPhase;
  freshLeft: number;
  packCapacity: number;
  savedNotes: NoteWithRelations[];
  totalSavedCount: number;
  onPullNew: () => void;
  onRefillPack: () => void;
  onOpenNote: (note: NoteWithRelations) => void;
  onBrowseAshtray: () => void;
}

const STICK_SLOTS = [
  // Back row (5 sticks tucked slightly higher behind the front row)
  { offsetX: -48, heightPct: 92, tilt: -2.4, depth: 'back' },
  { offsetX: -24, heightPct: 97, tilt: -1.1, depth: 'back' },
  { offsetX: 0, heightPct: 100, tilt: 0.0, depth: 'back' },
  { offsetX: 24, heightPct: 96, tilt: 1.0, depth: 'back' },
  { offsetX: 48, heightPct: 91, tilt: 2.4, depth: 'back' },
  // Front row (5 sticks nestled cleanly in front, peeking staggered above the bronze collar)
  { offsetX: -42, heightPct: 86, tilt: -1.8, depth: 'front' },
  { offsetX: -21, heightPct: 93, tilt: -0.7, depth: 'front' },
  { offsetX: 1, heightPct: 98, tilt: 0.3, depth: 'front' },
  { offsetX: 22, heightPct: 92, tilt: 1.2, depth: 'front' },
  { offsetX: 43, heightPct: 85, tilt: 2.1, depth: 'front' },
];

const BUTT_POSITIONS = [
  { x: 26, y: 34, rotate: 32, len: 54 },
  { x: 58, y: 24, rotate: 142, len: 48 },
  { x: 70, y: 58, rotate: -148, len: 52 },
  { x: 36, y: 70, rotate: -26, len: 50 },
  { x: 52, y: 48, rotate: 68, len: 46 },
  { x: 20, y: 54, rotate: 8, len: 44 },
];

/**
 * Photorealistic layered CSS/SVG Gold Flake Reserve cigarette box.
 * No trademark logos or health-warning imagery; pure studio-lit foil, cork & paper craft.
 */
export function CigarettePackVisual({
  freshLeft,
  packCapacity,
  isPulling,
  onClick,
  size = 'default',
  hideCaption = false,
}: {
  freshLeft: number;
  packCapacity: number;
  isPulling: boolean;
  onClick: () => void;
  size?: 'default' | 'hero';
  hideCaption?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const clampedFresh = Math.max(0, Math.min(packCapacity, freshLeft));
  const leadStickIndex = clampedFresh > 0 ? clampedFresh - 1 : -1;

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      disabled={isPulling}
      data-testid="cigarette-box-trigger"
      aria-label={
        clampedFresh > 0
          ? `Pull a fresh cigarette from the pack (${clampedFresh} of ${packCapacity} remaining)`
          : 'Open a fresh pack of cigarettes'
      }
      className="group relative flex flex-col items-center focus:outline-hidden cursor-pointer select-none"
    >
      {/* Surface contact shadow */}
      <div
        className={`pointer-events-none absolute -bottom-3 rounded-full bg-black/35 dark:bg-black/75 blur-xl transition-transform duration-300 group-hover:scale-105 ${
          size === 'hero' ? 'w-[220px] h-9' : 'w-[174px] h-7'
        }`}
        aria-hidden="true"
      />

      {/* Main pack assembly */}
      <div
        className={`relative w-[176px] h-[238px] flex items-end justify-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          size === 'hero'
            ? 'scale-[1.16] sm:scale-[1.32] group-hover:-translate-y-2'
            : 'group-hover:-translate-y-1.5'
        }`}
      >
        {/* Back open hinged flip-top lid */}
        <div
          className={`absolute top-[42px] left-[11px] right-[11px] h-[68px] rounded-t-xl border border-brand-gold-light/40 origin-bottom transition-transform duration-500 ${
            isPulling
              ? 'animate-lid-open'
              : hovered
                ? '[transform:perspective(500px)_rotateX(-36deg)_translateY(-3px)]'
                : '[transform:perspective(500px)_rotateX(-18deg)]'
          }`}
          style={{
            background:
              'linear-gradient(180deg, #9d6d28 0%, #684517 65%, #3c270c 100%)',
            boxShadow: 'inset 0 2px 4px rgba(255,232,180,0.3)',
          }}
          aria-hidden="true"
        >
          {/* Inner lid crease shadow */}
          <div className="absolute inset-x-2 top-2 h-px bg-brand-gold-light/30" />
          <div className="absolute inset-x-3 bottom-1 h-4 bg-gradient-to-t from-black/55 to-transparent" />
        </div>

        {/* Hollow dark foil cavity housing the standing cigarettes */}
        <div
          className="absolute top-[64px] left-[12px] right-[12px] h-[94px] rounded-t-md pack-inner-cavity border-x border-t border-[#7a5420]/50 overflow-visible"
          aria-hidden="true"
        >
          {/* Brushed bronze inner foil collar lip */}
          <div
            className="absolute bottom-0 inset-x-0 h-[28px] gold-collar-surface border-t border-[#e9c878]/35 z-20"
            style={{
              clipPath:
                'polygon(0 0, 18% 0, 24% 38%, 76% 38%, 82% 0, 100% 0, 100% 100%, 0 100%)',
            }}
          />

          {/* Standing full-length fresh rolled cigarettes (bottom hidden deep inside pack behind front foil) */}
          {clampedFresh === 0 ? (
            <div className="absolute inset-x-0 bottom-7 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-brand-gold-light/60">
                Pack Empty
              </span>
            </div>
          ) : (
            <div className="absolute inset-x-0 -bottom-[72px] h-[204px] flex items-end justify-center z-10">
              {STICK_SLOTS.slice(0, clampedFresh).map((slot, idx) => {
                const isLead = idx === leadStickIndex;
                const shouldRise = isPulling && isLead;
                const hoverLift = hovered && isLead && !isPulling ? -22 : hovered ? -5 : 0;

                return (
                  <div
                    key={idx}
                    className={`absolute bottom-0 w-[19px] origin-bottom transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      shouldRise
                        ? 'animate-cig-pull-out z-30'
                        : slot.depth === 'front'
                          ? 'z-20'
                          : 'z-10 brightness-90'
                    }`}
                    style={{
                      height: `${Math.round((slot.heightPct / 100) * 196)}px`,
                      left: `calc(50% + ${slot.offsetX}px - 9.5px)`,
                      transform: shouldRise
                        ? undefined
                        : `translateY(${hoverLift}px) rotate(${slot.tilt}deg)`,
                      filter: 'drop-shadow(1px 3px 4px rgba(0,0,0,0.48))',
                    }}
                  >
                    {/* Top ellipse showing hollow cork filter face */}
                    <div
                      className="absolute -top-[2px] inset-x-[0.5px] h-[5px] rounded-full z-20"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 45%, #ebe4d6 0%, #cfc6b5 62%, #a89984 100%)',
                        border: '0.75px solid #d48c2d',
                      }}
                    />

                    {/* Realistic Honey-Cork Filter Tip (~27% of full cigarette length) */}
                    <div className="relative w-full h-[27%] cork-vertical-tip rounded-t-[3px]">
                      {/* Metallic gold divider ring */}
                      <div className="absolute bottom-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#7c5316] via-[#f8e5ad] to-[#7c5316]" />
                    </div>

                    {/* Full-Length Ribbed White Cigarette Paper (~73% of full cigarette length) */}
                    <div className="relative w-full h-[73%] stick-vertical-paper overflow-hidden rounded-b-[1px]">
                      {/* Heritage burgundy crest medallion printed near cork ring */}
                      <div className="absolute top-[9px] left-1/2 -translate-x-1/2 w-[12px] h-[6px] rounded-full crimson-ribbon border border-brand-gold-light/70 flex items-center justify-center opacity-95">
                        <span className="w-1.5 h-[0.7px] bg-brand-ivory/85" />
                      </div>
                      {/* Subtle unlit packed tobacco tip shading at bottom end */}
                      <div className="absolute bottom-0 inset-x-0 h-[4px] bg-gradient-to-t from-[#5e4628]/70 to-transparent" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Front Gold Flake Reserve Foil Pack Body */}
        <div className="relative z-30 w-[166px] h-[132px] rounded-b-xl rounded-t-[3px] pack-foil-body border border-brand-gold-light/45 overflow-hidden flex flex-col justify-between p-3">
          {/* Anisotropic specular glint on hover */}
          <div
            className="pointer-events-none absolute inset-y-0 -left-full w-2/3 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-1000 group-hover:translate-x-[360%] skew-x-[-20deg]"
            aria-hidden="true"
          />

          {/* Recessed top edge bevel */}
          <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#7d5215] via-[#fae4a9] to-[#7d5215]" />

          {/* Embossed double hairline border */}
          <div className="absolute inset-[6px] rounded-b-lg border border-[#3d2508]/25 pointer-events-none" />

          {/* Subtle paper grain overlay */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, #3b2206 0px, #3b2206 1px, transparent 1px, transparent 3px)',
            }}
            aria-hidden="true"
          />

          {/* Top Reserve Header Band */}
          <div className="relative z-10 flex items-center justify-between pt-0.5">
            <span className="text-[8px] font-mono uppercase tracking-[0.22em] text-[#3c2408]/80 font-semibold">
              Honey Dew
            </span>
            <span className="text-[8px] font-mono uppercase tracking-[0.18em] text-[#3c2408]/85 font-semibold">
              {clampedFresh}/{packCapacity}
            </span>
          </div>

          {/* Center Heritage Crest Medallion */}
          <div className="relative z-10 flex flex-col items-center justify-center my-auto">
            <div className="px-3.5 py-1.5 rounded-full crimson-ribbon border border-[#f5dfa4]/75 shadow-[0_3px_10px_rgba(0,0,0,0.35)] text-center">
              <p className="font-serif font-bold text-[13px] leading-none tracking-[0.12em] text-[#faf3e2]">
                RESERVE
              </p>
            </div>
            <p className="mt-1.5 font-serif italic font-semibold text-[11px] tracking-wide text-[#3b2206]">
              Thoughts with Smoke
            </p>
          </div>

          {/* Bottom crimson stripe + gold caption */}
          <div className="relative z-10 flex items-center gap-1.5">
            <span className="h-[2px] flex-1 bg-brand-crimson/80 rounded-full" />
            <span className="text-[7px] font-mono uppercase tracking-[0.2em] text-[#3b2206]/85 font-semibold">
              Fresh Pack
            </span>
            <span className="h-[2px] flex-1 bg-brand-crimson/80 rounded-full" />
          </div>
        </div>
      </div>

      {/* Caption below pack */}
      {!hideCaption && (
        <div className="mt-4 text-center space-y-0.5">
          <p className="font-serif font-bold text-base text-foreground group-hover:text-brand-gold-deep dark:group-hover:text-brand-gold transition-colors">
            {clampedFresh > 0 ? 'Cigarette Box' : 'Empty Pack'}
          </p>
          <p className="text-[11px] font-mono text-muted-foreground">
            {clampedFresh > 0 ? 'Click to pull & light a new note' : 'Click to open a fresh pack'}
          </p>
        </div>
      )}
    </button>
  );
}

/**
 * Brushed antique brass flip lighter with animated flint sparks and flickering flame.
 */
export function BrassLighterIgnitionOverlay({ className = '' }: { className?: string }) {
  return (
    <div
      data-testid="lighter-ignition-stage"
      className={`relative w-full min-h-[380px] flex flex-col items-center justify-center py-10 px-4 overflow-visible select-none ${className}`}
    >
      {/* Warm flickering light halo filling the studio */}
      <div
        className="pointer-events-none absolute w-72 h-72 rounded-full blur-[90px] opacity-65 animate-pulse"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 165, 52, 0.65) 0%, rgba(190, 56, 22, 0.28) 52%, transparent 78%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-center justify-center">
        {/* Horizontal Cigarette hovering ready to be lit */}
        <div className="relative flex items-center">
          {/* Fixed cork tip */}
          <div className="relative w-20 h-7 cork-filter-tip rounded-l-full shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
            <span className="pointer-events-none absolute inset-x-1 top-[2px] h-[28%] rounded-full bg-gradient-to-b from-white/40 to-transparent" />
            <span className="absolute right-0 inset-y-0 w-[3px] bg-gradient-to-b from-[#fae7b2] via-[#c78b2e] to-[#754d13]" />
          </div>

          {/* Ribbed horizontal paper */}
          <div className="relative w-44 sm:w-56 h-7 stick-paper-horizontal shadow-[0_6px_18px_rgba(0,0,0,0.42)] flex items-center">
            <span className="pointer-events-none absolute inset-x-0 top-[2px] h-[26%] bg-gradient-to-b from-white/60 to-transparent" />
            <span className="ml-4 px-1.5 h-2.5 rounded-full crimson-ribbon border border-brand-gold-light/65" />
          </div>

          {/* Charred glowing ember tip being ignited */}
          <div className="relative h-7 w-4 rounded-r-full bg-gradient-to-r from-[#3a332d] via-[#ff3c00] to-[#fff1aa] ember-glow">
            {/* Rising curling ignition smoke */}
            <svg
              viewBox="0 0 60 90"
              className="pointer-events-none absolute -right-5 -top-20 w-14 h-22 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="tws-ignite-smoke" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="rgba(255,244,226,0.72)" />
                  <stop offset="50%" stopColor="rgba(220,210,196,0.35)" />
                  <stop offset="100%" stopColor="rgba(220,210,196,0)" />
                </linearGradient>
              </defs>
              <path
                d="M28 86 C 10 66, 46 48, 24 28 C 12 16, 36 8, 26 0"
                fill="none"
                stroke="url(#tws-ignite-smoke)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="16 8"
                className="animate-smoke-drift"
              />
              <path
                d="M32 86 C 42 68, 16 50, 34 30 C 44 18, 22 10, 32 0"
                fill="none"
                stroke="url(#tws-ignite-smoke)"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.65"
                className="animate-smoke-drift"
                style={{ animationDelay: '-1.2s' }}
              />
            </svg>
          </div>
        </div>

        {/* Sweeping Brushed Chrome Zippo Flip Lighter (~75% of total cigarette length!) */}
        <div
          className="relative -ml-4 mt-28 animate-lighter-sweep"
          style={{ transformOrigin: 'center center' }}
          aria-hidden="true"
        >
          <div className="scale-[1.48] sm:scale-[1.58] origin-bottom-left relative">
          {/* Tall Teardrop Zippo Flame: electric blue base -> white-hot core -> warm amber tip */}
          <div className="absolute -top-[104px] left-[19px] w-10 h-20 animate-flame-flicker origin-bottom pointer-events-none z-20">
            <div
              className="absolute inset-0 blur-[1px]"
              style={{
                borderRadius: '50% 50% 42% 42% / 78% 78% 22% 22%',
                background:
                  'linear-gradient(180deg, #ff7f11 0%, #ffc84a 26%, #fffdf0 58%, #2a6ef5 84%, #10328a 100%)',
                boxShadow: '0 0 22px 6px rgba(255, 168, 52, 0.55), 0 0 12px 2px rgba(42, 110, 245, 0.35)',
              }}
            />
            <div
              className="absolute bottom-[4px] left-1/2 -translate-x-1/2 w-[14px] h-[22px]"
              style={{
                borderRadius: '50% 50% 46% 46% / 72% 72% 28% 28%',
                background: 'linear-gradient(180deg, rgba(255,255,245,0.9) 0%, #2563eb 68%, #0c1f5c 100%)',
              }}
            />
          </div>

          {/* Flint Sparks bursting off the knurled wheel */}
          <span
            className="absolute -top-10 left-8 w-1.5 h-1.5 rounded-full bg-[#fff3b0] shadow-[0_0_8px_#ff9d00] animate-spark"
            style={{ '--sx': '-26px', '--sy': '-38px' } as CSSProperties}
          />
          <span
            className="absolute -top-9 left-11 w-1 h-1 rounded-full bg-[#ffd166] shadow-[0_0_6px_#ff6b00] animate-spark"
            style={{ '--sx': '24px', '--sy': '-42px', animationDelay: '60ms' } as CSSProperties}
          />
          <span
            className="absolute -top-8 left-10 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffb703] animate-spark"
            style={{ '--sx': '-10px', '--sy': '-48px', animationDelay: '110ms' } as CSSProperties}
          />

          {/* Hinged open brushed-chrome lid leaning left (matching photo!) */}
          <div
            className="absolute -top-[52px] -left-[34px] w-[30px] h-[52px] rounded-t-lg rounded-bl-[2px] chrome-zippo-body border border-white/55 origin-bottom-right -rotate-[12deg] shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
          >
            {/* Inner metallic lid thickness rim */}
            <span className="absolute right-0 inset-y-[2px] w-[3px] bg-gradient-to-b from-white/75 via-[#686d73] to-[#2c2f33]" />
          </div>

          {/* Hinge pin rivet connecting open lid to body */}
          <span className="absolute -top-[9px] -left-[3px] w-3 h-3 rounded-full bg-gradient-to-br from-[#e2e6ea] to-[#585c62] border border-[#2d3034] flex items-center justify-center z-20">
            <span className="w-1 h-1 rounded-full bg-[#2b2e33]" />
          </span>

          {/* Perforated Stainless-Steel Chimney Wind Guard with 8 iconic round vent holes */}
          <div className="relative ml-[16px] w-[36px] h-[30px] rounded-t-[3px] chrome-zippo-body border border-white/45 flex flex-col justify-evenly py-1 px-1 z-10">
            {/* Top row: 3 holes */}
            <div className="flex justify-between px-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
            </div>
            {/* Middle row: 2 staggered holes */}
            <div className="flex justify-around px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
            </div>
            {/* Bottom row: 3 holes */}
            <div className="flex justify-between px-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#1a1c1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
            </div>

            {/* Exposed knurled flint striker wheel + silver rivet on right side */}
            <div className="absolute -right-[10px] top-[3px] w-[14px] h-[18px] rounded-full bg-[#24272b] border-[1.5px] border-dashed border-[#8a9096] flex items-center justify-center shadow-md">
              <span className="w-2 h-2 rounded-full bg-gradient-to-br from-[#e6eaee] to-[#5d6268] border border-black/50" />
            </div>
          </div>

          {/* Brass cam/flint screw cap glinting on flat insert deck */}
          <span className="absolute right-[10px] top-[24px] w-2.5 h-1.5 rounded-t-[2px] bg-gradient-to-b from-[#f7df8f] via-[#c78f2e] to-[#7a5212] border border-[#5e3d0a]/60 z-10" />

          {/* Brushed Satin Chrome Main Body */}
          <div className="relative w-[72px] h-[74px] rounded-b-[10px] rounded-t-[2px] chrome-zippo-body border border-white/40 overflow-hidden">
            {/* Crisp horizontal top seam bevel */}
            <span className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#585c62] via-white/90 to-[#484c52]" />
            {/* Subtle vertical specular shoulder highlight */}
            <span className="pointer-events-none absolute left-[9px] inset-y-0 w-[6px] bg-gradient-to-r from-white/55 to-transparent" />
          </div>
          </div>
        </div>
      </div>

      <p className="relative z-10 mt-14 text-xs font-mono uppercase tracking-[0.22em] text-brand-gold-deep dark:text-brand-gold font-semibold animate-pulse">
        Striking flame &amp; lighting your thought...
      </p>
    </div>
  );
}

/**
 * Sculpted circular obsidian/stone ashtray holding real smoked cigarette buds (saved notes).
 */
export function AshtrayVisual({
  savedNotes,
  totalSavedCount,
  isReceivingAsh,
  onOpenNote,
  onBrowseAshtray,
  size = 'default',
  hideCaption = false,
}: {
  savedNotes: NoteWithRelations[];
  totalSavedCount: number;
  isReceivingAsh: boolean;
  onOpenNote: (note: NoteWithRelations) => void;
  onBrowseAshtray: () => void;
  size?: 'default' | 'hero';
  hideCaption?: boolean;
}) {
  const [hoveredBudId, setHoveredBudId] = useState<string | null>(null);
  const buds = savedNotes.slice(0, 6);
  const hoveredNote = hoveredBudId ? buds.find((n) => n.id === hoveredBudId) ?? null : null;

  return (
    <div className="relative flex flex-col items-center select-none">
      {/* Surface contact shadow */}
      <div
        className={`pointer-events-none absolute -bottom-3 rounded-full bg-black/35 dark:bg-black/78 blur-xl ${
          size === 'hero' ? 'w-[248px] h-9' : 'w-[204px] h-8'
        }`}
        aria-hidden="true"
      />

      {/* Sculpted Circular Ashtray */}
      <div
        role="button"
        tabIndex={0}
        onClick={onBrowseAshtray}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onBrowseAshtray();
          }
        }}
        data-testid="ashtray-trigger"
        aria-label={`Ashtray with ${totalSavedCount} saved notes`}
        className={`group relative rounded-full flex items-center justify-center cursor-pointer transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-hidden ${
          size === 'hero'
            ? 'w-[228px] h-[228px] sm:w-[258px] sm:h-[258px] hover:-translate-y-2'
            : 'w-[204px] h-[204px] sm:w-[214px] sm:h-[214px] hover:-translate-y-1.5'
        }`}
      >
        {/* Outer bevelled dish rim (light & dark tuned) */}
        <div className="absolute inset-0 rounded-full ashtray-rim-light dark:ashtray-rim-dark border border-brand-gold/40 dark:border-brand-gold/25" />

        {/* 4 sculpted brass cigarette notches carved into the rim */}
        {[0, 90, 180, 270].map((deg) => (
          <div
            key={deg}
            className="pointer-events-none absolute inset-0"
            style={{ transform: `rotate(${deg}deg)` }}
            aria-hidden="true"
          >
            <span className="absolute top-[2px] left-1/2 -translate-x-1/2 w-5 h-3.5 rounded-b-full bg-background/80 dark:bg-[#100a08] border-x border-b border-brand-gold/45 shadow-[inset_0_2px_4px_rgba(0,0,0,0.65)]" />
          </div>
        ))}

        {/* Deep recessed velvet ash basin */}
        <div className="relative w-[154px] h-[154px] sm:w-[162px] sm:h-[162px] rounded-full ashtray-basin overflow-hidden border border-black/50">
          {/* Scattered realistic ash flakes & powder */}
          <div className="pointer-events-none absolute inset-0 opacity-65" aria-hidden="true">
            <span className="absolute top-[24%] left-[32%] w-1.5 h-1 rounded-full bg-[#a8a097]/75" />
            <span className="absolute top-[52%] left-[44%] w-2.5 h-1.5 rounded-full bg-[#7c746c]/80 rotate-12" />
            <span className="absolute top-[64%] left-[60%] w-2 h-1 rounded-full bg-[#b4aba1]/65" />
            <span className="absolute top-[36%] left-[68%] w-1 h-1 rounded-full bg-[#928980]/80" />
            <span className="absolute top-[74%] left-[38%] w-2 h-1 rounded-full bg-[#686058]/80 -rotate-12" />
            <span className="absolute top-[42%] left-[22%] w-1.5 h-1 rounded-full bg-[#8f877f]/70" />
          </div>

          {/* Empty ashtray prompt */}
          {buds.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5">
              <CircleDot className="w-5 h-5 text-brand-gold-light/50 mb-1" />
              <span className="text-[10px] font-mono text-[#cfc5b7]/70 leading-tight">
                No smoked buds yet
              </span>
            </div>
          ) : (
            /* Individual smoked cigarette buds mapped to real saved notes */
            buds.map((note, idx) => {
              const pos = BUTT_POSITIONS[idx % BUTT_POSITIONS.length];
              const isNewest = idx === 0;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenNote(note);
                  }}
                  onMouseEnter={() => setHoveredBudId(note.id)}
                  onMouseLeave={() => setHoveredBudId(null)}
                  title={note.title || 'Untitled Note'}
                  aria-label={`Open smoked note: ${note.title || 'Untitled Note'}`}
                  className="absolute h-[11px] rounded-l-full flex items-center transition-transform duration-200 hover:scale-125 hover:z-30 focus:outline-hidden"
                  style={{
                    width: `${pos.len}px`,
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transform: `translate(-50%, -50%) rotate(${pos.rotate}deg)`,
                    filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.72))',
                  }}
                >
                  {/* Cork filter stub */}
                  <span className="h-full w-[58%] cork-filter-tip rounded-l-full relative">
                    <span className="absolute right-0 inset-y-0 w-[1.5px] bg-[#f5df9c]" />
                  </span>
                  {/* Short smoked paper section */}
                  <span className="h-full w-[26%] stick-paper-horizontal" />
                  {/* Charred ash tip (subtle fading glow on newest bud) */}
                  <span
                    className={`h-full w-[16%] rounded-r-full ${
                      isNewest && isReceivingAsh
                        ? 'bg-gradient-to-r from-[#ff4500] to-[#ffd27a] ember-glow'
                        : 'bg-gradient-to-r from-[#6c655e] to-[#282421]'
                    }`}
                  />
                </button>
              );
            })
          )}

          {/* Receiving Ash Arc Animation + Soft Puff */}
          {isReceivingAsh && (
            <>
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full bg-gradient-to-tr from-[#9d948a]/60 via-[#cfc7bc]/40 to-transparent blur-md animate-ash-puff z-30"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 h-[12px] w-[54px] flex items-center animate-butt-arc z-40"
                aria-hidden="true"
              >
                <span className="h-full w-[58%] cork-filter-tip rounded-l-full" />
                <span className="h-full w-[24%] stick-paper-horizontal" />
                <span className="h-full w-[18%] rounded-r-full bg-gradient-to-r from-[#ff3300] to-[#ffd166] ember-glow" />
              </div>
            </>
          )}
        </div>

        {/* Floating hover preview pill for the hovered cigarette bud */}
        {hoveredNote && (
          <div
            className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap max-w-[200px] truncate px-3 py-1 rounded-full bg-popover/95 border border-brand-gold/40 text-popover-foreground text-[11px] font-medium shadow-lg z-40"
          >
            {hoveredNote.title || 'Untitled Note'}
          </div>
        )}
      </div>

      {/* Caption below ashtray */}
      {!hideCaption && (
        <div className="mt-4 text-center space-y-0.5">
          <p className="font-serif font-bold text-base text-foreground">
            Ashtray · <span className="tabular-nums">{totalSavedCount}</span> saved
          </p>
          <p className="text-[11px] font-mono text-muted-foreground">
            {buds.length > 0 ? 'Click any smoked bud to revisit' : 'Finished notes rest in ash'}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Single-Screen Hero Ritual Showcase:
 * Displays BOTH the Gold Flake Reserve Cigarette Box (new notes) AND the Crystal Ashtray
 * (saved notes) side by side on the single screen right after logging in, with full
 * pull -> brass lighter ignite -> burn -> throw-bud-into-ashtray choreography!
 */
export function SmokeRitualShowcase({
  phase,
  freshLeft,
  packCapacity,
  savedNotes,
  totalSavedCount,
  onPullNew,
  onRefillPack,
  onOpenNote,
  onBrowseAshtray,
}: SmokeRitualShowcaseProps) {
  const isPulling = phase === 'pulling';
  const isLighting = phase === 'lighting';
  const isAshing = phase === 'ashing';

  return (
    <section
      data-testid="ritual-hero-banner"
      className="relative overflow-hidden rounded-3xl border border-brand-gold/25 dark:border-brand-gold/20 bg-card/85 backdrop-blur-xl px-5 sm:px-8 py-6 sm:py-8 shadow-[0_28px_64px_-28px_rgba(0,0,0,0.48)] dark:shadow-[0_28px_64px_-24px_rgba(0,0,0,0.82)]"
    >
      {/* Dramatic studio spotlight radial washes (calibrated for light & dark mode) */}
      <div
        className="pointer-events-none absolute inset-0 dark:hidden"
        style={{
          background:
            'radial-gradient(ellipse 46% 78% at 20% 52%, rgba(216, 145, 36, 0.22), transparent 72%), radial-gradient(ellipse 44% 72% at 82% 56%, rgba(120, 96, 72, 0.14), transparent 70%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 hidden dark:block"
        style={{
          background:
            'radial-gradient(ellipse 46% 80% at 22% 52%, rgba(224, 155, 56, 0.28), rgba(166, 36, 34, 0.1) 48%, transparent 74%), radial-gradient(ellipse 42% 70% at 80% 58%, rgba(166, 36, 34, 0.14), transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* Ambient rising smoke plumes */}
      <div
        className="pointer-events-none absolute left-[24%] bottom-0 w-44 h-72 rounded-full bg-gradient-to-t from-brand-gold-light/18 via-white/8 to-transparent blur-3xl animate-smoke-rise"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-[20%] bottom-0 w-40 h-64 rounded-full bg-gradient-to-t from-brand-grey/18 via-white/8 to-transparent blur-3xl animate-smoke-rise-alt"
        aria-hidden="true"
      />

      {/* Top badge bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold crimson-ribbon text-brand-ivory shadow-sm">
            <Sparkles className="w-3 h-3 text-brand-gold-light" />
            <span>Gold Reserve</span>
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-mono bg-brand-gold/15 border border-brand-gold/35 text-brand-gold-deep dark:bg-background/55 dark:border-brand-gold/25 dark:text-brand-gold-light font-semibold tabular-nums">
            {freshLeft}/{packCapacity} fresh
          </span>
        </div>

        <span className="text-[11px] font-mono text-muted-foreground tracking-wide">
          {isPulling
            ? 'Drawing a fresh cigarette...'
            : isLighting
              ? 'Igniting with brass lighter...'
              : isAshing
                ? 'Stubbing out into the ashtray...'
                : 'Choose: a fresh cigarette or a smoked thought'}
        </span>
      </div>

      {/* Main Stage Body */}
      {isLighting ? (
        <BrassLighterIgnitionOverlay />
      ) : (
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[1fr_minmax(190px,240px)_1fr] items-center gap-8 md:gap-4 py-2">
          {/* LEFT: Cigarette Pack (New Notes) */}
          <div className="flex justify-center">
            <CigarettePackVisual
              freshLeft={freshLeft}
              packCapacity={packCapacity}
              isPulling={isPulling}
              onClick={freshLeft > 0 ? onPullNew : onRefillPack}
            />
          </div>

          {/* CENTER: Poetic Divider & Primary Controls */}
          <div className="flex flex-col items-center text-center gap-4">
            <div className="space-y-2">
              <h2 className="font-serif font-bold text-2xl sm:text-[28px] leading-[1.12] tracking-wide text-foreground">
                New thoughts,{' '}
                <span className="italic text-brand-gold-deep dark:text-brand-gold">
                  new cigarette.
                </span>
              </h2>
              <div className="w-12 h-px mx-auto bg-brand-gold/45" aria-hidden="true" />
              <p className="font-serif italic text-lg text-muted-foreground leading-snug">
                Old thoughts, smoked cigarette.
              </p>
            </div>

            <div className="flex flex-col w-full max-w-[200px] gap-2.5 pt-1">
              {freshLeft > 0 ? (
                <Button
                  type="button"
                  onClick={onPullNew}
                  disabled={isPulling || isAshing}
                  data-testid="pull-and-light-button"
                  className="h-10 px-5 rounded-xl gold-foil-surface hover:brightness-105 text-[#241607] border border-brand-gold-light/55 font-bold text-xs gap-2 shadow-md"
                >
                  <Flame className="w-4 h-4 text-brand-crimson fill-brand-crimson/75" />
                  <span>{isPulling ? 'Pulling...' : 'Pull & Light'}</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={onRefillPack}
                  data-testid="refill-pack-button"
                  className="h-10 px-5 rounded-xl gold-foil-surface hover:brightness-105 text-[#241607] border border-brand-gold-light/55 font-bold text-xs gap-2 shadow-md"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>Open Fresh Pack</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={onBrowseAshtray}
                className="h-9 px-4 rounded-xl border-brand-gold/30 hover:border-brand-gold/60 bg-background/55 text-xs font-mono gap-1.5"
              >
                <ArrowDown className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold" />
                <span>Browse Ashtray</span>
              </Button>
            </div>
          </div>

          {/* RIGHT: Crystal/Obsidian Ashtray (Saved Notes) */}
          <div className="flex justify-center">
            <AshtrayVisual
              savedNotes={savedNotes}
              totalSavedCount={totalSavedCount}
              isReceivingAsh={isAshing}
              onOpenNote={onOpenNote}
              onBrowseAshtray={onBrowseAshtray}
            />
          </div>
        </div>
      )}
    </section>
  );
}
