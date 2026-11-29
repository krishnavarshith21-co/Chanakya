'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/auth/context';

const PUBLIC_LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/features', label: 'Capabilities' },
  { href: '/architecture', label: 'Architecture' },
  { href: '/security', label: 'Security' },
];

function BrandCrest() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M20 6V4H5L3 6V20H20V17"
        stroke="url(#chanakya-gold-crest)"
        strokeWidth="1.9"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <defs>
        <linearGradient id="chanakya-gold-crest" x1="4.5" y1="4.5" x2="17.5" y2="19.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E6CC9D" />
          <stop offset="1" stopColor="#C9A775" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function PublicNavInner() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const primaryHref = isAuthenticated ? '/app' : '/signin';

  return (
    <header
      className={`council-nav fixed top-0 inset-x-0 z-50 transition-colors duration-300 ${
        scrolled
          ? 'bg-[#0B141B]/86 backdrop-blur-xl border-b border-white/[0.08]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="w-full px-[clamp(24px,4.55vw,88px)] min-h-[84px] flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-3 shrink-0 group min-h-[40px]">
          <BrandCrest />
          <span className="font-body font-medium text-[#F2EFE8] tracking-[0.44em] text-[18px] group-hover:text-[#D2B687] transition-colors">
            CHANAKYA
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center">
          <ul className="hidden lg:flex flex-wrap items-center gap-8 lg:gap-[52px]">
            {PUBLIC_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative inline-flex items-center min-h-[40px] text-[14px] lg:text-[15px] font-normal tracking-[0.015em] transition-colors ${
                      active
                        ? 'text-[#D9B987]'
                        : 'text-[#F2EFE8] hover:text-[#D9B987]'
                    }`}
                  >
                    <span className="relative py-1">
                      {item.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C9A775] rounded-full"
                        />
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-site-menu"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#CBD2D5] hover:text-[#F2EFE8] hover:bg-white/5"
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>

          {open && (
            <div
              id="mobile-site-menu"
              className="lg:hidden fixed inset-x-6 top-[78px] liquid-glass-strong rounded-2xl p-4 space-y-2 z-50"
            >
              <ul className="space-y-1">
                {PUBLIC_LINKS.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center min-h-[44px] px-3.5 py-2.5 rounded-xl text-[15px] ${
                          active
                            ? 'bg-[#B69C72]/15 text-[#D2B687] font-medium'
                            : 'text-[#CBD2D5] hover:text-[#F2EFE8]'
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="pt-3 mt-2 border-t border-white/10 flex flex-col gap-2">
                {!isAuthenticated && (
                  <Link
                    href="/signin"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-center min-h-[44px] rounded-xl border border-white/15 text-[#F2EFE8] text-[15px]"
                  >
                    Sign In
                  </Link>
                )}
                <Link
                  href={primaryHref}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center min-h-[44px] rounded-xl btn-champagne font-medium text-[15px]"
                >
                  {isAuthenticated ? 'Open Dashboard →' : 'Enter CHANAKYA →'}
                </Link>
              </div>
            </div>
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-10 shrink-0">
          {!isAuthenticated ? (
            <Link
              href="/signin"
              className="inline-flex items-center min-h-[40px] text-[14px] lg:text-[15px] font-normal text-[#F2EFE8] hover:text-[#D9B987] transition-colors"
            >
              Sign In
            </Link>
          ) : (
            <Link
              href="/app"
              className="inline-flex items-center min-h-[40px] text-[14px] lg:text-[15px] font-normal text-[#3D9A92] hover:text-[#F2EFE8] transition-colors"
            >
              Workspace
            </Link>
          )}
          <Link
            href={primaryHref}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-[9px] btn-champagne font-body font-medium text-[14px] tracking-[0.01em]"
          >
            {isAuthenticated ? 'Enter Dashboard' : 'Enter CHANAKYA'}{' '}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}

export default function PublicNav() {
  return (
    <Suspense fallback={<div className="min-h-[76px]" />}>
      <PublicNavInner />
    </Suspense>
  );
}
