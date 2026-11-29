import { Suspense } from 'react';
import { AuthGuard } from '@/components/layout/AuthGuard';
import { AppShell } from '@/components/layout/AppShell';

function ShellFallback() {
  return (
    <div className="min-h-screen bg-obsidian flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold to-gold-light flex items-center justify-center animate-pulse">
          <span className="text-obsidian font-bold text-lg font-display">C</span>
        </div>
        <p className="text-slate text-xs font-mono">Loading workspace...</p>
      </div>
    </div>
  );
}

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <AuthGuard>
        <AppShell>
          <Suspense fallback={<div className="p-6 text-slate text-sm">Loading view...</div>}>
            {children}
          </Suspense>
        </AppShell>
      </AuthGuard>
    </Suspense>
  );
}
