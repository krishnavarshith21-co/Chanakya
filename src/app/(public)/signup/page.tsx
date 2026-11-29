'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/context';
import { PublicGuard } from '@/components/layout/AuthGuard';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ArrowRight, AlertCircle, Check } from 'lucide-react';

const MiniCore = dynamic(() => import('@/components/three/MiniCore'), { ssr: false });

export default function SignUpPage() {
  const { signUp } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const passwordChecks = [
    { label: 'At least 8 characters', valid: password.length >= 8 },
    { label: 'Contains uppercase letter', valid: /[A-Z]/.test(password) },
    { label: 'Contains number', valid: /[0-9]/.test(password) },
    { label: 'Passwords match', valid: password.length > 0 && password === confirmPassword },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) { setError('Full name is required.'); return; }
    if (!email.trim()) { setError('Email is required.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    if (!acceptTerms) { setError('Please accept the prototype terms acknowledgement.'); return; }

    setLoading(true);
    try {
      const result = await signUp(fullName, email, password);
      if (result.success) {
        router.replace('/app');
      } else {
        setError(result.error || 'Account creation failed.');
      }
    } catch {
      setError('An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicGuard>
      <div className="min-h-screen bg-obsidian flex">
        {/* Left: 3D Visual */}
        <div
          className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col items-center justify-center p-12"
          style={{ background: 'linear-gradient(135deg, #0D1724 0%, #152536 55%, #070C14 100%)' }}
        >
          <div className="w-72 h-72 relative z-10">
            <MiniCore className="w-full h-full" />
          </div>
          <div className="relative z-10 text-center max-w-md mt-4">
            <h2 className="text-4xl font-bold text-ivory mb-3 font-display">CHANAKYA</h2>
            <p className="text-gradient-gold text-xl font-semibold mb-4">Join the Negotiation Council</p>
            <p className="text-slate text-sm leading-relaxed">
              Create your workspace operator account to orchestrate seven-agent commerce negotiations.
            </p>
          </div>
          <div className="absolute inset-0 opacity-15 pointer-events-none">
            <div className="absolute top-20 left-20 w-96 h-96 rounded-full bg-teal/25 blur-[100px]" />
            <div className="absolute bottom-20 right-20 w-72 h-72 rounded-full bg-gold/25 blur-[80px]" />
          </div>
        </div>

        {/* Right: Form */}
        <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="w-full max-w-md"
          >
            <div className="mb-6">
              <Link href="/" className="text-xs font-mono text-gold hover:text-gold-light">
                ← Back to CHANAKYA
              </Link>
            </div>
            <h1 className="text-3xl font-bold text-ivory mb-2 font-display">Create account</h1>
            <p className="text-slate text-sm mb-6">Prototype operator registration (demo session)</p>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 p-3 rounded-lg bg-critical/10 border border-critical/25 text-critical text-sm"
                >
                  <AlertCircle size={16} /> <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="fullName" className="block text-sm font-medium text-silver mb-2">
                  Full name
                </label>
                <input
                  id="fullName"
                  name="name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  className="w-full px-4 py-3 rounded-xl bg-midnight border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none transition-all text-base sm:text-sm min-h-12"
                  placeholder="Your full name"
                  required
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-silver mb-2">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full px-4 py-3 rounded-xl bg-midnight border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none transition-all text-base sm:text-sm min-h-12"
                  placeholder="your@email.com"
                  required
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-silver mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    aria-describedby="password-rules"
                    className="w-full px-4 py-3 rounded-xl bg-midnight border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none transition-all text-base sm:text-sm pr-12 min-h-12"
                    placeholder="Minimum 8 characters"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 text-slate hover:text-ivory transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-silver mb-2">
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full px-4 py-3 rounded-xl bg-midnight border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none transition-all text-base sm:text-sm min-h-12"
                  placeholder="Confirm your password"
                  required
                />
              </div>

              <div id="password-rules" className="space-y-1">
                {passwordChecks.map((check) => (
                  <div key={check.label} className="flex items-center gap-2 text-xs">
                    <Check size={12} className={check.valid ? 'text-verified' : 'text-slate/35'} />
                    <span className={check.valid ? 'text-verified' : 'text-slate/65'}>{check.label}</span>
                  </div>
                ))}
              </div>

              <label className="flex items-start gap-3 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-white/20 bg-midnight accent-gold"
                />
                <span className="text-sm text-slate">
                  I acknowledge this is a synthetic prototype environment with demo data policies.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-gold to-gold-light text-obsidian font-semibold text-sm hover:shadow-lg hover:shadow-gold/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 min-h-12"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-obsidian/30 border-t-obsidian rounded-full animate-spin" />
                ) : (
                  <>Create Account <ArrowRight size={16} /></>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate">
              Already have an account?{' '}
              <Link href="/signin" className="text-gold hover:text-gold-light transition-colors font-medium">
                Sign in
              </Link>
            </p>
          </motion.div>
        </div>
      </div>
    </PublicGuard>
  );
}
