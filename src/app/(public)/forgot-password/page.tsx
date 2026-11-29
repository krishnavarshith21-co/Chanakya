'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PublicGuard } from '@/components/layout/AuthGuard';
import { motion } from 'framer-motion';
import { ArrowLeft, Mail, AlertCircle, CheckCircle } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setSent(true);
  };

  return (
    <PublicGuard>
      <div className="min-h-screen bg-obsidian flex items-center justify-center p-6">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md liquid-glass rounded-2xl p-8">
          <Link href="/signin" className="inline-flex items-center gap-2 text-sm text-slate hover:text-ivory transition-colors mb-8">
            <ArrowLeft size={16} /> Back to sign in
          </Link>

          {!sent ? (
            <>
              <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center mb-5">
                <Mail size={22} className="text-gold" />
              </div>
              <h1 className="text-2xl font-bold text-ivory mb-2 font-display">Reset password</h1>
              <p className="text-slate text-sm mb-6">
                Enter your email to simulate a password recovery request in prototype demo mode.
              </p>

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {error && (
                  <div role="alert" className="flex items-center gap-2 p-3 rounded-lg bg-critical/10 border border-critical/20 text-critical text-sm">
                    <AlertCircle size={16} /> {error}
                  </div>
                )}
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-silver mb-2">Email address</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="username"
                    className="w-full px-4 py-3 rounded-xl bg-midnight border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none text-base sm:text-sm min-h-12"
                    placeholder="demo@chanakya.ai"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-gold to-gold-light text-obsidian font-semibold text-sm hover:shadow-lg hover:shadow-gold/20 transition-all min-h-12"
                >
                  Send Reset Instructions
                </button>
              </form>
            </>
          ) : (
            <div className="text-center">
              <div className="w-14 h-14 rounded-xl bg-verified/10 flex items-center justify-center mb-5 mx-auto">
                <CheckCircle size={24} className="text-verified" />
              </div>
              <h1 className="text-2xl font-bold text-ivory mb-2 font-display">Recovery simulated</h1>
              <p className="text-slate text-sm mb-4">
                If <span className="text-ivory">{email}</span> exists in a production deployment, reset instructions would be dispatched.
              </p>
              <p className="text-xs text-teal mb-7 font-mono">
                Prototype Demo Mode — return to Sign In and use Enter Sandbox Demo.
              </p>
              <Link
                href="/signin"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gold/10 text-gold hover:bg-gold/20 transition-colors text-sm font-medium"
              >
                <ArrowLeft size={16} /> Return to Sign In
              </Link>
            </div>
          )}
        </motion.div>
      </div>
    </PublicGuard>
  );
}
