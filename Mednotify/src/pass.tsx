import { useState, type FormEvent } from 'react';
import { getErrorMessage } from './errors';

type ResetPasswordProps = {
  isUpdatingPassword: boolean;
  onBack: () => void;
  onRequestReset: (email: string) => Promise<void>;
  onUpdatePassword: (password: string) => Promise<void>;
};

function ResetPassword({
  isUpdatingPassword,
  onBack,
  onRequestReset,
  onUpdatePassword,
}: ResetPasswordProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');

    if (isUpdatingPassword && password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isUpdatingPassword) {
        await onUpdatePassword(password);
        setNotice('Your password has been updated.');
      } else {
        await onRequestReset(email);
        setNotice('If an account exists for that email, a secure reset link is on its way.');
      }
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Password recovery failed without a readable error. Check your connection and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="login-page reset-page">
      <div className="login-art" aria-hidden="true">
        <div className="art-orbit orbit-one" />
        <div className="art-orbit orbit-two" />
        <div className="art-card art-card-main"><span className="art-pill">+</span><div><strong>Daily care</strong><small>One dose at a time</small></div><b>✓</b></div>
        <div className="art-card art-card-small"><span>◷</span><div><strong>Next reminder</strong><small>08:30 AM · Omega-3</small></div></div>
        <span className="art-spark spark-one">+</span><span className="art-spark spark-two">+</span>
      </div>
      <section className="login-panel reset-panel">
        <div className="login-brand brand"><span className="brand-mark">+</span><span>med<span>notify</span></span></div>
        <div className="login-copy">
          <p className="eyebrow">Account recovery</p>
          <h1>{isUpdatingPassword ? 'Choose a new password.' : 'Reset your password.'}</h1>
          <p>{isUpdatingPassword
            ? 'Use a new password with at least 8 characters.'
            : 'Enter your account email and we will send a secure recovery link.'}</p>
        </div>
        <form className="login-form" onSubmit={handleSubmit}>
          {isUpdatingPassword ? (
            <>
              <label>New password
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              <label>Confirm new password
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
            </>
          ) : (
            <label>Email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>
          )}
          {error && <p className="login-error" role="alert">{error}</p>}
          {notice && <p className="login-success" role="status">{notice}</p>}
          <button className="primary-button login-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? <><span className="button-spinner" /> Please wait...</>
              : isUpdatingPassword ? 'Update password' : 'Send reset link'}
          </button>
        </form>
        <button className="back-link" type="button" onClick={onBack}>← Back to sign in</button>
        <p className="login-note"><span>i</span> Passwords are securely managed by Supabase Auth.</p>
      </section>
    </main>
  );
}

export default ResetPassword;
