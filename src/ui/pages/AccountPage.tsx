import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import type { StudentSignupDetails } from '../auth/StudentSignupDetails';

export type AccountMode = 'sign-in' | 'create-account' | 'forgot-password' | 'verify-recovery-code' | 'reset-password';

type AccountPageProps = {
  mode: AccountMode;
  localDemo: boolean;
  onSignIn?: (email: string, password: string) => Promise<void>;
  signInAudience?: 'STUDENT' | 'STAFF';
  authError?: string | null;
  signInDisabled?: boolean;
  sessionPresent?: boolean;
  onRetry?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  onGoogleSignIn?: (audience: 'STUDENT' | 'STAFF') => Promise<void>;
  onRequestPasswordReset?: (email: string) => Promise<void>;
  onVerifyRecoveryCode?: (email: string, token: string) => Promise<void>;
  onResetPassword?: (password: string) => Promise<void>;
  onVerifyStudentSignup?: (details: StudentSignupDetails, email: string, token: string) => Promise<void>;
  onResendStudentSignupCode?: (email: string) => Promise<void>;
  onCreateStudent?: (details: StudentSignupDetails, email: string, password: string) => Promise<'confirmation' | 'ready'>;
};

const titleByMode: Record<AccountMode, string> = {
  'sign-in': 'Sign in to your library',
  'create-account': 'Create your account',
  'forgot-password': 'Forgot password',
  'verify-recovery-code': 'Verify recovery code',
  'reset-password': 'Reset password',
};

