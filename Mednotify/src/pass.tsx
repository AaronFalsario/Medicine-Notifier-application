type ResetPasswordProps = {
	onBack: () => void;
};

function ResetPassword({ onBack }: ResetPasswordProps) {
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
					<h1>Reset your password.</h1>
					<p>Continue in the MedNotify app to request a secure reset link. The link will open directly in the app.</p>
				</div>
				<a className="primary-button login-submit native-reset-link" href="mednotify://reset-password">
					Open MedNotify <span>→</span>
				</a>
				<p className="native-reset-help">Open this page on a phone with MedNotify installed.</p>
				<button className="back-link" type="button" onClick={onBack}>← Back to sign in</button>
				<p className="login-note"><span>i</span> Password reset is handled securely by your MedNotify account.</p>
			</section>
		</main>
	);
}

export default ResetPassword;
