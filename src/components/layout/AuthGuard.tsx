'use client';

import React, { useEffect } from 'react';
import { useAuth } from '@/lib/auth/context';
import { useRouter, usePathname } from 'next/navigation';

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, refreshSession } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/signin?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, isLoading, router, pathname]);

  // Prevent browser back-forward cache (bfcache) from showing protected pages after logout
  useEffect(() => {
    const handlePageShow = async (event: PageTransitionEvent) => {
      if (event.persisted) {
        const ok = await refreshSession();
        if (!ok) {
          router.replace(`/signin?redirect=${encodeURIComponent(pathname)}`);
        }
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [refreshSession, router, pathname]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gold to-gold-light flex items-center justify-center animate-pulse">
            <span className="text-obsidian font-bold text-xl font-[family-name:var(--font-display)]">C</span>
          </div>
          <p className="text-slate text-sm">Verifying session...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function PublicGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/app');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gold to-gold-light flex items-center justify-center animate-pulse">
            <span className="text-obsidian font-bold text-xl font-[family-name:var(--font-display)]">C</span>
          </div>
          <p className="text-slate text-sm">Entering CHANAKYA workspace...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
