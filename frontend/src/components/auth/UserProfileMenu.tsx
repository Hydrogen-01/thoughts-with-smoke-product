import { useState, useContext } from 'react';
import {
  LogOut,
  Users,
  Check,
  Loader2,
} from 'lucide-react';
import { AuthContext } from '@/lib/auth/auth-provider';
import { useNavigation } from '@/components/router/AppRouter';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  DEMO_USERS,
  DEMO_USER_ELENA_ID,
  DEMO_USER_MARCUS_ID,
} from '@/lib/api/storage/seed-data';

export interface UserProfileMenuProps {
  variant?: 'compact' | 'full' | 'drawer';
  className?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function getInitials(name?: string | null, email?: string | null): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  }
  if (email && email.trim()) {
    return email.substring(0, 2).toUpperCase();
  }
  return 'ER';
}

export function UserProfileMenu({
  variant = 'compact',
  className = '',
  open,
  defaultOpen,
  onOpenChange,
}: UserProfileMenuProps) {
  const auth = useContext(AuthContext);
  const { navigate } = useNavigation();
  const [isSwitching, setIsSwitching] = useState(false);

  // Safe fallback to baseline Elena demo persona if rendered outside AuthProvider
  const user = auth?.user ?? DEMO_USERS[DEMO_USER_ELENA_ID];
  const mode = auth?.mode ?? 'mock';
  const signOut = auth?.signOut ?? (async () => {});
  const signInWithPassword = auth?.signInWithPassword ?? (async () => ({} as any));

  const isMockMode = mode === 'mock';
  const displayName = user?.display_name || user?.email || 'Elena Rostova';
  const email = user?.email || 'elena.rostova@example.com';
  const initials = getInitials(user?.display_name, user?.email);

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('login');
    } catch {
      navigate('login');
    }
  };

  const handleSwitchPersona = async (targetUserId: string) => {
    if (isSwitching || user?.id === targetUserId) return;
    setIsSwitching(true);

    try {
      if (targetUserId === DEMO_USER_ELENA_ID) {
        await signInWithPassword({
          email: 'elena@thoughtswithsmoke.dev',
          password: 'password123',
        });
      } else if (targetUserId === DEMO_USER_MARCUS_ID) {
        await signInWithPassword({
          email: 'marcus@thoughtswithsmoke.dev',
          password: 'password123',
        });
      }
    } catch (err) {
      console.error('[UserProfileMenu] Failed to switch demo persona:', err);
    } finally {
      setIsSwitching(false);
    }
  };

  const personaLabel = `Demo Persona: ${displayName}`;
  const personaTitle = `${personaLabel} (Static preview)`;

  const avatarCircle = (
    <div
      className="w-8 h-8 rounded-full bg-brand-charcoal text-white dark:bg-card border border-border flex items-center justify-center font-bold text-xs shrink-0 shadow-xs"
      data-testid="user-avatar-initials"
      aria-hidden="true"
    >
      {isSwitching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : initials}
    </div>
  );

  return (
    <DropdownMenu open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        {variant === 'compact' ? (
          <button
            type="button"
            className={`rounded-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-orange/40 transition-transform active:scale-95 ${className}`}
            aria-label={personaLabel}
            title={personaTitle}
            data-testid="user-menu-trigger-compact"
          >
            {avatarCircle}
          </button>
        ) : variant === 'full' ? (
          <div
            className={`w-full flex items-center justify-between cursor-pointer group ${className}`}
            data-testid="user-menu-trigger-full"
            aria-label={personaLabel}
            title={personaTitle}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {avatarCircle}
              <div className="flex flex-col min-w-0 text-left">
                <span className="text-xs font-semibold text-foreground truncate group-hover:text-brand-orange transition-colors">
                  {displayName}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono truncate">
                  {isMockMode ? 'Demo Persona' : email}
                </span>
              </div>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <ThemeToggle />
            </div>
          </div>
        ) : (
          /* drawer variant for mobile */
          <div
            className={`w-full flex items-center justify-between cursor-pointer ${className}`}
            data-testid="user-menu-trigger-drawer"
            aria-label={personaLabel}
            title={personaTitle}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {avatarCircle}
              <div className="flex flex-col min-w-0 text-left">
                <span className="text-xs font-semibold text-foreground truncate">
                  {displayName}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono truncate">
                  {isMockMode ? 'Demo Persona' : email}
                </span>
              </div>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <ThemeToggle />
            </div>
          </div>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={variant === 'compact' ? 'end' : 'start'}
        className="w-56 p-1.5 rounded-2xl border border-border bg-popover shadow-xl text-popover-foreground z-50 select-none"
        data-testid="user-profile-menu-content"
      >
        <DropdownMenuLabel className="px-2.5 py-1.5 font-normal">
          <div className="flex flex-col space-y-0.5">
            <p className="text-xs font-semibold text-foreground truncate leading-none">
              {displayName}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono truncate leading-none mt-1">
              {email}
            </p>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator className="my-1 border-t border-border/60" />

        {/* Demo Persona Switcher (strictly gated by isMockMode, absent in Supabase mode) */}
        {isMockMode && (
          <>
            <DropdownMenuGroup data-testid="persona-switch-group">
              <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground font-semibold flex items-center gap-1.5">
                <Users className="w-3 h-3 text-brand-orange" />
                <span>Switch Persona (Demo)</span>
              </div>
              <DropdownMenuItem
                onClick={() => handleSwitchPersona(DEMO_USER_ELENA_ID)}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg cursor-pointer hover:bg-muted focus:bg-muted"
                data-testid="switch-to-elena"
              >
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-brand-charcoal text-white text-[9px] font-bold flex items-center justify-center">
                    ER
                  </div>
                  <span>Elena Rostova</span>
                </div>
                {user?.id === DEMO_USER_ELENA_ID && (
                  <Check className="w-3.5 h-3.5 text-brand-orange" />
                )}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => handleSwitchPersona(DEMO_USER_MARCUS_ID)}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg cursor-pointer hover:bg-muted focus:bg-muted"
                data-testid="switch-to-marcus"
              >
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-brand-charcoal text-white text-[9px] font-bold flex items-center justify-center">
                    MV
                  </div>
                  <span>Marcus Vance</span>
                </div>
                {user?.id === DEMO_USER_MARCUS_ID && (
                  <Check className="w-3.5 h-3.5 text-brand-orange" />
                )}
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator className="my-1 border-t border-border/60" />
          </>
        )}

        {/* Sign Out Action */}
        <DropdownMenuItem
          onClick={handleSignOut}
          className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-destructive rounded-lg cursor-pointer hover:bg-destructive/10 focus:bg-destructive/10 focus:text-destructive font-medium"
          data-testid="user-profile-signout-button"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
