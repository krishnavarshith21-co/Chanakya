'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/context';
import { PublicGuard } from '@/components/layout/AuthGuard';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ArrowRight, AlertCircle, Sparkles, ShieldCheck, Lock, Layers } from 'lucide-react';

function SignInFormInner() {
  const { signIn, signInDemo } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const destination = redirectParam && redirectParam.startsWith('/app') ? redirectParam : '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDemoSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await signInDemo(rememberMe);
      if (result.success) {
        router.replace(destination);
      } else {
        setError(result.error || 'Sandbox demo sign-in failed.');
      }
    } catch {
      setError('An unexpected network error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }
    if (!password.trim()) {
      setError('Password is required.');
      return;
    }

    setLoading(true);
    try {
      const result = await signIn(email, password, rememberMe);
      if (result.success) {
        router.replace(destination);
      } else {
        setError(result.error || 'Invalid operator credentials.');
      }
    } catch {
      setError('An unexpected network error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicGuard>
      <div className="min-h-screen bg-[#060F14] text-[#F2EFE8] flex">
        {/* Left: Refined CHANAKYA Council Studio Composition */}
        <div
          className="hidden lg:flex lg:w-[52%] relative overflow-hidden flex-col justify-between p-12 xl:p-16 border-r border-[#B69C72]/15"
          style={{
            background: 'radial-gradient(ellipse at 52% 42%, #13222B 0%, #091319 56%, #050C11 100%)',
          }}
        >
          <div className="relative z-10 flex items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-lg btn-champagne flex items-center justify-center font-serif text-lg font-bold">
                C
              </div>
              <span className="font-sans tracking-[0.34em] text-sm font-medium text-[#F2EFE8]">
                CHANAKYA
              </span>
            </Link>
            <span className="px-3 py-1 rounded-full border border-[#B69C72]/30 bg-[#0B141B]/70 font-mono text-[11px] tracking-[0.16em] text-[#D2B687] uppercase">
              Zero-Trust Architecture
            </span>
          </div>

          {/* Precision Armillary Hairline Crest */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-lg mx-auto my-auto py-8">
            <div className="relative w-52 h-52 mb-8 flex items-center justify-center">
              <svg viewBox="0 0 220 220" className="w-full h-full" aria-hidden="true">
                <defs>
                  <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#D2B687" stopOpacity="0.28" />
                    <stop offset="65%" stopColor="#3D9A92" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="#060F14" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="110" cy="110" r="100" fill="url(#coreGlow)" />
                <circle cx="110" cy="110" r="92" fill="none" stroke="#B69C72" strokeOpacity="0.32" strokeWidth="1" />
                <ellipse cx="110" cy="110" rx="92" ry="38" transform="rotate(-16 110 110)" fill="none" stroke="#CBD2D5" strokeOpacity="0.28" strokeWidth="1.2" />
                <ellipse cx="110" cy="110" rx="64" ry="26" transform="rotate(28 110 110)" fill="none" stroke="#D2B687" strokeOpacity="0.6" strokeWidth="1.4" />
                <circle cx="110" cy="110" r="34" fill="#0B141B" stroke="#D2B687" strokeOpacity="0.55" strokeWidth="1.4" />
                <circle cx="110" cy="110" r="24" fill="none" stroke="#3D9A92" strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="3 3" />
                {[0, 51, 102, 154, 205, 257, 308].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const x = 110 + Math.cos(rad) * 92;
                  const y = 110 + Math.sin(rad) * 38;
                  return <circle key={deg} cx={x} cy={y} r="4.5" fill="#14212A" stroke="#D2B687" strokeWidth="1.3" />;
                })}
                <text x="110" y="118" textAnchor="middle" fill="#D2B687" fontFamily="Georgia, serif" fontSize="26">
                  C
                </text>
              </svg>
            </div>

            <span className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#3D9A92] mb-3">
              Autonomous Negotiation Council
            </span>
            <h2 className="font-serif font-normal text-4xl xl:text-5xl text-[#F2EFE8] leading-[1.04] tracking-[-0.01em]">
              Seven Minds. <em className="italic text-[#D9B987] font-normal">One Verified Deal.</em>
            </h2>
            <p className="text-[#A8B1B7] text-sm leading-relaxed mt-4">
              Every counteroffer passes through untrusted-input isolation, seven-agent deliberation,
              exact Decimal.js policy verification, and single-use quote binding.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#D2B687] font-mono text-[11px]">
                <ShieldCheck size={14} aria-hidden="true" /> KAVACH Guard
              </div>
              <p className="text-[#A8B1B7]">Untrusted prompt & override isolation</p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#3D9A92] font-mono text-[11px]">
                <Layers size={14} aria-hidden="true" /> Pricing Kernel
              </div>
              <p className="text-[#A8B1B7]">Deterministic floor & margin checks</p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#F2EFE8] font-mono text-[11px]">
                <Lock size={14} aria-hidden="true" /> Token Binding
              </div>
              <p className="text-[#A8B1B7]">Single-use verifiable offer tokens</p>
            </div>
          </div>
        </div>

        {/* Right: Sign-In Form */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-[#0B151D]">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full max-w-md"
          >
            <div className="mb-6 flex items-center justify-between">
              <Link href="/" className="text-xs font-mono text-[#D2B687] hover:text-[#E1C89D]">
                ← Back to Overview
              </Link>
              <span className="lg:hidden font-sans tracking-[0.3em] text-xs text-[#F2EFE8]">CHANAKYA</span>
            </div>

            <h1 className="text-3xl font-bold text-[#F2EFE8] mb-2 font-serif font-normal tracking-tight">
              Operator Sign In
            </h1>
            <p className="text-[#A8B1B7] text-sm mb-6">
              Access your autonomous negotiation workspace, audit ledger, and policy kernel.
            </p>

            {/* Server-issued Prototype Demo session without client password embedding */}
            <div className="mb-6 p-4 rounded-xl bg-[#3D9A92]/8 border border-[#3D9A92]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[#3D9A92] text-[11px] font-mono uppercase tracking-wider font-semibold mb-1">
                  Prototype Demo Workspace (Sandbox Only)
                </p>
                <p className="text-[#CBD2D5] text-xs leading-relaxed">
                  Issue a signed HTTP-only sandbox session via server route without client password storage.
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleDemoSignIn}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3D9A92]/20 text-[#3D9A92] hover:bg-[#3D9A92]/30 disabled:opacity-50 text-xs font-semibold transition-colors"
              >
                <Sparkles size={13} aria-hidden="true" /> Enter Sandbox Demo
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {error && (
                <div
                  id="signin-error"
                  role="alert"
                  className="flex items-center gap-2 p-3 rounded-lg bg-[#D9666B]/12 border border-[#D9666B]/30 text-[#D9666B] text-sm"
                >
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-[#CBD2D5] mb-1.5">
                  Operator email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'signin-error' : undefined}
                  className="w-full px-4 py-3 rounded-xl bg-[#070E14] border border-white/15 text-[#F2EFE8] placeholder:text-[#A8B1B7]/45 focus:border-[#D2B687] outline-none transition-all text-base sm:text-sm min-h-12"
                  placeholder="operator@organization.com"
                  required
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-[#CBD2D5] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    autoComplete="current-password"
                    aria-invalid={Boolean(error)}
                    className="w-full px-4 py-3 rounded-xl bg-[#070E14] border border-white/15 text-[#F2EFE8] placeholder:text-[#A8B1B7]/45 focus:border-[#D2B687] outline-none transition-all text-base sm:text-sm pr-12 min-h-12"
                    placeholder="Enter password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 text-[#A8B1B7] hover:text-[#F2EFE8] transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-white/25 bg-[#070E14] accent-[#D2B687]"
                  />
                  <span className="text-sm text-[#A8B1B7]">Remember session</span>
                </label>
                <Link href="/forgot-password" className="text-sm text-[#D2B687] hover:text-[#E1C89D] transition-colors">
                  Reset password
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl btn-champagne font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 min-h-12"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-[#0B141B]/30 border-t-[#0B141B] rounded-full animate-spin" />
                ) : (
                  <>
                    Enter Workspace <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-[#A8B1B7]">
              New local prototype operator?{' '}
              <Link href="/signup" className="text-[#D2B687] hover:text-[#E1C89D] transition-colors font-medium">
                Create isolated demo account
              </Link>
            </p>
          </motion.div>
        </div>
      </div>
    </PublicGuard>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#060F14]" />}>
      <SignInFormInner />
    </Suspense>
  );
}
