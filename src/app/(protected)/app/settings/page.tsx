'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Sun,
  Moon,
  Sparkles,
  Bell,
  Database,
  Trash2,
  LogOut,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/context';
import { store } from '@/lib/store';
import { ensureDemoWorkspaceSeeded } from '@/lib/store/demo-seed';

export default function SettingsPage() {
  const { user, updatePreferences, updateProfile, signOut, refreshSession } = useAuth();

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const clearDialogRef = useRef<HTMLDialogElement>(null);

  const fullName = nameDraft ?? user?.fullName ?? '';

  useEffect(() => {
    const dlg = clearDialogRef.current;
    if (!dlg) return;
    if (confirmClearOpen && !dlg.open) {
      dlg.showModal();
    } else if (!confirmClearOpen && dlg.open) {
      dlg.close();
    }
  }, [confirmClearOpen]);

  if (!user) return null;

  const notify = (msg: string) => {
    setStatusMsg(msg);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    await updateProfile(fullName.trim());
    await refreshSession();
    setNameDraft(null);
    notify('Profile updated and persisted to active session.');
  };

  const executeClearData = () => {
    store.clearAllOperationalData();
    setConfirmClearOpen(false);
    notify('Cleared operational negotiations, audit records, authorizations, and security logs.');
  };

  const handleReseedDemo = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('chanakya_demo_seeded_v1');
      localStorage.removeItem('chanakya_demo_seeded_v2');
    }
    ensureDemoWorkspaceSeeded(user.id);
    notify('Seeded fresh demo workspace telemetry (chanakya_demo_seeded_v2).');
  };

  const handleSignOut = async () => {
    await signOut();
  };

  const prefs = user.preferences;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <span className="text-xs font-mono text-gold uppercase tracking-widest">
          Account & Workspace Controls
        </span>
        <h1 className="font-serif text-3xl text-ivory mt-1">Settings</h1>
        <p className="text-sm text-slate mt-1">
          Manage your profile, visual accessibility, motion behavior, and local prototype data lifecycle.
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald/10 border border-emerald/30 text-xs text-emerald flex items-center gap-2"
        >
          <CheckCircle2 size={15} className="shrink-0" />
          {statusMsg}
        </div>
      )}

      {/* Profile Section */}
      <form onSubmit={handleSaveProfile} className="liquid-glass rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 font-display font-semibold text-base text-ivory">
          <User size={17} className="text-gold" /> Operator Profile
        </div>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="text-slate block">Full Name</span>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setNameDraft(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-ivory focus:outline-none focus:border-gold/50"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-slate block">Account Email (Read-Only)</span>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-slate font-mono"
            />
          </label>
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-gold text-obsidian font-semibold text-xs hover:bg-gold-light transition-colors"
        >
          Save Profile Changes
        </button>
      </form>

      {/* Theme & Motion Preferences */}
      <div className="liquid-glass rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 font-display font-semibold text-base text-ivory">
          <Sparkles size={17} className="text-teal" /> Appearance & Motion Preferences
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-white/[0.06]">
          <div>
            <div className="text-sm font-medium text-ivory">Workspace Theme</div>
            <div className="text-xs text-slate">
              Switch between Obsidian Dark and Warm Ivory Light surface palettes.
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await updatePreferences({ theme: 'dark' });
                notify('Switched workspace theme to Obsidian Dark.');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                prefs.theme === 'dark'
                  ? 'bg-gold text-obsidian border-gold font-semibold'
                  : 'border-white/10 text-silver hover:text-ivory'
              }`}
            >
              <Moon size={13} /> Dark
            </button>
            <button
              type="button"
              onClick={async () => {
                await updatePreferences({ theme: 'light' });
                notify('Switched workspace theme to Ivory Light.');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                prefs.theme === 'light'
                  ? 'bg-gold text-obsidian border-gold font-semibold'
                  : 'border-white/10 text-silver hover:text-ivory'
              }`}
            >
              <Sun size={13} /> Light
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-white/[0.06]">
          <div>
            <div className="text-sm font-medium text-ivory">3D & Transition Motion Intensity</div>
            <div className="text-xs text-slate">
              Controls animation intensity across the Three.js council assembly and app views.
            </div>
          </div>
          <div className="flex gap-2">
            {(['full', 'reduced', 'none'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={async () => {
                  await updatePreferences({
                    animationIntensity: level,
                    reducedMotion: level === 'none',
                  });
                  notify(`Motion intensity updated to "${level}".`);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs capitalize border transition-colors ${
                  prefs.animationIntensity === level
                    ? 'bg-teal/20 border-teal/50 text-teal font-semibold'
                    : 'border-white/10 text-silver hover:text-ivory'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-2 border-b border-white/[0.06]">
          <div>
            <div className="text-sm font-medium text-ivory flex items-center gap-1.5">
              <Bell size={14} className="text-gold" /> Security Alert Notifications
            </div>
            <div className="text-xs text-slate">
              Highlight newly blocked threats and policy denials in the workspace header.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.notifications}
            onClick={async () => {
              await updatePreferences({ notifications: !prefs.notifications });
              notify(`Notifications ${!prefs.notifications ? 'enabled' : 'muted'}.`);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors border ${
              prefs.notifications
                ? 'bg-emerald/20 border-emerald/40 text-emerald'
                : 'bg-white/5 border-white/10 text-slate'
            }`}
          >
            {prefs.notifications ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-1">
          <div>
            <div className="text-sm font-medium text-ivory">
              Auto-Run MANTHAN Bounded Lookahead
            </div>
            <div className="text-xs text-slate">
              Automatically include counterfactual trajectory simulation during turns.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.autoSimulateManthan !== false}
            onClick={async () => {
              const next = prefs.autoSimulateManthan === false;
              await updatePreferences({ autoSimulateManthan: next });
              notify(`MANTHAN bounded lookahead ${next ? 'enabled' : 'disabled'}.`);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors border ${
              prefs.autoSimulateManthan !== false
                ? 'bg-emerald/20 border-emerald/40 text-emerald'
                : 'bg-white/5 border-white/10 text-slate'
            }`}
          >
            {prefs.autoSimulateManthan !== false ? 'ENABLED' : 'MANUAL'}
          </button>
        </div>
      </div>

      {/* Data Management & Session */}
      <div className="liquid-glass rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 font-display font-semibold text-base text-ivory">
          <Database size={17} className="text-gold" /> Operational Data & Session
        </div>
        <p className="text-xs text-slate">
          Operational negotiation sessions, audit ledgers, authorizations, and red-team events persist locally in your browser. Use the controls below to reseed demo examples or purge local state.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleReseedDemo}
            className="px-4 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-silver hover:text-ivory hover:bg-white/10 transition-colors"
          >
            Reseed Demo Workspace Data
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="px-4 py-2 rounded-xl bg-crimson/15 border border-crimson/35 text-xs text-crimson hover:bg-crimson/25 flex items-center gap-1.5 transition-colors"
          >
            <Trash2 size={13} /> Clear Operational Data
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="ml-auto px-4 py-2 rounded-xl border border-white/10 text-xs text-silver hover:text-ivory flex items-center gap-1.5 transition-colors"
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </div>

      {/* Destructive Clear Confirmation Modal (<dialog> with Cancel autoFocus) */}
      <dialog
        ref={clearDialogRef}
        closedby="any"
        onClose={() => {
          if (clearDialogRef.current) clearDialogRef.current.returnValue = '';
          setConfirmClearOpen(false);
        }}
        className="w-[min(92vw,28rem)] m-auto rounded-2xl bg-[#0B141B] text-[#F2EFE8] border border-crimson/35 p-0 backdrop:bg-black/75 shadow-2xl"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-crimson shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-semibold text-base text-ivory">
                Clear All Operational Workspace Data?
              </h2>
              <p className="text-xs text-silver mt-1.5 leading-relaxed">
                This will permanently remove all local negotiation sessions, single-use quote tokens, audit trail entries, security events, and simulation runs from this browser. Product catalog and policy rules are preserved.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => clearDialogRef.current?.close()}
              className="px-4 py-2 rounded-xl border border-white/15 text-xs text-silver hover:text-ivory hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={executeClearData}
              className="px-4 py-2 rounded-xl bg-crimson text-white font-semibold text-xs hover:opacity-90"
            >
              Confirm Clear Data
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
