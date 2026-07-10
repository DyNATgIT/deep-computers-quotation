'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Package, FileText, Sparkles, History,
  Settings, Users, LogOut,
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
            onClick={async () => {
              // Clean up push subscription for this device BEFORE signing out,
              // so the next user on this device doesn't inherit push notifications.
              try {
                const { unsubscribe } = await import('@/lib/push');
                await unsubscribe();
              } catch { /* best-effort — don't block sign-out */ }
              // Now hit the server sign-out route
              const form = document.createElement('form');
              form.method = 'POST';
              form.action = '/auth/signout';
              document.body.appendChild(form);
              form.submit();
            }}
            className="group w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-ink-muted hover:bg-white/60 hover:text-ink transition-spring"
          >
            <LogOut className="h-4 w-4 text-ink-dim group-hover:text-ink-muted" />
            <span className="font-medium">Sign out</span>
          </button>
        </div>
      </aside>

      {/* MOBILE TOPBAR */}
      <div className="md:hidden fixed top-0 inset-x-0 z-40 surface-sidebar px-4 py-3 flex items-center justify-between">
        <Logo size={28} showWordmark={false} />
        <span className="text-sm font-bold text-gradient tracking-tight">DEEP COMPUTERS</span>
        <form action="/auth/signout" method="post">
          <button className="p-2 text-ink-muted hover:text-ink rounded-lg hover:bg-white/60 transition-colors">
            <LogOut className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* MAIN */}
      <main className="flex-1 min-w-0 md:pt-0 pt-14">
        {children}
      </main>
    </div>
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
