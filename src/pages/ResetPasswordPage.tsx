import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Leaf, Lock } from 'lucide-react';
import { Button } from '../components/common/Button';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

interface ResetPasswordPageProps {
  onBackToLogin: () => void;
  onRequestNewLink: () => void;
}

type RecoveryStatus = 'checking' | 'valid' | 'invalid';

const passwordInputClass =
  'block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-12 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500';

export const ResetPasswordPage: React.FC<ResetPasswordPageProps> = ({
  onBackToLogin,
  onRequestNewLink,
}) => {
  const { loading: authLoading, isPasswordRecovery, user, updatePassword, signOut } = useAuth();
  const [verifiedStatus, setVerifiedStatus] = useState<RecoveryStatus>('checking');
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const recoveryUserId = user?.id;

  useEffect(() => {
    if (authLoading || success || !isPasswordRecovery || !supabase || !recoveryUserId) return;

    let active = true;

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setVerificationError('We could not verify this reset link. Request a new password reset email.');
        setVerifiedStatus('invalid');
        return;
      }
      if (!data.session || data.session.user.id !== recoveryUserId) {
        setVerificationError('This password reset link is invalid or has expired. Request a new reset email.');
        setVerifiedStatus('invalid');
        return;
      }
      setVerifiedStatus('valid');
    }).catch(() => {
      if (!active) return;
      setVerificationError('We could not verify this reset link. Request a new password reset email.');
      setVerifiedStatus('invalid');
    });

    return () => {
      active = false;
    };
  }, [authLoading, isPasswordRecovery, recoveryUserId, success]);

  useEffect(() => {
    if (!success) return;
    const timeout = window.setTimeout(onBackToLogin, 1800);
    return () => window.clearTimeout(timeout);
  }, [success, onBackToLogin]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('Use at least 8 characters for your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    if (recoveryStatus !== 'valid') {
      setError('Verify your password reset link before choosing a new password.');
      return;
    }

    setLoading(true);
    try {
      const result = await updatePassword(newPassword);
      if (result.error) {
        setError(result.error);
        return;
      }

      setSuccess(true);
      await signOut();
    } catch {
      setError('We could not update your password. Your reset link may have expired; request a new one and try again.');
    } finally {
      setLoading(false);
    }
  };

  const recoveryStatus: RecoveryStatus = success
    ? 'valid'
    : authLoading
      ? 'checking'
      : !isPasswordRecovery || !supabase || !recoveryUserId
        ? 'invalid'
        : verifiedStatus;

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
          Reset Password
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
          Sasyashield — Crop Protection Intelligence
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <section className="bg-white py-8 px-5 sm:px-8 shadow-xl shadow-slate-200/50 rounded-3xl border border-slate-100 dark:bg-slate-900 dark:border-slate-800 dark:shadow-black/20">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Choose a new password for your Sasyashield farmer account.
          </p>

          {recoveryStatus === 'checking' && (
            <p className="mt-5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300" role="status">
              Verifying your password reset link…
            </p>
          )}

          {recoveryStatus === 'invalid' && (
            <div className="mt-5 space-y-4" role="alert">
              <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs leading-relaxed text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200">
                {verificationError || 'A valid password reset link is required to continue.'}
              </p>
              <Button
                type="button"
                variant="primary"
                className="w-full"
                onClick={onRequestNewLink}
              >
                Request a new reset email
              </Button>
            </div>
          )}

          {recoveryStatus === 'valid' && (
            success ? (
              <div className="mt-5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-200" role="status" aria-live="polite">
                <p className="font-semibold">Password updated</p>
                <p className="mt-1 leading-relaxed">
                  Your password has been changed. Taking you to Farmer Login…
                </p>
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="mt-3 text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline dark:text-emerald-200"
                >
                  Continue to login
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="space-y-1.5 text-left">
                  <label htmlFor="new-password" className="block text-xs font-semibold text-slate-700 tracking-wide uppercase dark:text-slate-300">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute inset-y-0 left-3.5 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
                    <input
                      id="new-password"
                      name="new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={newPassword}
                      onChange={event => setNewPassword(event.target.value)}
                      className={`${passwordInputClass} pl-10`}
                      aria-describedby="password-requirement"
                    />
                    <button
                      type="button"
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      aria-pressed={showNewPassword}
                      onClick={() => setShowNewPassword(value => !value)}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#477a50]"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p id="password-requirement" className="text-xs text-slate-500 dark:text-slate-400">Use at least 8 characters.</p>
                </div>

                <div className="space-y-1.5 text-left">
                  <label htmlFor="confirm-password" className="block text-xs font-semibold text-slate-700 tracking-wide uppercase dark:text-slate-300">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute inset-y-0 left-3.5 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
                    <input
                      id="confirm-password"
                      name="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={event => setConfirmPassword(event.target.value)}
                      className={`${passwordInputClass} pl-10`}
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                      aria-pressed={showConfirmPassword}
                      onClick={() => setShowConfirmPassword(value => !value)}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#477a50]"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200" role="alert">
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
                  Update Password
                </Button>
              </form>
            )
          )}
        </section>
      </div>
    </main>
  );
};
