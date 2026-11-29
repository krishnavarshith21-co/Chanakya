'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { User, UserPreferences } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<{ success: boolean; error?: string }>;
  signInDemo: (rememberMe?: boolean) => Promise<{ success: boolean; error?: string }>;
  signUp: (fullName: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
  updateProfile: (fullName: string) => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function applyUserPreferencesToDocument(prefs?: UserPreferences) {
  if (typeof document === 'undefined' || !prefs) return;
  const root = document.documentElement;
  root.dataset.theme = prefs.theme || 'dark';
  root.dataset.animation = prefs.reducedMotion ? 'none' : prefs.animationIntensity || 'full';
  if (prefs.theme === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.add('dark');
    root.classList.remove('light');
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const prefQueueRef = useRef<Promise<void>>(Promise.resolve());

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setUser(null);
        return false;
      }
      const data = await res.json();
      if (data?.authenticated && data?.user) {
        setUser(data.user);
        applyUserPreferencesToDocument(data.user.preferences);
        return true;
      }
      setUser(null);
      return false;
    } catch {
      setUser(null);
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data?.user) {
          setUser(data.user);
          applyUserPreferencesToDocument(data.user.preferences);
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitAuthRequest = useCallback(
    async (endpoint: string, payload: Record<string, unknown>, fallbackError: string) => {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          credentials: 'same-origin',
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          return { success: false, error: data?.error || fallbackError };
        }
        setUser(data.user);
        applyUserPreferencesToDocument(data.user?.preferences);
        return { success: true };
      } catch {
        return { success: false, error: 'Network error during authentication.' };
      }
    },
    [],
  );

  const signIn = useCallback(
    (email: string, password: string, rememberMe = true) =>
      submitAuthRequest('/api/auth/signin', { email, password, rememberMe }, 'Sign in failed.'),
    [submitAuthRequest],
  );

  const signInDemo = useCallback(
    (rememberMe = true) =>
      submitAuthRequest(
        '/api/auth/signin',
        { useDemoAccount: true, rememberMe },
        'Demo sign-in unavailable.',
      ),
    [submitAuthRequest],
  );

  const signUp = useCallback(
    (fullName: string, email: string, password: string) =>
      submitAuthRequest(
        '/api/auth/signup',
        { fullName, email, password },
        'Account creation failed.',
      ),
    [submitAuthRequest],
  );

  const signOut = useCallback(async () => {
    try {
      await fetch('/api/auth/signout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } finally {
      setUser(null);
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.theme = 'dark';
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      }
      if (typeof window !== 'undefined') {
        window.location.replace('/');
      }
    }
  }, []);

  const updatePreferences = useCallback(async (prefs: Partial<UserPreferences>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const merged = { ...prev.preferences, ...prefs };
      applyUserPreferencesToDocument(merged);
      return { ...prev, preferences: merged };
    });
    const run = async () => {
      try {
        const res = await fetch('/api/auth/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preferences: prefs }),
          credentials: 'same-origin',
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            setUser(data.user);
            applyUserPreferencesToDocument(data.user.preferences);
          }
        }
      } catch {
        // Optimistic state kept
      }
    };
    const next = prefQueueRef.current.then(run, run);
    prefQueueRef.current = next;
    await next;
  }, []);

  const updateProfile = useCallback(async (fullName: string) => {
    try {
      const res = await fetch('/api/auth/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName }),
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
        }
      }
    } catch {
      // Ignore transient error
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        signIn,
        signInDemo,
        signUp,
        signOut,
        updatePreferences,
        updateProfile,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
