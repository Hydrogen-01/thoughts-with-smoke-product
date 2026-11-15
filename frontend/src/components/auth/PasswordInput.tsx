import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  toggleAriaLabel?: (showing: boolean) => string;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, toggleAriaLabel, disabled, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);

    const toggleShow = React.useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setShowPassword((prev) => !prev);
    }, []);

    const defaultAriaLabel = showPassword ? 'Hide password' : 'Show password';
    const computedAriaLabel = toggleAriaLabel
      ? toggleAriaLabel(showPassword)
      : defaultAriaLabel;

    return (
      <div className="relative flex items-center w-full">
        <input
          type={showPassword ? 'text' : 'password'}
          className={cn(
            'flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-orange/40 focus-visible:border-brand-orange disabled:cursor-not-allowed disabled:opacity-50 pr-10 transition-colors',
            className
          )}
          ref={ref}
          disabled={disabled}
          autoComplete={props.autoComplete ?? 'current-password'}
          {...props}
        />
        <button
          type="button"
          onClick={toggleShow}
          disabled={disabled}
          aria-label={computedAriaLabel}
          title={computedAriaLabel}
          data-testid="password-toggle-button"
          className="absolute right-2.5 p-1 rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-orange/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {showPassword ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';
