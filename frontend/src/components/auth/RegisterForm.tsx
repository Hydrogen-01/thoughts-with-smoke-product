import React, { useState } from 'react';
import { Loader2, ArrowRight } from 'lucide-react';
import { AuthCard } from './AuthCard';
import { PasswordInput } from './PasswordInput';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-provider';
import { useNavigation } from '@/components/router/AppRouter';

export interface RegisterFormProps {
  onSuccess?: () => void;
}

export function RegisterForm({ onSuccess }: RegisterFormProps) {
  const { signUpWithPassword } = useAuth();
  const { navigate } = useNavigation();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<{
    displayName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    general?: string;
  }>({});
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const newErrors: {
      displayName?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      newErrors.email = 'Email address is required.';
    } else if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }

    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signUpWithPassword({
        email: email.trim(),
        password,
        display_name: displayName.trim() || undefined,
      });

      if (onSuccess) {
        onSuccess();
      } else {
        if (result.session) {
          navigate('notes');
        } else {
          // Supabase email confirmation required — show clear actionable banner
          setConfirmationEmail(email.trim());
        }
      }
    } catch (err: unknown) {
      let message = 'Registration failed. Please try again.';
      if (err instanceof Error && err.message) {
        message = err.message;
      }
      setErrors((prev) => ({ ...prev, general: message }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCard
      title="Create an account"
      subtitle="Begin capturing thoughts in a contemplative space."
      footer={
        <div className="flex items-center justify-center gap-1.5 font-sans">
          <span>Already have an account?</span>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="font-semibold text-brand-orange hover:text-brand-orange-dark transition-colors underline-offset-4 hover:underline"
            data-testid="link-to-login"
          >
            Sign in
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate data-testid="register-form">
        {/* Email Confirmation Required Notice */}
        {confirmationEmail && (
          <div
            role="status"
            data-testid="register-confirmation-banner"
            className="p-3.5 rounded-xl border border-brand-gold/45 bg-brand-gold/15 text-foreground text-xs leading-relaxed space-y-2"
          >
            <p className="font-semibold text-brand-gold-deep dark:text-brand-gold-light">
              Check your inbox to confirm your email
            </p>
            <p className="text-muted-foreground">
              We sent a confirmation link to <strong className="text-foreground">{confirmationEmail}</strong>. Confirm it, then sign in below.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => navigate('login')}
              className="h-7 px-3 rounded-lg text-xs border-brand-gold/40"
            >
              Go to Sign in
            </Button>
          </div>
        )}

        {/* General Error Alert */}
        {errors.general && (
          <div
            role="alert"
            className="p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-xs font-medium leading-relaxed"
            data-testid="register-error-alert"
          >
            {errors.general}
          </div>
        )}

        {/* Display Name Field */}
        <div className="space-y-1.5">
          <label
            htmlFor="register-display-name"
            className="block text-xs font-semibold text-foreground tracking-tight font-sans"
          >
            Display name <span className="text-muted-foreground font-normal">(optional)</span>
          </label>
          <input
            id="register-display-name"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            disabled={isSubmitting}
            placeholder="Elena Rostova"
            data-testid="register-display-name-input"
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-orange/40 focus-visible:border-brand-orange disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          />
        </div>

        {/* Email Field */}
        <div className="space-y-1.5">
          <label
            htmlFor="register-email"
            className="block text-xs font-semibold text-foreground tracking-tight font-sans"
          >
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            placeholder="name@example.com"
            aria-invalid={errors.email ? 'true' : 'false'}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            data-testid="register-email-input"
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-orange/40 focus-visible:border-brand-orange disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          />
          {errors.email && (
            <p id="register-email-error" className="text-[11px] text-destructive font-medium">
              {errors.email}
            </p>
          )}
        </div>

        {/* Password Field */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold text-foreground tracking-tight font-sans"
            >
              Password
            </label>
            <span className="text-[10px] text-muted-foreground font-mono">Min 6 characters</span>
          </div>
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            placeholder="••••••••"
            aria-invalid={errors.password ? 'true' : 'false'}
            aria-describedby={errors.password ? 'register-password-error' : undefined}
            data-testid="register-password-input"
          />
          {errors.password && (
            <p id="register-password-error" className="text-[11px] text-destructive font-medium">
              {errors.password}
            </p>
          )}
        </div>

        {/* Confirm Password Field */}
        <div className="space-y-1.5">
          <label
            htmlFor="register-confirm-password"
            className="block text-xs font-semibold text-foreground tracking-tight font-sans"
          >
            Confirm password
          </label>
          <PasswordInput
            id="register-confirm-password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isSubmitting}
            placeholder="••••••••"
            aria-invalid={errors.confirmPassword ? 'true' : 'false'}
            aria-describedby={errors.confirmPassword ? 'register-confirm-password-error' : undefined}
            data-testid="register-confirm-password-input"
          />
          {errors.confirmPassword && (
            <p id="register-confirm-password-error" className="text-[11px] text-destructive font-medium">
              {errors.confirmPassword}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-10 rounded-xl bg-brand-charcoal text-white hover:bg-brand-charcoal/90 dark:bg-brand-orange dark:text-white dark:hover:bg-brand-orange/90 font-semibold text-sm shadow-sm transition-colors mt-2"
          data-testid="register-submit-button"
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Creating account...</span>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <span>Create account</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>
      </form>
    </AuthCard>
  );
}
