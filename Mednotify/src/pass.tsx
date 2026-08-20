import { useState, type FormEvent } from 'react';

type ResetPasswordProps = {
	onBack: () => void;
	onResetPassword: (email: string, password: string) => string | null;
};

function ResetPassword({ onBack, onResetPassword }: ResetPasswordProps) {
	const [submittedEmail, setSubmittedEmail] = useState('');
	const [error, setError] = useState('');

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const email = String(form.get('email')).trim();
		const password = String(form.get('password'));
		const result = onResetPassword(email, password);
		if (result) setError(result);
		else setSubmittedEmail(email);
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
				{!submittedEmail ? (
					<>
						<div className="login-copy"><p className="eyebrow">Account recovery</p><h1>Reset your password.</h1><p>Enter the email linked to your mednotify account and we will send you a reset link.</p></div>
						<form className="login-form" onSubmit={handleSubmit}>
							<label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
							<label>New password<div className="password-field"><input name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required /><button type="button" aria-label="Show password" onClick={(event) => { const input = event.currentTarget.previousElementSibling as HTMLInputElement; input.type = input.type === 'password' ? 'text' : 'password'; }}>Show</button></div></label>
							{error && <p className="login-error" role="alert">{error}</p>}
							<button className="primary-button login-submit" type="submit">Send reset link <span>→</span></button>
						</form>
					</>
				) : (
					<div className="reset-success"><div className="success-icon">✓</div><p className="eyebrow">Check your inbox</p><h1>Reset link sent.</h1><p>We sent a password reset link to <strong>{submittedEmail}</strong>. It may take a minute to arrive.</p><button className="primary-button login-submit" type="button" onClick={onBack}>Back to sign in <span>→</span></button></div>
				)}
				{!submittedEmail && <button className="back-link" type="button" onClick={onBack}>← Back to sign in</button>}
				<p className="login-note"><span>i</span> Your health information stays on this device in this demo.</p>
			</section>
		</main>
	);
}

export default ResetPassword;
