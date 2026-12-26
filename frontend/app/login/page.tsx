'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getConnectionStatus } from '@/lib/api';
import { PasswordStrength } from '@/components/ui/password-strength';
import AuthShell from '@/components/auth/AuthShell';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const isRegister = params.get('mode') === 'register';
  const { login, register, error } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(name, email, password);
        setSuccess(true);
        setTimeout(() => router.push('/onboarding'), 600);
      } else {
        await login(email, password);
        setSuccess(true);
        const { githubConnected, jiraConnected } = await getConnectionStatus();
        setTimeout(() => {
          router.push(githubConnected && jiraConnected ? '/dashboard' : '/onboarding');
        }, 600);
      }
    } catch {
      // error surfaced via useAuth().error
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell mode={isRegister ? 'register' : 'login'}>
      <section
        aria-labelledby="auth-heading"
        className={`auth-card w-full rounded-lg p-7 sm:p-8 transition-all duration-surface-enter ease-surface-enter ${
          error ? 'animate-shake border-error/50' : ''
        }`}
      >
        <p
          data-design-text-token="label-sm"
          className="auth-eyebrow font-label text-label-sm uppercase tracking-widest mb-2.5"
        >
          {isRegister ? 'WORKSPACE CREATION' : 'ENTERPRISE AUTHENTICATION'}
        </p>

        <h1
          id="auth-heading"
          data-design-text-token="headline-lg-mobile"
          className="font-headline text-headline-lg-mobile font-bold text-on-surface mb-2"
        >
          {isRegister ? 'Set up your workspace' : 'Log in to PatchLine'}
        </h1>

        <p
          data-design-text-token="body-md"
          className="font-body text-body-md text-on-surface-variant mb-6"
        >
          Autonomous security analysis &amp; verified patch synthesis
        </p>

        <form onSubmit={onSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label
                htmlFor="full-name"
                data-design-text-token="label-md"
                className="block font-label text-label-md text-on-surface-variant mb-2"
              >
                Full Name
              </label>
              <div className="relative">
                <span
                  className="auth-input-icon material-symbols-outlined text-[18px] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                >
                  person
                </span>
                <input
                  id="full-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Doe"
                  className="auth-input w-full h-11 pl-10 pr-3.5 rounded-DEFAULT font-body text-body-md transition-colors duration-state-change ease-state-change"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="work-email"
              data-design-text-token="label-md"
              className="block font-label text-label-md text-on-surface-variant mb-2"
            >
              Work Email
            </label>
            <div className="relative">
              <span
                className="auth-input-icon material-symbols-outlined text-[18px] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              >
                mail
              </span>
              <input
                id="work-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jane@company.com"
                className="auth-input w-full h-11 pl-10 pr-3.5 rounded-DEFAULT font-body text-body-md transition-colors duration-state-change ease-state-change"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              data-design-text-token="label-md"
              className="block font-label text-label-md text-on-surface-variant mb-2"
            >
              Password (min. 8 characters)
            </label>
            <div className="relative">
              <span
                className="auth-input-icon material-symbols-outlined text-[18px] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              >
                lock
              </span>
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="auth-input w-full h-11 pl-10 pr-10 rounded-DEFAULT font-body text-body-md transition-colors duration-state-change ease-state-change"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="auth-pw-toggle absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-sm transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Password Strength meter */}
          {password.length > 0 && (
            <div className="pt-1 pb-1">
              <PasswordStrength
                value={password}
                showRules={isRegister}
                className="animate-fade-rise-in font-label text-label-sm"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="animate-fade-rise-in flex items-start gap-2 rounded-DEFAULT bg-error-container border border-error/35 px-3.5 py-2.5 font-body text-body-md text-on-error-container"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || success}
              data-design-text-token="label-lg"
              className={`w-full h-11 rounded-DEFAULT font-body font-semibold text-label-lg flex items-center justify-center gap-2 transition-all duration-state-change ease-state-change active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none cursor-pointer ${
                success
                  ? 'bg-success text-on-success animate-pulse-success focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success'
                  : 'auth-cta-btn text-on-primary hover:brightness-110'
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Verifying…</span>
                </>
              ) : success ? (
                <>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    check
                  </span>
                  <span>Authenticated</span>
                </>
              ) : isRegister ? (
                'Create Account & Onboard'
              ) : (
                'Log In to Console'
              )}
            </button>
          </div>
        </form>

        <p
          data-design-text-token="label-sm"
          className="mt-6 text-center text-balance font-label text-label-sm text-on-surface-variant"
        >
          {isRegister ? 'Already have an account?' : "Don't have an account yet?"}
          <Link
            href={isRegister ? '/login' : '/login?mode=register'}
            className="auth-footer-link font-medium ml-1 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
          >
            {isRegister ? 'Sign in' : 'Create one now'}
          </Link>
        </p>
      </section>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
