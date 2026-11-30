import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { apiFetch } from '../api/http';
import { localDevelopmentMode, supabase } from './supabase';
import type { StudentSignupDetails } from './StudentSignupDetails';

type StudentSignupState = {
  createStudentAccount: (details: StudentSignupDetails, email: string, password: string) => Promise<'confirmation' | 'ready'>;
  verifyStudentAccount: (details: StudentSignupDetails, email: string, token: string) => Promise<void>;
  resendStudentSignupCode: (email: string) => Promise<void>;
};

const StudentSignupContext = createContext<StudentSignupState | null>(null);

async function createMemberProfile(details: StudentSignupDetails, session: Session) {
  await apiFetch('/api/v1/student-registration', {
    method: 'POST',
    body: JSON.stringify({
      libraryNumber: details.indexNumber,
      firstName: details.firstName,
      lastName: details.lastName,
      programme: details.programme,
      level: details.level,
      ...(details.phone?.trim() ? { phone: details.phone.trim() } : {}),
    }),
  }, session.access_token);
}

export function StudentSignupProvider({ children }: { children: ReactNode }) {
  const [verifiedSignup, setVerifiedSignup] = useState<{ email: string; session: Session } | null>(null);
  const [verificationType, setVerificationType] = useState<'signup' | 'email'>('signup');
  const createStudentAccount = useCallback(async (details: StudentSignupDetails, email: string, password: string) => {
    if (localDevelopmentMode) throw new Error('Student signup is available when Supabase authentication is enabled.');
    if (!supabase) throw new Error('Student signup is not configured for this site.');

    // Clear a previous browser login locally. This provider never restores a
    // session or asks the API to resolve a staff/student role.
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
    if (signOutError) throw new Error('Could not clear the previous sign-in. Refresh the page and try again.');

    const normalizedEmail = email.trim();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { first_name: details.firstName, last_name: details.lastName } },
    });

    let current = data.session;
    if (signUpError) {
      if (/already registered|already exists/i.test(signUpError.message)) {
        const { data: existing, error: signInError } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (!signInError && existing.session) {
          await createMemberProfile(details, existing.session);
          return 'ready';
        }
        if (signInError && /not confirmed|confirm your email/i.test(signInError.message)) {
          const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: normalizedEmail });
          if (!resendError) { setVerificationType('signup'); return 'confirmation'; }
        }
        const { error: otpError } = await supabase.auth.signInWithOtp({ email: normalizedEmail, options: { shouldCreateUser: false } });
        if (!otpError) { setVerificationType('email'); return 'confirmation'; }
        throw new Error('This email already has an account. Sign in with it or use Forgot password.');
      }
      throw new Error(signUpError.message);
    }

    if (current) {
      // When Supabase email confirmation is off it creates an authenticated
      // session immediately. Require an email OTP anyway before making a member.
      await supabase.auth.signOut({ scope: 'local' });
      const { error: otpError } = await supabase.auth.signInWithOtp({ email: normalizedEmail, options: { shouldCreateUser: false } });
      if (otpError) throw new Error(`The account was created, but LibTrack could not send its email verification code: ${otpError.message}`);
      setVerificationType('email');
      return 'confirmation';
    }
    setVerificationType('signup');
    return 'confirmation';
  }, []);

  const verifyStudentAccount = useCallback(async (details: StudentSignupDetails, email: string, token: string) => {
    if (!supabase) throw new Error('Student signup is not configured for this site.');
    const normalizedEmail = email.trim();
    const cached = verifiedSignup?.email.toLowerCase() === normalizedEmail.toLowerCase() ? verifiedSignup : null;
    let verifiedSession = cached?.session ?? null;
    if (!verifiedSession) {
      const { data, error } = await supabase.auth.verifyOtp({ email: normalizedEmail, token: token.trim(), type: verificationType });
      if (error) throw new Error(error.message);
      if (!data.session) throw new Error('The code was accepted, but no sign-in session was returned. Try signing in.');
      verifiedSession = data.session;
      setVerifiedSignup({ email: normalizedEmail, session: verifiedSession });
    }
    try {
      await createMemberProfile(details, verifiedSession);
      setVerifiedSignup(null);
      setVerificationType('signup');
    } catch (cause) {
      throw new Error(`Your email is verified, but LibTrack could not save the student profile yet. Submit again to retry saving it. ${cause instanceof Error ? cause.message : ''}`.trim());
    }
  }, [verifiedSignup, verificationType]);

  const resendStudentSignupCode = useCallback(async (email: string) => {
    if (!supabase) throw new Error('Student signup is not configured for this site.');
    const normalizedEmail = email.trim();
    const { error } = verificationType === 'signup'
      ? await supabase.auth.resend({ type: 'signup', email: normalizedEmail })
      : await supabase.auth.signInWithOtp({ email: normalizedEmail, options: { shouldCreateUser: false } });
    if (error) throw new Error(error.message);
  }, [verificationType]);

  const value = useMemo(() => ({ createStudentAccount, verifyStudentAccount, resendStudentSignupCode }), [createStudentAccount, verifyStudentAccount, resendStudentSignupCode]);
  return <StudentSignupContext.Provider value={value}>{children}</StudentSignupContext.Provider>;
}

export function useStudentSignup() {
  const value = useContext(StudentSignupContext);
  if (!value) throw new Error('useStudentSignup must be used inside StudentSignupProvider.');
  return value;
}
