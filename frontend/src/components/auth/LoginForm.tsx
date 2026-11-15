import React, { useState } from 'react';
import { Loader2, ArrowRight } from 'lucide-react';
import { AuthCard } from './AuthCard';
import { PasswordInput } from './PasswordInput';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-provider';
import { useNavigation } from '@/components/router/AppRouter';

export interface LoginFormProps {
  onSuccess?: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { signInWithPassword, mode } = useAuth();
  const { navigate, returnTarget, consumeReturnTarget } = useNavigation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMockMode = mode === 'mock';

  const validate = (): boolean => {
    const newErrors: { email?: string; password?: string } = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      newErrors.email = 'Email address is required.';
    } else if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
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
      await signInWithPassword({
        email: email.trim(),
        password,
      });

      if (onSuccess) {
        onSuccess();
      } else {
        const target = consumeReturnTarget ? consumeReturnTarget() : returnTarget;
        if (target) {
          if (typeof window !== 'undefined') {
            window.location.hash = target;
          }
          navigate('notes');
        } else {
          navigate('notes');
        }
      }
    } catch (err: unknown) {
      let message = 'Invalid login credentials. Please try again.';
      if (err instanceof Error && err.message) {
        message = err.message;
      }
      setErrors((prev) => ({ ...prev, general: message }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = (fillEmail: string) => {
    setEmail(fillEmail);
    setPassword('password123');
    setErrors({});
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Enter your credentials to access your thoughts."
      footer={
        <div className="flex items-center justify-center gap-1.5 font-sans">
          <span>Don&apos;t have an account?</span>
          <button
            type="button"
            onClick={() => navigate('register')}
            className="font-semibold text-brand-orange hover:text-brand-orange-dark transition-colors underline-offset-4 hover:underline"
            data-testid="link-to-register"
          >
            Sign up
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate data-testid="login-form">
        {/* General Error Banner */}
        {errors.general && (
          <div
            role="alert"
            className="p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-xs font-medium leading-relaxed"
            data-testid="login-error-alert"
          >
            {errors.general}
          </div>
        )}

        {/* Email Field */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold text-foreground tracking-tight font-sans"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            placeholder="name@example.com"
            aria-invalid={errors.email ? 'true' : 'false'}
            aria-describedby={errors.email ? 'email-error' : undefined}
            data-testid="login-email-input"
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-orange/40 focus-visible:border-brand-orange disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          />
          {errors.email && (
            <p id="email-error" className="text-[11px] text-destructive font-medium">
              {errors.email}
            </p>
          )}
        </div>

        {/* Password Field */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-foreground tracking-tight font-sans"
            >
              Password
            </label>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            placeholder="••••••••"
            aria-invalid={errors.password ? 'true' : 'false'}
            aria-describedby={errors.password ? 'password-error' : undefined}
            data-testid="login-password-input"
          />
          {errors.password && (
            <p id="password-error" className="text-[11px] text-destructive font-medium">
              {errors.password}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-10 rounded-xl bg-brand-charcoal text-white hover:bg-brand-charcoal/90 dark:bg-brand-orange dark:text-white dark:hover:bg-brand-orange/90 font-semibold text-sm shadow-sm transition-colors mt-2"
          data-testid="login-submit-button"
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Signing in...</span>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <span>Sign in</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>

        {/* Mock Mode Demo Persona Quick-Fill Controls (Absent in Supabase mode) */}
        {isMockMode && (
          <div
            className="pt-3 border-t border-border/50 space-y-2"
            data-testid="demo-quick-fill-container"
          >
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground font-semibold text-center">
              Demo Persona Quick Fill
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickFill('elena@thoughtswithsmoke.dev')}
                disabled={isSubmitting}
                className="px-2.5 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-[11px] font-medium text-foreground text-center truncate transition-colors disabled:opacity-50"
                data-testid="quick-fill-elena"
              >
                Elena Rostova
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('marcus@thoughtswithsmoke.dev')}
                disabled={isSubmitting}
                className="px-2.5 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-[11px] font-medium text-foreground text-center truncate transition-colors disabled:opacity-50"
                data-testid="quick-fill-marcus"
              >
                Marcus Vance
              </button>
            </div>
          </div>
        )}
      </form>
    </AuthCard>
  );
}
