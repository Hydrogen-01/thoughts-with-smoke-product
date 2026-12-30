import React, { useState } from 'react';
import { Loader2, ArrowRight, Phone, Mail, ArrowLeft } from 'lucide-react';
import { AuthCard } from './AuthCard';
import { PasswordInput } from './PasswordInput';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-provider';
import { useNavigation } from '@/components/router/AppRouter';
import { getRuntimeConfig } from '@/lib/config/runtime-config';

export interface LoginFormProps {
  onSuccess?: () => void;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { signInWithPassword, mode } = useAuth();
  const { navigate, returnTarget, consumeReturnTarget } = useNavigation();

  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Phone OTP flow state
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    phone?: string;
    otp?: string;
    general?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMockMode = mode === 'mock';

  const completeNavigation = () => {
    if (onSuccess) {
      onSuccess();
      return;
    }
    const target = consumeReturnTarget ? consumeReturnTarget() : returnTarget;
    if (target && typeof window !== 'undefined') {
      window.location.hash = target;
    }
    navigate('notes');
  };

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
      completeNavigation();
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

  const handleGoogleSignIn = async () => {
    setErrors({});
    setIsSubmitting(true);
    try {
      const runtime = getRuntimeConfig();
      if (!isMockMode && !runtime.useMockApi) {
        const redirectTo = encodeURIComponent(window.location.origin);
        window.location.href = `${runtime.supabaseUrl.replace(/\/+$/, '')}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`;
        return;
      }
      // Demo / offline preview mode: sign into Elena's workspace
      await signInWithPassword({
        email: 'elena@thoughtswithsmoke.dev',
        password: 'password123',
      });
      completeNavigation();
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message ? err.message : 'Google sign-in failed.';
      setErrors({ general: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const digits = phone.replace(/[^\d+]/g, '');
    if (digits.length < 8) {
      setErrors({ phone: 'Enter a valid phone number (include country code, e.g. +91...).' });
      return;
    }

    setIsSubmitting(true);
    try {
      const runtime = getRuntimeConfig();
      if (!isMockMode && !runtime.useMockApi) {
        const res = await fetch(`${runtime.supabaseUrl.replace(/\/+$/, '')}/auth/v1/otp`, {
          method: 'POST',
          headers: {
            apikey: runtime.supabaseAnonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ phone: digits }),
        });
        if (!res.ok) {
          throw new Error('Could not send OTP. Check your phone number and try again.');
        }
      }
      setOtpSent(true);
    } catch (err: unknown) {
      setErrors({
        general: err instanceof Error ? err.message : 'Failed to send verification code.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (otp.trim().length < 4) {
      setErrors({ otp: 'Enter the verification code.' });
      return;
    }

    setIsSubmitting(true);
    try {
      if (isMockMode) {
        if (otp.trim() !== '123456') {
          throw new Error('Demo OTP is 123456.');
        }
        await signInWithPassword({
          email: 'elena@thoughtswithsmoke.dev',
          password: 'password123',
        });
        completeNavigation();
        return;
      }

      const runtime = getRuntimeConfig();
      const digits = phone.replace(/[^\d+]/g, '');
      const res = await fetch(`${runtime.supabaseUrl.replace(/\/+$/, '')}/auth/v1/verify`, {
        method: 'POST',
        headers: {
          apikey: runtime.supabaseAnonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phone: digits, token: otp.trim(), type: 'sms' }),
      });
      if (!res.ok) {
        throw new Error('Invalid or expired verification code.');
      }
      const payload = await res.json();
      if (payload?.access_token && payload?.user) {
        localStorage.setItem(
          'thoughts-with-smoke:supabase-session:v1',
          JSON.stringify({
            session: {
              access_token: payload.access_token,
              expires_at: payload.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
              user: {
                id: payload.user.id,
                email: payload.user.email ?? digits,
                display_name: payload.user.user_metadata?.display_name ?? digits,
              },
            },
            refresh_token: payload.refresh_token,
          })
        );
        window.location.reload();
        return;
      }
      throw new Error('Verification succeeded but no session was returned.');
    } catch (err: unknown) {
      setErrors({
        general: err instanceof Error ? err.message : 'OTP verification failed.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = (fillEmail: string) => {
    setAuthMethod('email');
    setEmail(fillEmail);
    setPassword('password123');
    setErrors({});
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to open your pack and light a new thought."
      footer={
        <div className="flex items-center justify-center gap-1.5 font-sans">
          <span>Don&apos;t have an account?</span>
          <button
            type="button"
            onClick={() => navigate('register')}
            className="font-semibold text-brand-gold-deep dark:text-brand-gold hover:underline transition-colors underline-offset-4"
            data-testid="link-to-register"
          >
            Sign up
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Social / Alternate Sign-In Options */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={isSubmitting}
            data-testid="login-google-button"
            className="h-10 px-3 rounded-xl border border-brand-gold/30 bg-background/80 hover:bg-muted/70 text-xs font-semibold text-foreground flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <GoogleIcon />
            <span>Google</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrors({});
              setOtpSent(false);
              setAuthMethod((m) => (m === 'email' ? 'phone' : 'email'));
            }}
            disabled={isSubmitting}
            data-testid="login-phone-toggle"
            className="h-10 px-3 rounded-xl border border-brand-gold/30 bg-background/80 hover:bg-muted/70 text-xs font-semibold text-foreground flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {authMethod === 'email' ? (
              <>
                <Phone className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold" />
                <span>Phone</span>
              </>
            ) : (
              <>
                <Mail className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold" />
                <span>Email</span>
              </>
            )}
          </button>
        </div>

        {/* Subtle divider */}
        <div className="relative flex items-center">
          <div className="flex-grow border-t border-brand-gold/25" />
          <span className="px-3 text-[10px] font-mono uppercase tracking-[0.16em] text-muted-foreground">
            {authMethod === 'email' ? 'or with email' : 'or with phone'}
          </span>
          <div className="flex-grow border-t border-brand-gold/25" />
        </div>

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

        {authMethod === 'phone' ? (
          /* Phone OTP Flow */
          <form
            onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
            className="space-y-4 animate-fade-in"
            data-testid="login-phone-form"
          >
            {!otpSent ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="login-phone"
                  className="block text-xs font-semibold text-foreground tracking-tight font-sans"
                >
                  Phone number
                </label>
                <input
                  id="login-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="+91 98765 43210"
                  data-testid="login-phone-input"
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-gold/40 focus-visible:border-brand-gold disabled:opacity-50"
                />
                {errors.phone && (
                  <p className="text-[11px] text-destructive font-medium">{errors.phone}</p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-otp"
                    className="block text-xs font-semibold text-foreground tracking-tight font-sans"
                  >
                    Verification code
                  </label>
                  <button
                    type="button"
                    onClick={() => setOtpSent(false)}
                    className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Change number
                  </button>
                </div>
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Enter 6-digit OTP"
                  data-testid="login-otp-input"
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm font-mono tracking-[0.2em] text-foreground placeholder:tracking-normal placeholder:font-sans placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-gold/40 focus-visible:border-brand-gold"
                />
                {isMockMode && (
                  <p className="text-[11px] font-mono text-brand-gold-deep dark:text-brand-gold">
                    Demo mode: enter 123456
                  </p>
                )}
                {errors.otp && (
                  <p className="text-[11px] text-destructive font-medium">{errors.otp}</p>
                )}
              </div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              data-testid="login-phone-submit"
              className="w-full h-10 rounded-xl gold-foil-surface hover:brightness-105 text-[#2a1a07] border border-brand-gold-light/50 font-bold text-sm shadow-sm transition-all"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span>{otpSent ? 'Verify & Sign in' : 'Send OTP'}</span>
              )}
            </Button>
          </form>
        ) : (
          /* Email & Password Flow */
          <form onSubmit={handleSubmit} className="space-y-4" noValidate data-testid="login-form">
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
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-gold/40 focus-visible:border-brand-gold disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
              />
              {errors.email && (
                <p id="email-error" className="text-[11px] text-destructive font-medium">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-foreground tracking-tight font-sans"
              >
                Password
              </label>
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

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 rounded-xl gold-foil-surface hover:brightness-105 text-[#2a1a07] border border-brand-gold-light/50 font-bold text-sm shadow-sm transition-all mt-2"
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
          </form>
        )}

        {/* Mock Mode Demo Persona Quick-Fill Controls (Absent in Supabase mode) */}
        {isMockMode && (
          <div
            className="pt-3 border-t border-brand-gold/25 space-y-2"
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
                className="px-2.5 py-1.5 rounded-lg border border-brand-gold/25 bg-muted/40 hover:bg-muted text-[11px] font-medium text-foreground text-center truncate transition-colors disabled:opacity-50"
                data-testid="quick-fill-elena"
              >
                Elena Rostova
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('marcus@thoughtswithsmoke.dev')}
                disabled={isSubmitting}
                className="px-2.5 py-1.5 rounded-lg border border-brand-gold/25 bg-muted/40 hover:bg-muted text-[11px] font-medium text-foreground text-center truncate transition-colors disabled:opacity-50"
                data-testid="quick-fill-marcus"
              >
                Marcus Vance
              </button>
            </div>
          </div>
        )}
      </div>
    </AuthCard>
  );
}
