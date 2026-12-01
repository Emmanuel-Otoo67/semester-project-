import { lazy, Suspense, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import brandMark from '../assets/libtrack-mark.jpg';
import { AuthProvider, useAuth } from '../auth/AuthProvider';
import { StudentSignupProvider, useStudentSignup } from '../auth/StudentSignupProvider';
import { supabase } from '../auth/supabase';
import AccountPage from '../pages/AccountPage';
import HomePage from '../pages/HomePage';
import SupportPage from '../pages/SupportPage';
import { Workspace, WorkspaceLoading } from '../workspace/Workspace';
const StudentPortal = lazy(() => import('../portal/StudentPortal').then(module => ({ default: module.StudentPortal })));
const KioskPage = lazy(() => import('../portal/KioskPage').then(module => ({ default: module.KioskPage })));
const EntranceAttendancePage = lazy(() => import('../portal/EntranceAttendancePage').then(module => ({ default: module.EntranceAttendancePage })));

const localDemoMode = import.meta.env.VITE_LIBTRACK_LOCAL_DEV === 'true';

function GoogleSignInLoading() {
  return <main className="auth-shell google-auth-shell">
    <section className="google-auth-loader" role="status" aria-live="polite" aria-busy="true">
      <div className="google-auth-mark" aria-hidden="true"><span/><img src={brandMark} alt="" /></div>
      <BrandLogo className="google-auth-wordmark" />
      <p className="google-auth-kicker">GOOGLE SIGN IN</p>
      <h1>Checking your LibTrack profile</h1>
      <p className="google-auth-copy">Confirming your account and opening your workspace.</p>
      <div className="google-auth-progress" aria-hidden="true"><span/><span/><span/></div>
    </section>
  </main>;
}

function SignInChoiceRoute() {
  return <main className="auth-shell portal-choice-shell"><section className="auth-card portal-choice-card" aria-labelledby="portal-choice-title">
    <div className="auth-brand"><BrandLogo className="brand-logo-auth-card" /></div>
    <p className="auth-kicker">WELCOME BACK</p><h1 id="portal-choice-title">Choose your portal</h1>
    <p className="auth-copy">Students and library staff use separate sign-in pages.</p>
    <Link className="auth-primary portal-choice-student" to="/student/sign-in">Student sign in <ArrowRight size={17} /></Link>
    <Link className="auth-secondary portal-choice-staff" to="/staff/sign-in">Staff sign in <ArrowRight size={17} /></Link>
    <p className="account-switch portal-choice-signup">New student? <Link to="/create-account">Create a student account</Link></p>
  </section></main>;
}

function SignInRoute({ audience }: { audience: 'STUDENT' | 'STAFF' }) {
  const { loading, error, configurationError, signIn, signInWithGoogle } = useAuth();
  const location = useLocation();
  if (loading) return <main className="auth-shell"><div className="auth-card auth-loading"><LoaderCircle className="spin" /><span>Checking your LibTrack session…</span></div></main>;
  const redirectedError = (location.state as { signInError?: unknown } | null)?.signInError;
  const authError = configurationError
    ? 'Sign-in is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for this environment.'
    : error ?? (typeof redirectedError === 'string' ? redirectedError : null);
  return <AccountPage mode="sign-in" localDemo={false} signInAudience={audience} onSignIn={signIn} onGoogleSignIn={signInWithGoogle} authError={authError} signInDisabled={configurationError} />;
}

function StudentRegistrationRoute() {
  const { createStudentAccount, verifyStudentAccount, resendStudentSignupCode } = useStudentSignup();
  return <AccountPage mode="create-account" localDemo={false} onCreateStudent={createStudentAccount} onVerifyStudentSignup={verifyStudentAccount} onResendStudentSignupCode={resendStudentSignupCode} />;
}

const recoveryEmailStorageKey = 'libtrack.password-recovery-email';

function PasswordRecoveryRoute({ mode }: { mode: 'forgot-password' | 'verify-recovery-code' | 'reset-password' }) {
  const queryEmail = new URLSearchParams(window.location.search).get('email')?.trim().toLowerCase() ?? '';

  if (mode === 'reset-password' && (!queryEmail || sessionStorage.getItem(recoveryEmailStorageKey)?.toLowerCase() !== queryEmail)) {
    const target = queryEmail ? `/forgot-password?email=${encodeURIComponent(queryEmail)}` : '/forgot-password';
    return <Navigate to={target} replace />;
  }

  async function requestPasswordReset(email: string) {
    if (!supabase) throw new Error('Password recovery is not configured for this site.');
    sessionStorage.removeItem(recoveryEmailStorageKey);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw new Error(error.message);
  }

  async function verifyRecoveryCode(email: string, token: string) {
    if (!supabase) throw new Error('Password recovery is not configured for this site.');
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.verifyOtp({ email: normalizedEmail, token: token.trim(), type: 'recovery' });
    if (error) throw new Error(error.message);
    if (!data.session) throw new Error('The code was accepted but no recovery session was returned. Request a new code and try again.');
    sessionStorage.setItem(recoveryEmailStorageKey, normalizedEmail);
  }

  async function updatePassword(password: string) {
    if (!supabase) throw new Error('Password reset is not configured for this site.');
    const verifiedEmail = sessionStorage.getItem(recoveryEmailStorageKey)?.trim().toLowerCase();
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !verifiedEmail || data.session?.user.email?.trim().toLowerCase() !== verifiedEmail) throw new Error('Verify your recovery code before setting a new password.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(error.message);
    await supabase.auth.signOut({ scope: 'local' });
    sessionStorage.removeItem(recoveryEmailStorageKey);
  }

  return <AccountPage mode={mode} localDemo={false} onRequestPasswordReset={requestPasswordReset} onVerifyRecoveryCode={verifyRecoveryCode} onResetPassword={updatePassword} />;
}

function GoogleCallbackRoute() {
  const { loading, session, staff, student, error, signOut } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const audience = params.get('audience') === 'staff' ? 'STAFF' : 'STUDENT';
  if (loading) return <GoogleSignInLoading />;
  if (session && audience === 'STUDENT' && student) return <Navigate to="/student" replace />;
  if (session && audience === 'STAFF' && staff) return <Navigate to="/dashboard" replace />;
  if (session && audience === 'STUDENT' && staff) return <Navigate to="/dashboard" replace />;
  if (session && audience === 'STAFF' && student) return <Navigate to="/student" replace />;
  return <main className="auth-shell auth-fallback-shell"><section className="auth-card auth-fallback-card">
    <div className="auth-brand"><BrandLogo className="brand-logo-auth-card" /></div>
    <p className="auth-kicker">GOOGLE SIGN IN</p>
    <h1>LibTrack profile required</h1>
    <p className="auth-copy" role="alert">{error ?? (!session ? 'Google sign-in did not return a session. Try again.' : 'This Google account does not have an active LibTrack profile yet. Student accounts must be created from student signup; staff accounts are added by library management.')}</p>
    {!session && <Link className="auth-primary" to={audience === 'STAFF' ? '/staff/sign-in' : '/student/sign-in'}>Try sign in again <ArrowRight size={17} /></Link>}
    {session && <div className="account-auth-actions"><Link to="/create-account">Create a student profile</Link><button type="button" onClick={() => void signOut()}>Sign out</button></div>}
    <p className="account-switch"><Link to="/">Back to home</Link></p>
  </section></main>;
}

function DashboardRoute() {
  const { loading, session, staff, student, error, localDevelopment, signOut, refresh } = useAuth();
  const location = useLocation();

  if (loading) return <WorkspaceLoading/>;
  if (staff && (session || localDevelopment)) {
    return <Workspace staff={staff} token={session?.access_token} localDevelopment={localDevelopment} signOut={signOut} />;
  }
  if (student && session) return <Navigate to="/student" replace />;
  if (!localDevelopment) {
    if (session) {
      const authAudience = (location.state as { authAudience?: 'STUDENT' | 'STAFF' } | null)?.authAudience;
      return <Navigate to={authAudience === 'STUDENT' ? '/student/sign-in' : '/staff/sign-in'} state={{ signInError: error ?? 'This account does not have an active LibTrack profile.' }} replace />;
    }
    return <Navigate to="/sign-in" replace />;
  }

  return <main className="auth-shell auth-fallback-shell"><section className="auth-card auth-fallback-card">
    <div className="auth-brand"><BrandLogo className="brand-logo-auth-card" /></div>
    <p className="auth-kicker">LOCAL DEVELOPMENT</p><h1>Local workspace unavailable</h1>
    <p className="auth-copy" role="alert">{error ?? 'The API did not confirm local development mode.'}</p>
    <button className="auth-primary" type="button" onClick={() => void refresh()}>Try again <ArrowRight size={17} /></button>
  </section></main>;
}

function StudentRoute() {
  const { loading, session, student, staff, error, signOut } = useAuth();
  const location = useLocation();
  if (loading) return <WorkspaceLoading />;
  if (staff && session) return <Navigate to="/dashboard" replace />;
  if (!student || !session) {
    if (session) return <Navigate to="/student/sign-in" state={{ signInError: error ?? 'This account does not have an active LibTrack student profile.' }} replace />;
    const authAudience = (location.state as { authAudience?: 'STUDENT' | 'STAFF' } | null)?.authAudience;
    return <Navigate to={authAudience === 'STAFF' ? '/staff/sign-in' : '/student/sign-in'} replace />;
  }
  return <Suspense fallback={<WorkspaceLoading />}><StudentPortal student={student} token={session.access_token} signOut={signOut} /></Suspense>;
}

function KioskRoute() {
  const { loading, session, staff, student, localDevelopment, signOut } = useAuth();
  if (loading) return <WorkspaceLoading />;
  if (student && session) return <Navigate to="/student" replace />;
  if (!staff || (!session && !localDevelopment)) return <Navigate to="/sign-in" replace />;
  return <Suspense fallback={<WorkspaceLoading />}><KioskPage staffName={staff.displayName} signOut={signOut} /></Suspense>;
}

function StudentEntranceRoute() {
  const { loading, session, student, staff } = useAuth();
  if (loading) return <WorkspaceLoading />;
  if (staff && session) return <Navigate to="/dashboard" replace />;
  if (!student || !session) return <Navigate to="/student/sign-in" state={{ returnTo: '/entrance' }} replace />;
  return <Suspense fallback={<WorkspaceLoading />}><EntranceAttendancePage token={session.access_token} studentName={student.displayName} /></Suspense>;
}

function WithAuth({ children, restoreSessionOnMount = true }: { children: ReactNode; restoreSessionOnMount?: boolean }) {
  return <AuthProvider restoreSessionOnMount={restoreSessionOnMount}>{children}</AuthProvider>;
}

export default function AppRoutes() {
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/support" element={<SupportPage />} />
    <Route path="/sign-in" element={localDemoMode ? <AccountPage mode="sign-in" localDemo /> : <SignInChoiceRoute />} />
    <Route path="/student/sign-in" element={localDemoMode
      ? <Navigate to="/sign-in" replace />
      : <WithAuth restoreSessionOnMount={false}><SignInRoute audience="STUDENT" /></WithAuth>} />
    <Route path="/staff/sign-in" element={localDemoMode
      ? <Navigate to="/sign-in" replace />
      : <WithAuth restoreSessionOnMount={false}><SignInRoute audience="STAFF" /></WithAuth>} />
    <Route path="/create-account" element={localDemoMode
      ? <AccountPage mode="create-account" localDemo />
      : <StudentSignupProvider><StudentRegistrationRoute /></StudentSignupProvider>} />
    <Route path="/forgot-password" element={localDemoMode ? <AccountPage mode="forgot-password" localDemo /> : <PasswordRecoveryRoute mode="forgot-password" />} />
    <Route path="/verify-recovery-code" element={localDemoMode ? <AccountPage mode="verify-recovery-code" localDemo /> : <PasswordRecoveryRoute mode="verify-recovery-code" />} />
    <Route path="/reset-password" element={localDemoMode ? <AccountPage mode="reset-password" localDemo /> : <PasswordRecoveryRoute mode="reset-password" />} />
    <Route path="/auth/callback" element={<WithAuth><GoogleCallbackRoute /></WithAuth>} />
    <Route path="/dashboard" element={<WithAuth><DashboardRoute /></WithAuth>} />
    <Route path="/student" element={<WithAuth><StudentRoute /></WithAuth>} />
    <Route path="/kiosk" element={<WithAuth><KioskRoute /></WithAuth>} />
    <Route path="/entrance" element={<WithAuth><StudentEntranceRoute /></WithAuth>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