export default function AccountPage({ mode, localDemo, onSignIn, signInAudience = 'STUDENT', authError, signInDisabled, sessionPresent, onRetry, onSignOut, onGoogleSignIn, onRequestPasswordReset, onVerifyRecoveryCode, onResetPassword, onVerifyStudentSignup, onResendStudentSignupCode, onCreateStudent }: AccountPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [indexNumber, setIndexNumber] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [programme, setProgramme] = useState('');
  const [level, setLevel] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(() => new URLSearchParams(window.location.search).get('email') ?? '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [otp, setOtp] = useState('');
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const title = mode === 'sign-in' ? `${signInAudience === 'STAFF' ? 'Staff' : 'Student'} sign in` : titleByMode[mode];
  const asksEmail = mode !== 'reset-password' && !(mode === 'create-account' && awaitingOtp);
  const asksPassword = mode === 'sign-in' || (mode === 'create-account' && !awaitingOtp) || mode === 'reset-password';
  const asksConfirmation = (mode === 'create-account' && !awaitingOtp) || mode === 'reset-password';
  const isNewPassword = mode === 'create-account' || mode === 'reset-password';

  function validate() {
    const next: Record<string, string> = {};
    if (((mode === 'create-account' && awaitingOtp) || mode === 'verify-recovery-code') && !/^\d{8}$/.test(otp.trim())) next.otp = 'Enter the 8-digit code from your email.';
    if (mode === 'create-account' && !awaitingOtp && !indexNumber.trim()) next.indexNumber = 'Enter your student index number.';
    if (mode === 'create-account' && !awaitingOtp && !firstName.trim()) next.firstName = 'Enter your first name.';
    if (mode === 'create-account' && !awaitingOtp && !lastName.trim()) next.lastName = 'Enter your last name.';
    if (mode === 'create-account' && !awaitingOtp && !programme.trim()) next.programme = 'Enter your programme or department.';
    if (mode === 'create-account' && !awaitingOtp && !level.trim()) next.level = 'Enter your level or year.';
    if (mode === 'create-account' && !awaitingOtp && phone.trim() && phone.replace(/\D/g, '').length < 7) next.phone = 'Enter a valid telephone number.';
    if (asksEmail) {
      if (!email.trim()) next.email = 'Enter your email address.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    }
    if (asksPassword) {
      if (!password) next.password = 'Enter your password.';
      else if (isNewPassword && password.length < 8) next.password = 'Use at least 8 characters.';
    }
    if (asksConfirmation) {
      if (!confirmation) next.confirmation = 'Confirm your password.';
      else if (password !== confirmation) next.confirmation = 'Passwords do not match.';
    }
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (mode === 'sign-in') {
      if (localDemo) {
        setPassword('');
        navigate('/dashboard');
        return;
      }
      if (!onSignIn) {
        setFeedback({ kind: 'error', text: 'Sign-in is not available in this environment.' });
        return;
      }
      setSubmitting(true);
      try {
        await onSignIn(email.trim(), password);
        setPassword('');
        const returnTo = (location.state as { returnTo?: unknown } | null)?.returnTo;
        const safeReturnTo = typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : null;
        navigate(safeReturnTo ?? (signInAudience === 'STAFF' ? '/dashboard' : '/student'), { state: { authAudience: signInAudience } });
      } catch (cause) {
        setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Sign-in failed. Try again.' });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'create-account') {
      if (localDemo) navigate('/dashboard');
      else if (awaitingOtp) {
        if (!onVerifyStudentSignup) { setFeedback({ kind: 'error', text: 'Email verification is not available here. Try again later.' }); return; }
        setSubmitting(true);
        try {
          await onVerifyStudentSignup({ indexNumber: indexNumber.trim(), firstName: firstName.trim(), lastName: lastName.trim(), programme: programme.trim(), level: level.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}) }, email.trim(), otp);
          setOtp('');
          navigate('/student');
        } catch (cause) { setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not verify your email. Check the code and try again.' }); }
        finally { setSubmitting(false); }
      }
      else {
        if (!onCreateStudent) { setFeedback({ kind: 'error', text: 'Student account creation is not configured. Try again later.' }); return; }
        setSubmitting(true);
        try {
          const result = await onCreateStudent({ indexNumber: indexNumber.trim(), firstName: firstName.trim(), lastName: lastName.trim(), programme: programme.trim(), level: level.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}) }, email.trim(), password);
          setPassword(''); setConfirmation('');
          if (result === 'ready') navigate('/student');
          else { setAwaitingOtp(true); setFeedback({ kind: 'success', text: 'We sent an 8-digit verification code to your email. Enter it below to finish creating your account.' }); }
        } catch (cause) { setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not create your student account. Check your details and try again.' }); }
        finally { setSubmitting(false); }
      }
      return;
    }

    if (mode === 'forgot-password') {
      if (localDemo) { setFeedback({ kind: 'success', text: 'This is a demo. No reset email was sent.' }); return; }
      if (!onRequestPasswordReset) { setFeedback({ kind: 'error', text: 'Password recovery is not configured for this site.' }); return; }
      setSubmitting(true);
      try {
        await onRequestPasswordReset(email.trim());
        navigate(`/verify-recovery-code?email=${encodeURIComponent(email.trim())}`);
      }
      catch (cause) { setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not send the recovery code. Try again.' }); }
      finally { setSubmitting(false); }
      return;
    }

    if (mode === 'verify-recovery-code') {
      if (localDemo) { setFeedback({ kind: 'success', text: 'Demo only: the recovery code was not verified.' }); return; }
      if (!onVerifyRecoveryCode) { setFeedback({ kind: 'error', text: 'Code verification is not configured for this site.' }); return; }
      setSubmitting(true);
      try {
        await onVerifyRecoveryCode(email.trim(), otp.trim());
        navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`);
      } catch (cause) { setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not verify the code. Check it and try again.' }); }
      finally { setSubmitting(false); }
      return;
    }

    if (localDemo) { setPassword(''); setConfirmation(''); setFeedback({ kind: 'success', text: 'Demo only: your password was not changed.' }); return; }
    if (!onResetPassword) { setFeedback({ kind: 'error', text: 'Password reset is not configured for this site.' }); return; }
    setSubmitting(true);
    try { await onResetPassword(password); setPassword(''); setConfirmation(''); setPasswordUpdated(true); setFeedback({ kind: 'success', text: 'Your password has been changed. You can now sign in with the new password.' }); }
    catch (cause) { setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not update your password. Try again.' }); }
    finally { setSubmitting(false); }
  }

  async function continueWithGoogle() {
    if (!onGoogleSignIn) { setFeedback({ kind: 'error', text: 'Google sign-in is not configured for this site.' }); return; }
    setSubmitting(true);
    setFeedback(null);
    try { await onGoogleSignIn(signInAudience); }
    catch (cause) { setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not start Google sign-in. Try again.' }); setSubmitting(false); }
  }

  async function resendOtp() {
    if (!onResendStudentSignupCode) { setFeedback({ kind: 'error', text: 'Resending the verification code is not available here.' }); return; }
    setSubmitting(true);
    try { await onResendStudentSignupCode(email.trim()); setFeedback({ kind: 'success', text: 'A new verification code has been sent. Check your inbox.' }); }
    catch (cause) { setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not resend the code. Try again.' }); }
    finally { setSubmitting(false); }
  }

  async function resendRecoveryCode() {
    if (!onRequestPasswordReset) { setFeedback({ kind: 'error', text: 'Password recovery is not configured for this site.' }); return; }
    if (!email.trim()) { setErrors(current => ({ ...current, email: 'Enter your email address.' })); return; }
    setSubmitting(true);
    setFeedback(null);
    try {
      await onRequestPasswordReset(email.trim());
      setOtp('');
      setFeedback({ kind: 'success', text: 'If an account exists for that email, a new recovery code has been sent.' });
    } catch (cause) {
      setFeedback({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not resend the recovery code. Try again.' });
    } finally { setSubmitting(false); }
  }

  const passwordType = showPassword ? 'text' : 'password';

  return <div className="account-shell">
    <aside className="account-aside">
      <Link className="account-brand" to="/" aria-label="LibTrack home"><BrandLogo className="brand-logo-account" /></Link>
      <div className="account-aside-copy"><span className="account-aside-line" /><h2>Library visits and book loans, in one place.</h2><span className="account-aside-note">Students manage accounts and borrowing history. Staff manage books, attendance, checkouts, and returns.</span></div>
      <div className="account-aside-orbit account-aside-orbit-one" aria-hidden="true" /><div className="account-aside-orbit account-aside-orbit-two" aria-hidden="true" />
    </aside>
    <main className="account-main">
      <div className="account-topline"><Link to="/" className="account-home-link"><ArrowLeft size={15} /> Back to home</Link></div>
      <section className="account-card">
        <div className="account-mobile-brand"><BrandLogo className="brand-logo-mobile" /></div>
        <h1>{title}</h1>
        <p className="account-intro">{mode === 'sign-in'
          ? 'Sign in to continue to your library workspace.'
          : mode === 'create-account'
            ? awaitingOtp ? `Enter the 8-digit code sent to ${email} to verify your email and finish creating your student profile.` : 'Enter your student details and create a password. Verify your email to finish creating your account and student profile.'
            : mode === 'forgot-password'
              ? 'Enter the email address for your account. If it exists, we’ll send an 8-digit recovery code.'
              : mode === 'verify-recovery-code'
                ? `Enter the 8-digit code sent to ${email} to verify your password recovery.`
                : `Your recovery code is verified${email ? ` for ${email}` : ''}. Choose a new password.`}</p>

        {localDemo && <div className="account-demo-note" role="note"><span className="demo-note-dot" /><span><strong>Local demo</strong> · Your details are not saved and no account is created.</span></div>}
        {!localDemo && mode === 'create-account' && !awaitingOtp && <div className="account-demo-note" role="note"><span className="demo-note-dot" /><span><strong>Email verification</strong> · Your student profile is saved after the code is confirmed.</span></div>}
        {authError && <div className="account-feedback error" role="alert"><span>{authError}</span>{sessionPresent && <div className="account-auth-actions">{/(not linked|profile not found|profile yet)/i.test(authError) && <Link to="/create-account">Complete student signup</Link>}<button type="button" onClick={() => void onRetry?.()}>Check again</button><button type="button" onClick={() => void onSignOut?.()}>Sign out and use another account</button></div>}</div>}

        {!passwordUpdated && <form className="account-form" aria-label={title} onSubmit={submit} noValidate>
          {mode === 'create-account' && !awaitingOtp && <Field id="account-index-number" label="Student index number" error={errors.indexNumber}>
            <input id="account-index-number" name="indexNumber" autoComplete="off" value={indexNumber} onChange={event => setIndexNumber(event.target.value)} placeholder="Enter your student index number" aria-invalid={Boolean(errors.indexNumber)} aria-describedby={errors.indexNumber ? 'account-index-number-error' : undefined} required />
          </Field>}

          {mode === 'create-account' && !awaitingOtp && <Field id="account-first-name" label="First name" error={errors.firstName}>
            <input id="account-first-name" name="firstName" autoComplete="given-name" value={firstName} onChange={event => setFirstName(event.target.value)} required />
          </Field>}

          {mode === 'create-account' && !awaitingOtp && <Field id="account-last-name" label="Last name" error={errors.lastName}>
            <input id="account-last-name" name="lastName" autoComplete="family-name" value={lastName} onChange={event => setLastName(event.target.value)} required />
          </Field>}

          {mode === 'create-account' && !awaitingOtp && <Field id="account-programme" label="Programme / department" error={errors.programme}>
            <input id="account-programme" name="programme" value={programme} onChange={event => setProgramme(event.target.value)} required />
          </Field>}

          {mode === 'create-account' && !awaitingOtp && <Field id="account-level" label="Level / year" error={errors.level}>
            <input id="account-level" name="level" value={level} onChange={event => setLevel(event.target.value)} required />
          </Field>}

          {mode === 'create-account' && !awaitingOtp && <Field id="account-phone" label="Telephone number (optional)" error={errors.phone}>
            <input id="account-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={event => setPhone(event.target.value)} placeholder="e.g. +233 24 123 4567" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'account-phone-error' : undefined} />
          </Field>}

          {asksEmail && <Field id="account-email" label="Email address" error={errors.email}>
            <input id="account-email" name="email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@library.org" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'account-email-error' : undefined} required />
          </Field>}

          {mode === 'create-account' && awaitingOtp && <Field id="account-otp" label="Email verification code" error={errors.otp}>
            <input id="account-otp" name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} pattern="[0-9]{8}" value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="8-digit code" aria-invalid={Boolean(errors.otp)} aria-describedby={errors.otp ? 'account-otp-error' : undefined} required />
          </Field>}

          {mode === 'verify-recovery-code' && <Field id="account-otp" label="Recovery code" error={errors.otp}>
            <input id="account-otp" name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} pattern="[0-9]{8}" value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="8-digit code" aria-invalid={Boolean(errors.otp)} aria-describedby={errors.otp ? 'account-otp-error' : undefined} required />
          </Field>}

          {asksPassword && <Field id="account-password" label="Password" error={errors.password}>
            <span className="account-password-wrap"><input id="account-password" name="password" type={passwordType} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'account-password-error' : undefined} required />
              <button type="button" className="password-visibility" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </span>
          </Field>}

          {asksConfirmation && <Field id="account-confirmation" label="Confirm password" error={errors.confirmation}>
            <input id="account-confirmation" name="confirmation" type={passwordType} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} aria-invalid={Boolean(errors.confirmation)} aria-describedby={errors.confirmation ? 'account-confirmation-error' : undefined} required />
          </Field>}

          {mode === 'sign-in' && <Link className="account-forgot-link" to="/forgot-password">Forgot password?</Link>}
          {feedback && <p className={`account-feedback ${feedback.kind}`} role={feedback.kind === 'error' ? 'alert' : 'status'}>{feedback.text}</p>}

          <button className="account-submit" type="submit" disabled={submitting || (mode === 'sign-in' && signInDisabled)}>
          {submitting ? (mode === 'sign-in' ? 'Verifying…' : 'Please wait…') : mode === 'sign-in' ? 'Continue' : mode === 'create-account' ? awaitingOtp ? 'Verify email and open dashboard' : 'Create account' : mode === 'forgot-password' ? 'Send recovery code' : mode === 'verify-recovery-code' ? 'Verify code' : 'Save new password'}
            {!submitting && <ArrowRight size={17} />}
          </button>
          {mode === 'sign-in' && submitting && <div className="account-auth-progress" role="status" aria-live="polite"><span className="account-auth-progress-mark" aria-hidden="true"/><div><strong>Checking your sign-in</strong><span>Verifying your details with the secure account service.</span></div></div>}
          {mode === 'create-account' && awaitingOtp && <button className="account-forgot-link account-resend-code" type="button" onClick={() => void resendOtp()} disabled={submitting}>Resend verification code</button>}
          {mode === 'verify-recovery-code' && !localDemo && <button className="account-forgot-link account-resend-code" type="button" onClick={() => void resendRecoveryCode()} disabled={submitting}>Resend recovery code</button>}
        </form>}
        {passwordUpdated && feedback && <p className={`account-feedback ${feedback.kind}`} role="status">{feedback.text}</p>}

        {mode === 'sign-in' && !localDemo && onGoogleSignIn && <>
          <div className="account-or-divider"><span>or</span></div>
          <button className="account-google-button" type="button" onClick={() => void continueWithGoogle()} disabled={submitting || signInDisabled}><GoogleMark />Continue with Google</button>
        </>}

        {mode === 'sign-in' && signInAudience === 'STUDENT' && <p className="account-switch">New to LibTrack? <Link to="/create-account">Create a student account</Link></p>}
        {mode === 'sign-in' && signInAudience === 'STAFF' && <p className="account-switch">Students can <Link to="/student/sign-in">sign in here</Link>. Staff accounts are created by library management.</p>}
        {mode === 'create-account' && <p className="account-switch">Already have an account? <Link to="/student/sign-in">Student sign in</Link>{awaitingOtp && <> · <button className="account-inline-button" type="button" onClick={() => { setAwaitingOtp(false); setOtp(''); setFeedback(null); }}>Edit details</button></>}</p>}
        {mode === 'forgot-password' && <p className="account-switch"><Link to="/sign-in">Back to sign in</Link></p>}
        {mode === 'verify-recovery-code' && <p className="account-switch"><Link to={email ? `/forgot-password?email=${encodeURIComponent(email)}` : '/forgot-password'}>Change email address</Link></p>}
        {mode === 'reset-password' && <p className="account-switch"><Link to="/sign-in">Back to sign in</Link><span> · </span><Link to={email ? `/forgot-password?email=${encodeURIComponent(email)}` : '/forgot-password'}>Forgot password?</Link></p>}
      </section>
      <p className="account-legal">By continuing, you agree to use LibTrack in accordance with your library’s policies.</p>
    </main>
  </div>;
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return <div className="account-field"><label htmlFor={id}>{label}</label>{children}{error && <span className="account-field-error" id={`${id}-error`}>{error}</span>}</div>;
}

function GoogleMark() {
  return <svg aria-hidden="true" className="account-google-mark" viewBox="0 0 48 48">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.75 7.18l7.73 6C44.42 37.98 46.98 31.8 46.98 24.55Z" />
    <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.91 23.91 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" transform="translate(0 0)" />
    <path fill="#34A853" d="M24 48c6.48 0 11.94-2.13 15.92-5.8l-7.73-6c-2.13 1.43-4.86 2.27-8.19 2.27-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
  </svg>;
}
