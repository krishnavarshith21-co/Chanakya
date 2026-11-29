'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/context';
import { store } from '@/lib/store';
import { ensureDemoWorkspaceSeeded } from '@/lib/store/demo-seed';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, PlusCircle, MessageSquare, Users, FlaskConical,
  Package, FileText, Shield, ClipboardList, BarChart3, Settings,
  ChevronLeft, ChevronRight, LogOut, Bell, Search, Menu, X, ShieldAlert, CheckCircle2
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/app', label: 'Overview', icon: LayoutDashboard },
  { href: '/app/requests/new', label: 'New Request', icon: PlusCircle },
  { href: '/app/negotiations', label: 'Negotiations', icon: MessageSquare },
  { href: '/app/agent-council', label: 'Agent Council', icon: Users },
  { href: '/app/simulation', label: 'Simulation Lab', icon: FlaskConical },
  { href: '/app/catalog', label: 'Product Catalog', icon: Package },
  { href: '/app/policies', label: 'Policies', icon: FileText },
  { href: '/app/security', label: 'Security Center', icon: Shield },
  { href: '/app/audit', label: 'Audit Trail', icon: ClipboardList },
  { href: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/app/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (user?.id) {
      ensureDemoWorkspaceSeeded(user.id);
    }
  }, [user?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchDialogRef.current?.showModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pageTitle =
    NAV_ITEMS.find((item) => {
      if (item.href === '/app' && pathname === '/app') return true;
      if (item.href !== '/app' && pathname.startsWith(item.href)) return true;
      return false;
    })?.label || 'Negotiation Session';

  const notifications = store.getSecurityEvents().slice(0, 5);
  const unreadAlerts = notifications.filter((n) => n.blocked).length;

  const q = searchQuery.trim().toLowerCase();
  const matchedNav = NAV_ITEMS.filter((i) => !q || i.label.toLowerCase().includes(q));
  const matchedNegotiations = user
    ? store.getNegotiations(user.id).filter((n) => !q || n.title.toLowerCase().includes(q)).slice(0, 4)
    : [];
  const matchedProducts = store
    .getProducts()
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
    .slice(0, 4);

  const navigateFromSearch = (href: string) => {
    searchDialogRef.current?.close();
    setSearchQuery('');
    router.push(href);
  };

  return (
    <div className="min-h-screen bg-obsidian flex">
      <a
        href="#app-main-content"
        className="visually-hidden px-4 py-2 bg-gold text-obsidian font-semibold rounded-lg fixed top-3 left-3 z-50"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary Sidebar"
        className={`app-sidebar hidden lg:flex flex-col fixed left-0 top-0 h-full z-40 transition-all duration-300 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-white/5">
          {!collapsed ? (
            <Link href="/app" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold to-gold-light flex items-center justify-center">
                <span className="text-[#060F14] font-bold text-sm font-display">C</span>
              </div>
              <div>
                <span className="block text-ivory font-semibold text-base leading-none font-display">
                  CHANAKYA
                </span>
                <span className="block text-[10px] font-mono text-teal mt-0.5">
                  Demo Workspace
                </span>
              </div>
            </Link>
          ) : (
            <Link
              href="/app"
              aria-label="CHANAKYA Overview"
              className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold to-gold-light flex items-center justify-center mx-auto"
            >
              <span className="text-obsidian font-bold text-sm font-display">C</span>
            </Link>
          )}
        </div>

        <nav aria-label="Workspace" className="flex-1 py-4 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 mx-3 px-3 py-2.5 rounded-lg mb-0.5 transition-all duration-200 group relative ${
                  isActive
                    ? 'bg-gold/12 text-gold font-medium'
                    : 'text-slate hover:text-ivory hover:bg-white/5'
                }`}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-gold rounded-r-full" />
                )}
                <Icon size={18} className={isActive ? 'text-gold' : 'text-slate group-hover:text-ivory'} />
                {!collapsed && <span className="text-sm">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="mx-3 mb-4 px-3 py-2 rounded-lg text-slate hover:text-ivory hover:bg-white/5 transition-colors flex items-center gap-2"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          {!collapsed && <span className="text-sm">Collapse</span>}
        </button>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 z-40 lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 26, stiffness: 220 }}
              className="app-sidebar fixed left-0 top-0 h-full w-[280px] z-50 lg:hidden flex flex-col"
            >
              <div className="h-16 flex items-center justify-between px-5 border-b border-white/5">
                <Link href="/app" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold to-gold-light flex items-center justify-center">
                    <span className="text-[#060F14] font-bold text-sm">C</span>
                  </div>
                  <span className="text-ivory font-semibold text-lg font-display">CHANAKYA</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="text-slate hover:text-ivory p-1.5"
                >
                  <X size={20} />
                </button>
              </div>
              <nav aria-label="Mobile Workspace" className="flex-1 py-4 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const isActive = item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 mx-3 px-3 py-2.5 rounded-lg mb-0.5 transition-all ${
                        isActive ? 'bg-gold/12 text-gold font-medium' : 'text-slate hover:text-ivory hover:bg-white/5'
                      }`}
                    >
                      <Icon size={18} />
                      <span className="text-sm">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-h-screen min-w-0 transition-all duration-300 ${
          collapsed ? 'lg:ml-[72px]' : 'lg:ml-[260px]'
        }`}
      >
        {/* Top Bar */}
        <header className="h-16 flex items-center justify-between px-4 lg:px-6 border-b border-white/10 bg-obsidian/85 backdrop-blur-xl sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden text-slate hover:text-ivory p-1.5 rounded-lg"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={22} />
            </button>
            <span className="text-base sm:text-lg font-semibold text-ivory font-display truncate">
              {pageTitle}
            </span>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-teal/10 border border-teal/25 text-teal text-[10px] font-mono uppercase">
              Demo Mode
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => searchDialogRef.current?.showModal()}
              aria-label="Open global search"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 text-slate hover:text-ivory text-sm transition-colors border border-white/5"
            >
              <Search size={14} />
              <span className="hidden md:inline">Search workspace...</span>
              <kbd className="hidden md:inline text-[10px] font-mono text-slate/70 ml-2 px-1.5 py-0.5 rounded bg-obsidian/60">
                ⌘K
              </kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-expanded={notifOpen}
                aria-label="Notifications"
                className="relative p-2 rounded-lg text-slate hover:text-ivory hover:bg-white/5 transition-colors"
              >
                <Bell size={18} />
                {unreadAlerts > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-critical" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 liquid-glass-strong rounded-xl p-4 shadow-2xl z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                    <span className="text-xs font-mono text-gold uppercase">Security & Event Feed</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Close notifications"
                      className="text-slate hover:text-ivory"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate py-4 text-center">No recent security alerts.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.map((evt) => (
                        <Link
                          key={evt.id}
                          href="/app/security"
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-white/5 transition-colors"
                        >
                          {evt.blocked ? (
                            <ShieldAlert size={14} className="text-critical mt-0.5 shrink-0" />
                          ) : (
                            <CheckCircle2 size={14} className="text-teal mt-0.5 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs text-ivory line-clamp-2">{evt.description}</p>
                            <p className="text-[10px] font-mono text-slate mt-0.5">
                              {evt.agent} · {evt.severity.toUpperCase()}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-white/10">
              <Link
                href="/app/settings"
                className="flex items-center gap-2 hover:opacity-90 transition-opacity"
                title="Profile & Settings"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gold/35 to-teal/35 border border-gold/30 flex items-center justify-center text-ivory text-sm font-semibold">
                  {user?.fullName?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className="hidden md:block text-sm text-ivory font-medium">
                  {user?.fullName || 'Operator'}
                </span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="p-2 rounded-lg text-slate hover:text-critical hover:bg-critical/10 transition-colors"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </header>

        <main id="app-main-content" tabIndex={-1} className="flex-1 p-4 lg:p-6 min-w-0">
          {children}
        </main>
      </div>

      {/* Global Search Native Modal */}
      <dialog
        ref={searchDialogRef}
        aria-labelledby="global-search-title"
        className="m-auto w-[92vw] max-w-xl rounded-2xl bg-midnight border border-gold/25 text-ivory p-0 shadow-2xl"
      >
        <div className="p-4 border-b border-white/10 flex items-center gap-3">
          <Search size={18} className="text-gold shrink-0" />
          <label htmlFor="global-search-input" id="global-search-title" className="sr-only">
            Search CHANAKYA workspace
          </label>
          <input
            id="global-search-input"
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search pages, negotiations, catalog SKUs..."
            className="flex-1 bg-transparent text-ivory placeholder:text-slate outline-none text-sm"
          />
          <form method="dialog">
            <button
              type="submit"
              aria-label="Close search"
              className="p-1.5 rounded-lg text-slate hover:text-ivory"
            >
              <X size={16} />
            </button>
          </form>
        </div>
        <div className="p-4 max-h-96 overflow-y-auto space-y-4">
          {matchedNegotiations.length > 0 && (
            <div>
              <p className="text-[10px] font-mono text-gold uppercase tracking-wider mb-1.5">
                Negotiations
              </p>
              <div className="space-y-1">
                {matchedNegotiations.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => navigateFromSearch(`/app/negotiations/${n.id}`)}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 flex items-center justify-between text-sm"
                  >
                    <span className="text-ivory truncate">{n.title}</span>
                    <span className="text-xs font-mono text-teal capitalize">{n.status}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedProducts.length > 0 && (
            <div>
              <p className="text-[10px] font-mono text-teal uppercase tracking-wider mb-1.5">
                Catalog SKUs
              </p>
              <div className="space-y-1">
                {matchedProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigateFromSearch(`/app/requests/new?product=${p.id}`)}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 flex items-center justify-between text-sm"
                  >
                    <span className="text-ivory truncate">{p.name}</span>
                    <span className="text-xs font-mono text-gold">${p.listPrice.toLocaleString()}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-[10px] font-mono text-slate uppercase tracking-wider mb-1.5">
              Navigation
            </p>
            <div className="grid grid-cols-2 gap-1">
              {matchedNav.map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigateFromSearch(item.href)}
                  className="text-left px-3 py-2 rounded-lg hover:bg-white/5 text-xs text-silver hover:text-ivory"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
