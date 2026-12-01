import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ApiError, apiFetch } from '../api/http';
import { localDevelopmentMode, supabase, supabaseConfigured } from './supabase';

export type StaffSession = { authenticated: true; localDevelopment?: boolean; staffId: string; displayName: string; role: 'ADMIN' };
export type StudentSession = { authenticated: true; studentId: string; libraryNumber: string; displayName: string; programme: string | null; level: string | null; email?: string | null; phone?: string | null; role: 'STUDENT' };
type IdentitySession = StaffSession | StudentSession;
type AuthState = {
  loading: boolean;
  session: Session | null;
  staff: StaffSession | null;
  student: StudentSession | null;
  error: string | null;
  configurationError: boolean;
  localDevelopment: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (audience: 'STUDENT' | 'STAFF') => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);
export function AuthProvider({ children, restoreSessionOnMount = true }: { children: ReactNode; restoreSessionOnMount?: boolean }) {
  const [session, setSession] = useState<Session | null>(null);
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [student, setStudent] = useState<StudentSession | null>(null);
  const [loading, setLoading] = useState(restoreSessionOnMount);
  const [error, setError] = useState<string | null>(null);
  const signingIn = useRef(false);

  const resolveStaff = useCallback(async (current: Session | null) => {
    if (localDevelopmentMode) {
      try {
        const identity = await apiFetch<StaffSession>('/api/v1/session');
        if (!identity.localDevelopment) {
          throw new Error('The API is not running with the Spring local-dev profile. Start it with SPRING_PROFILES_ACTIVE=local-dev.');
        }
        setStaff(identity);
        setStudent(null);
        setError(null);
        return identity.role;
      } catch (cause) {
        setStaff(null);
        setError(cause instanceof ApiError && (cause.status === 401 || cause.status === 403)
          ? 'The API is not running with the Spring local-dev profile. Start it with SPRING_PROFILES_ACTIVE=local-dev.'
          : cause instanceof Error ? cause.message : 'Could not connect to the local LibTrack API.');
        return null;
      }
    }
    if (!current) { setStaff(null); setStudent(null); setError(null); return null; }
    try {
      const identity = await apiFetch<IdentitySession>('/api/v1/session', {}, current.access_token);
      if (identity.role === 'STUDENT') { setStudent(identity); setStaff(null); }
      else { setStaff(identity); setStudent(null); }
      setError(null);
      return identity.role;
    } catch (cause) {
      setStaff(null); setStudent(null);
      setError(cause instanceof Error ? cause.message : 'Could not verify staff access.');
      return null;
    }
  }, []);

  const refresh = useCallback(async () => {
    if (localDevelopmentMode) {
      setLoading(true);
      await resolveStaff(null);
      setLoading(false);
      return;
    }
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) setError('Your sign-in session could not be restored. Sign in again.');
    setSession(data.session);
    await resolveStaff(data.session);
    setLoading(false);
  }, [resolveStaff]);

  useEffect(() => {
    if (!restoreSessionOnMount) {
      setLoading(false);
      return;
    }
    if (localDevelopmentMode) {
      let alive = true;
      void resolveStaff(null).finally(() => { if (alive) setLoading(false); });
      return () => { alive = false; };
    }
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    void supabase.auth.getSession().then(async ({ data, error: sessionError }) => {
      if (!alive) return;
      if (sessionError) setError('Your sign-in session could not be restored. Sign in again.');
      setSession(data.session);
      await resolveStaff(data.session);
      if (alive) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!alive) return;
      // getSession() above already resolves this initial state; only later auth changes need a new lookup.
      if (event === 'INITIAL_SESSION') return;
      setSession(nextSession);
      // The credential form performs the single protected-profile lookup before routing.
      if (signingIn.current) return;
      setLoading(true);
      window.setTimeout(() => {
        if (alive) void resolveStaff(nextSession).finally(() => { if (alive) setLoading(false); });
      }, 0);
    });
    const handleUnauthorized = () => { void supabase?.auth.signOut(); };
    window.addEventListener('libtrack:unauthorized', handleUnauthorized);
    return () => { alive = false; listener.subscription.unsubscribe(); window.removeEventListener('libtrack:unauthorized', handleUnauthorized); };
  }, [restoreSessionOnMount, resolveStaff]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (localDevelopmentMode) throw new Error('Sign-in is disabled in local development mode.');
    if (!supabase) throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable sign-in.');
    setError(null);
    signingIn.current = true;
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw new Error('Email or password was not accepted.');
      if (!data.session) throw new Error('No active sign-in session was returned. Check your email verification and try again.');
      setSession(data.session);
      await resolveStaff(data.session);
    } finally {
      signingIn.current = false;
    }
  }, [resolveStaff]);

  const signInWithGoogle = useCallback(async (audience: 'STUDENT' | 'STAFF') => {
    if (localDevelopmentMode) throw new Error('Google sign-in is disabled in local development mode.');
    if (!supabase) throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable sign-in.');
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?audience=${audience.toLowerCase()}` },
    });
    if (oauthError) throw new Error(oauthError.message);
  }, []);

  const signOut = useCallback(async () => {
    if (!localDevelopmentMode && supabase) await supabase.auth.signOut();
    setSession(null); setStaff(null); setStudent(null); setError(null);
  }, []);

  const value = useMemo(() => ({ loading, session, staff, student, error,
    configurationError: !localDevelopmentMode && !supabaseConfigured,
    localDevelopment: localDevelopmentMode, signIn, signInWithGoogle, signOut, refresh }),
    [loading, session, staff, student, error, signIn, signInWithGoogle, signOut, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
