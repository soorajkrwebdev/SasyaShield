import React, { useState } from 'react';
import { ArrowLeft, Leaf, Mail } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { useAuth } from '../contexts/AuthContext';

interface ForgotPasswordPageProps {
  onBackToLogin: () => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({ onBackToLogin }) => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await resetPassword(email.trim());
      if (result.error) {
        setError('We could not send a reset email right now. Please try again in a few minutes.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setError('We could not send a reset email right now. Please try again in a few minutes.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 dark:bg-slate-950">
      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4 mb-4">
        <button
          type="button"
          onClick={onBackToLogin}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Farmer Login
        </button>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 flex items-center justify-center text-white shadow-md shadow-emerald-700/20 mx-auto mb-3">
          <Leaf className="w-6 h-6 fill-white/20" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-heading dark:text-slate-100">
          Forgot Password
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
          Sasyashield — Crop Protection Intelligence
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <section className="bg-white py-8 px-5 sm:px-8 shadow-xl shadow-slate-200/50 rounded-3xl border border-slate-100 dark:bg-slate-900 dark:border-slate-800 dark:shadow-black/20">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Enter the email address associated with your account. We’ll send instructions to reset your password.
          </p>

          {submitted ? (
            <div className="mt-5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-200" role="status" aria-live="polite">
              <p className="font-semibold">Check your email</p>
              <p className="mt-1 leading-relaxed">
                If an account exists for that address, a password reset link is on its way. Please check your inbox and spam folder.
              </p>
              <Button
                type="button"
                variant="primary"
                className="mt-4 w-full"
                onClick={onBackToLogin}
              >
                Return to Farmer Login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <Input
                id="recovery-email"
                label="Email Address"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="farmer@example.com"
                leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
                value={email}
                onChange={event => setEmail(event.target.value)}
              />

              {error && (
                <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                className="w-full shadow-sm shadow-emerald-600/30"
              >
                Send Password Reset Link
              </Button>
              <p className="text-center text-[11px] leading-5 text-slate-400">
                For your privacy, this page won’t confirm whether an email address is registered.
              </p>
            </form>
          )}
        </section>
      </div>
    </main>
  );
};
