import React from 'react';
import Link from 'next/link';

const NAV_GROUPS = [
  {
    title: 'Product',
    links: [
      { label: 'Capabilities', href: '/features' },
      { label: 'Architecture', href: '/architecture' },
      { label: 'Security Model', href: '/security' },
    ],
  },
  {
    title: 'Workspace',
    links: [
      { label: 'Command Center', href: '/app' },
      { label: 'Simulation Lab', href: '/app/simulation' },
      { label: 'Audit Trail', href: '/app/audit' },
    ],
  },
  {
    title: 'Access',
    links: [
      { label: 'Sign In', href: '/signin' },
      { label: 'Create Account', href: '/signup' },
      { label: 'Reset Password', href: '/forgot-password' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="relative border-t border-white/10 bg-[#070E14]">
      <div className="max-w-[1680px] mx-auto px-[clamp(24px,5vw,96px)] py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-md bg-gradient-to-b from-[#D2B687] to-[#B69C72] flex items-center justify-center">
                <span className="text-[#0B141B] font-display font-extrabold text-xs">C</span>
              </div>
              <span className="font-body font-medium text-sm text-[#F2EFE8] tracking-[0.22em]">
                CHANAKYA
              </span>
            </Link>
            <p className="text-xs text-[#A8B0B4] leading-relaxed max-w-[240px]">
              The Autonomous Negotiation Council. Seven Minds. One Verified Deal.
            </p>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#B69C72]/30 bg-[#B69C72]/5 text-[#D2B687] text-[10px] font-mono tracking-widest uppercase">
              Prototype · Synthetic Demo Data
            </span>
          </div>

          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <h4 className="font-display font-semibold text-xs text-[#B69C72] tracking-[0.2em] uppercase mb-4">
                {group.title}
              </h4>
              <ul className="space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-[#A8B0B4] hover:text-[#F2EFE8] transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11px] text-[#A8B0B4]/75 font-mono">
            © 2026 CHANAKYA. Prototype demonstration platform.
          </p>
          <p className="text-[11px] text-[#A8B0B4]/60 font-mono">
            Seven Agents · Action Control Plane · Independent Verifier
          </p>
        </div>
      </div>
    </footer>
  );
}
