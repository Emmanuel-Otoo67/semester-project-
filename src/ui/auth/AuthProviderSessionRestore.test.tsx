import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const { auth } = vi.hoisted(() => ({
  auth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signInWithPassword: vi.fn(),
  },
}));

vi.mock('./supabase', () => ({
  localDevelopmentMode: false,
  supabaseConfigured: true,
  supabase: { auth },
}));

import { AuthProvider, useAuth } from './AuthProvider';

function SessionState() {
  const { loading } = useAuth();
  return <span>{loading ? 'Loading session' : 'Session ready'}</span>;
}

function SignInProbe() {
  const { signIn } = useAuth();
  const [message, setMessage] = React.useState('Ready to sign in');
  return <><button onClick={() => void signIn('staff@example.edu', 'password8').then(() => setMessage('Credentials accepted'))}>Sign in</button><span>{message}</span></>;
}

describe('AuthProvider session restore', () => {
  const session = { access_token: 'signed-token', user: { id: 'user-1' } };

  beforeEach(() => {
    auth.getSession.mockReset().mockResolvedValue({ data: { session }, error: null });
    auth.signInWithPassword.mockReset().mockResolvedValue({ data: { session }, error: null });
    auth.onAuthStateChange.mockReset().mockImplementation((callback: (event: string, currentSession: unknown) => void) => {
      queueMicrotask(() => callback('INITIAL_SESSION', session));
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      authenticated: true,
      staffId: 'staff-1',
      displayName: 'Library Admin',
      role: 'ADMIN',
    })));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('resolves the API identity once when restoring a saved session', async () => {
    render(<AuthProvider><SessionState /></AuthProvider>);

    expect(await screen.findByText('Session ready')).toBeTruthy();
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(auth.getSession).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('performs only one protected-profile lookup during sign-in', async () => {
    render(<AuthProvider restoreSessionOnMount={false}><SignInProbe /></AuthProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Credentials accepted')).toBeTruthy();
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'staff@example.edu', password: 'password8' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
