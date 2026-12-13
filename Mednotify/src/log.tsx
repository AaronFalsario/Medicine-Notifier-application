import { useState, type FormEvent } from 'react';
import { getErrorMessage } from './errors';

type LoginProps = {
	onLogin: (email: string, password: string) => Promise<void>;
	onCreateAccount: (name: string, email: string, password: string) => Promise<string | void>;
	onForgotPassword: () => void;
};

function Login({ onLogin, onCreateAccount, onForgotPassword }: LoginProps) {
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [isCreating, setIsCreating] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const email = String(form.get('email')).trim();
		const password = String(form.get('password'));
		const name = String(form.get('name') ?? '');

		if (!email || !password || (isCreating && !name)) {
			setError(isCreating ? 'Enter your name, email, and password to continue.' : 'Enter your email and password to continue.');
			return;
		}

		setIsSubmitting(true);
		setError('');
		setNotice('');
		try {
			if (isCreating) {
				const message = await onCreateAccount(name, email, password);
				if (message) setNotice(message);
			} else {
				await onLogin(email, password);
			}
		} catch (submitError) {
			setError(getErrorMessage(submitError, 'Sign-in failed without a readable error. Check your connection and try again.'));
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<main className="login-page">
			<div className="login-art" aria-hidden="true">
				<div className="art-orbit orbit-one" />
				<div className="art-orbit orbit-two" />
				<div className="art-card art-card-main"><span className="art-pill">+</span><div><strong>Daily care</strong><small>One dose at a time</small></div><b>✓</b></div>
				<div className="art-card art-card-small"><span>◷</span><div><strong>Next reminder</strong><small>08:30 AM · Omega-3</small></div></div>
				<span className="art-spark spark-one">+</span><span className="art-spark spark-two">+</span>
			</div>
			<section className="login-panel">
				<div className="login-brand brand"><span className="brand-mark">+</span><span>med<span>notify</span></span></div>
				<div className="login-copy"><p className="eyebrow">{isCreating ? 'Get started' : 'Welcome back'}</p><h1>{isCreating ? 'Build a calmer routine.' : 'Make every dose count.'}</h1><p>{isCreating ? 'Create your secure account and keep your medicine routine in one place.' : 'Sign in to keep your medicine routine simple, calm, and on track.'}</p></div>
				<form className="login-form" onSubmit={handleSubmit}>
					{isCreating && <label>Your name<input name="name" placeholder="Alex Morgan" autoComplete="name" required /></label>}
					<label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
					<label>Password<div className="password-field"><input name="password" type="password" placeholder="Enter your password" autoComplete={isCreating ? 'new-password' : 'current-password'} minLength={8} required /><button type="button" aria-label="Show password" onClick={(event) => { const input = event.currentTarget.previousElementSibling as HTMLInputElement; input.type = input.type === 'password' ? 'text' : 'password'; }}>Show</button></div></label>
					<div className="form-options">{!isCreating && <button type="button" className="text-button" onClick={onForgotPassword}>Forgot password?</button>}</div>
					{error && <p className="login-error" role="alert">{error}</p>}
					{notice && <p className="login-success" role="status">{notice}</p>}
					<button className="primary-button login-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? <><span className="button-spinner" /> {isCreating ? 'Creating account...' : 'Signing in...'}</> : <>{isCreating ? 'Create account' : 'Sign in'} <span>→</span></>}</button>
				</form>
				<p className="signup-prompt">{isCreating ? 'Already have an account?' : 'New to mednotify?'} <button className="text-button" type="button" onClick={() => { setIsCreating(!isCreating); setError(''); }}>{isCreating ? 'Sign in' : 'Create an account'}</button></p>
				<p className="login-note"><span>i</span> Your schedule is protected by your Supabase account.</p>
			</section>
		</main>
	);
}

export default Login;
