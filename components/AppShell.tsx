'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Package, FileText, Sparkles, History,
  Settings, Users, LogOut, Menu, X,
} from 'lucide-react';
import clsx from 'clsx';
import Logo from './Logo';

const NAV_MAIN = [
  { href: '/dashboard',          label: 'Dashboard',     icon: LayoutDashboard },
  { href: '/inventory',          label: 'Inventory',     icon: Package },
  { href: '/suggest',            label: 'AI Suggest',    icon: Sparkles,    isAi: true },
  { href: '/quotation',          label: 'New Quotation', icon: FileText },
  { href: '/quotation/history',  label: 'History',       icon: History },
];

const NAV_ADMIN = [
  { href: '/settings',     label: 'Settings', icon: Settings },
  { href: '/admin/users',  label: 'Users',    icon: Users },
];

const BARE_ROUTES = ['/login', '/signup'];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  // Mobile hamburger drawer — phones have no sidebar, so this is the only way
  // to reach Settings / Inventory / History / Users on a small screen.
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the drawer automatically after navigating
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  // Global keyboard shortcut: Shift+N → New Quotation
  // Doesn't fire while typing in an input/textarea/select (avoids blocking normal typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Skip if user is typing in a form field
      const target = e.target as HTMLElement;
      const isTyping = target && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      );
      if (isTyping) return;
      // Skip if any modifier other than Shift (avoid conflicts with browser/OS shortcuts)
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Shift+N → new quotation
      // If we're already on a quote page, let the QuotationBuilder handle it
      // (so it can confirm before discarding unsaved changes).
      // Otherwise, hard-navigate to a fresh /quotation page.
      if (e.shiftKey && (e.key === 'N' || e.key === 'n')) {
        e.preventDefault();
        const onQuotePage = pathname === '/quotation' || pathname.startsWith('/quotation/');
        if (onQuotePage) {
          // Dispatch a custom event; QuotationBuilder listens for it.
          window.dispatchEvent(new CustomEvent('dc:new-quote-shortcut'));
        } else {
          router.push('/quotation');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);
  const isBare = BARE_ROUTES.some((r) => pathname.startsWith(r));

  // Shared sign-out: remove this device's push subscription BEFORE signing out,
  // so the next user on this device doesn't inherit push notifications.
  const signOut = async () => {
    try {
      const { unsubscribe } = await import('@/lib/push');
      await unsubscribe();
    } catch { /* best-effort — don't block sign-out */ }
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/auth/signout';
    document.body.appendChild(form);
    form.submit();
  };

  if (isBare) {
    return <main className="min-h-screen">{children}</main>;
  }

  return (
    <div className="min-h-screen flex">
      {/* SIDEBAR */}
      <aside className="hidden md:flex w-64 flex-col flex-shrink-0 surface-sidebar relative">
        {/* Logo block */}
        <div className="px-5 py-5 border-b border-line-subtle/60">
          <Logo size={36} showWordmark showSubtitle />
        </div>

        {/* Main nav */}
        <nav className="flex-1 px-3 py-5 overflow-y-auto">
          <div className="section-heading px-3 mb-2.5">Workspace</div>
          <div className="space-y-1">
            {NAV_MAIN.map((item) => (
              <NavItem
                key={item.href}
                href={item.href}
                label={item.label}
                Icon={item.icon}
                isAi={item.isAi}
                active={pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'))}
              />
            ))}
          </div>

          <div className="section-heading px-3 mb-2.5 mt-7">Admin</div>
          <div className="space-y-1">
            {NAV_ADMIN.map((item) => (
              <NavItem
                key={item.href}
                href={item.href}
                label={item.label}
                Icon={item.icon}
                active={pathname === item.href || pathname.startsWith(item.href + '/')}
              />
            ))}
          </div>
        </nav>

        {/* Footer */}
        <div className="px-3 py-3 border-t border-line-subtle/60">
          <button
            type="button"
            onClick={signOut}
            className="group w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-ink-muted hover:bg-white/60 hover:text-ink transition-spring"
          >
            <LogOut className="h-4 w-4 text-ink-dim group-hover:text-ink-muted" />
            <span className="font-medium">Sign out</span>
          </button>
        </div>
      </aside>

      {/* MOBILE TOPBAR */}
      <div className="md:hidden fixed top-0 inset-x-0 z-40 surface-sidebar px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="p-2 -ml-2 text-ink-muted hover:text-ink rounded-lg hover:bg-white/60 transition-colors"
            title="Menu"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Logo size={28} showWordmark={false} />
        </div>
        <span className="text-sm font-bold text-gradient tracking-tight">DEEP COMPUTERS</span>
        <button
          type="button"
          onClick={signOut}
          className="p-2 text-ink-muted hover:text-ink rounded-lg hover:bg-white/60 transition-colors"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      {/* MAIN */}
      <main className="flex-1 min-w-0 md:pt-0 pt-14">
        {children}
      </main>

      {/* MOBILE NAV DRAWER — same items as the desktop sidebar */}
      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-2xl flex flex-col">
            <div className="px-4 py-4 border-b border-line-subtle flex items-center justify-between">
              <Logo size={30} showWordmark />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-2 text-ink-muted hover:text-ink rounded-lg hover:bg-canvas-subtle"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">
              <div className="section-heading px-3 mb-2.5">Workspace</div>
              <div className="space-y-1">
                {NAV_MAIN.map((item) => (
                  <MobileNavItem
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    Icon={item.icon}
                    active={pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'))}
                  />
                ))}
              </div>
              <div className="section-heading px-3 mb-2.5 mt-6">Admin</div>
              <div className="space-y-1">
                {NAV_ADMIN.map((item) => (
                  <MobileNavItem
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    Icon={item.icon}
                    active={pathname === item.href || pathname.startsWith(item.href + '/')}
                  />
                ))}
              </div>
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}

function MobileNavItem({
  href, label, Icon, active,
}: {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={clsx(
        'flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors',
        active ? 'bg-white text-ink font-semibold shadow-card' : 'text-ink-muted hover:bg-canvas-subtle hover:text-ink',
      )}
    >
      <Icon className={clsx('h-4 w-4 flex-shrink-0', active ? 'text-dc-blue' : 'text-ink-dim')} />
      <span className="flex-1">{label}</span>
    </Link>
  );
}

function NavItem({
  href, label, Icon, active, isAi,
}: {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  isAi?: boolean;
}) {
  return (
    <Link
      href={href}
      className={clsx(
        'group relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-spring',
        active
          ? 'bg-white text-ink font-semibold shadow-card'
          : 'text-ink-muted hover:bg-white/60 hover:text-ink',
      )}
    >
      {/* Active gradient bar */}
      {active && (
        <span
          className="absolute -left-0.5 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-full bg-gradient-brand shadow-glow-brand"
          aria-hidden
        />
      )}
      <Icon className={clsx(
        'h-4 w-4 flex-shrink-0 transition-colors',
        active
          ? (isAi ? 'text-dc-blue' : 'text-ink')
          : 'text-ink-dim group-hover:text-ink-muted',
      )} />
      <span className={clsx('flex-1', isAi && active && 'text-gradient-ai')}>{label}</span>
      {isAi && !active && (
        <span className="h-1.5 w-1.5 rounded-full bg-gradient-ai animate-pulse-glow" />
      )}
    </Link>
  );
}
