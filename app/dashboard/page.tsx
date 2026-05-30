'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp, Package, FileText, AlertTriangle,
  ChevronRight, IndianRupee, ShoppingCart, Sparkles,
  ArrowUpRight, Clock,
} from 'lucide-react';
import { createClient } from '@/lib/supabase-browser';
import clsx from 'clsx';

interface DashStats {
  today_count: number;
  today_sold: number;
  today_revenue: number;
  month_revenue: number;
  open_drafts: number;
  pending_sent: number;
}

interface LowStockItem {
  id: string;
  item_name: string;
  category: string | null;
  quantity: number;
}

interface RecentQuote {
  id: string;
  quote_number: string;
  customer_name: string;
  status: string;
  grand_total: number;
  created_at: string;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashStats | null>(null);
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [recent, setRecent] = useState<RecentQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const supabase = createClient();
        const { data: s, error: sErr } = await supabase
          .from('v_dashboard_today').select('*').maybeSingle();
        if (sErr) throw new Error(sErr.message);
        setStats(s as DashStats);

        const { data: ls } = await supabase
          .from('inventory')
          .select('id, item_name, category, quantity')
          .gt('quantity', 0)
          .lte('quantity', 3)
          .order('quantity', { ascending: true })
          .limit(8);
        setLowStock((ls ?? []) as LowStockItem[]);

        const { data: r } = await supabase
          .from('quotations')
          .select('id, quote_number, customer_name, status, grand_total, created_at')
          .order('created_at', { ascending: false })
          .limit(6);
        setRecent((r ?? []) as RecentQuote[]);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const fmtINR = (n: number) =>
    '₹' + Number(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

  const today = new Date();

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* HEADER */}
      <header className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="badge-ai inline-flex mb-3">
            <Sparkles className="h-3 w-3" />
            Live Workspace
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-[-0.03em] text-ink leading-none">
            Good day,{' '}
            <span className="text-gradient">
              {getGreetingName()}
            </span>
          </h1>
          <p className="text-sm text-ink-muted mt-2.5 font-medium">
            {today.toLocaleDateString('en-IN', {
              weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
            })}
            <span className="mx-2 text-ink-faint">·</span>
            Here's how your shop is doing.
          </p>
        </div>
        <Link href="/quotation" className="btn-brand flex items-center gap-2 h-10 px-4">
          <FileText className="h-4 w-4" />
          New Quotation
        </Link>
      </header>

      {error && (
        <div className="card border-status-danger-border/80 bg-status-danger-bg/60 p-4 text-sm">
          <p className="text-status-danger font-medium">{error}</p>
          <p className="mt-1 text-xs text-ink-muted">
            If you see "relation v_dashboard_today does not exist" — run{' '}
            <code className="text-dc-blue font-mono px-1 py-0.5 rounded bg-dc-blue-soft">supabase/schema_day5.sql</code>.
          </p>
        </div>
      )}

      {/* KPI BENTO */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Today's Revenue"
          value={fmtINR(stats?.today_revenue ?? 0)}
          icon={<IndianRupee className="h-5 w-5" />}
          accent="success"
          highlight
        />
        <KpiCard
          label="Month Revenue"
          value={fmtINR(stats?.month_revenue ?? 0)}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="blue"
        />
        <KpiCard
          label="Today's Sales"
          value={`${stats?.today_sold ?? 0} / ${stats?.today_count ?? 0}`}
          subtitle="sold / created"
          icon={<ShoppingCart className="h-5 w-5" />}
          accent="purple"
        />
        <KpiCard
          label="Open Drafts"
          value={String(stats?.open_drafts ?? 0)}
          subtitle={`${stats?.pending_sent ?? 0} sent, awaiting reply`}
          icon={<FileText className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      {/* MAIN BENTO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* AI HERO CARD */}
        <div className="lg:col-span-1 card-gradient-border group">
          <div className="rounded-[15px] relative overflow-hidden p-6 bg-white/85 backdrop-blur-xl">
            {/* Floating gradient orb */}
            <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-gradient-brand-soft blur-2xl group-hover:scale-125 transition-transform duration-700" />
            <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-dc-blue-soft blur-2xl" />

            <div className="relative space-y-4">
              <div className="badge-ai inline-flex">
                <Sparkles className="h-3 w-3 animate-pulse" />
                AI Powered
              </div>

              <h3 className="text-xl font-bold text-ink tracking-tight">
                Build a quote in <span className="text-gradient-ai">seconds</span>
              </h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                Pick a customer profile + budget. Gemini crafts a complete configuration from your live stock — instantly.
              </p>

              <Link href="/quotation" className="btn-ai mt-2 inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Start with AI
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* LOW STOCK */}
        <div className="card overflow-hidden p-0 card-hover-lift">
          <header className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
            <h3 className="font-semibold flex items-center gap-2 text-ink text-sm">
              <span className="w-7 h-7 rounded-lg bg-status-warning-bg flex items-center justify-center">
                <AlertTriangle className="h-3.5 w-3.5 text-status-warning" />
              </span>
              Low Stock
            </h3>
            <Link href="/inventory" className="text-xs text-dc-blue hover:text-dc-blue-glow flex items-center gap-1 font-semibold transition-colors">
              View all <ChevronRight className="h-3 w-3" />
            </Link>
          </header>
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="p-6 text-center text-ink-muted text-sm">Loading…</p>
            ) : lowStock.length === 0 ? (
              <div className="p-10 text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-status-success-bg flex items-center justify-center mb-2">
                  <Package className="h-5 w-5 text-status-success" />
                </div>
                <p className="text-sm text-ink-muted font-medium">All stock healthy 🎉</p>
              </div>
            ) : (
              <div className="divide-y divide-line-subtle">
                {lowStock.map((item) => (
                  <div key={item.id} className="px-5 py-3 flex items-center justify-between hover:bg-white/60 transition-colors group/row">
                    <div className="min-w-0">
                      <p className="text-sm text-ink truncate font-medium">{item.item_name}</p>
                      {item.category && (
                        <p className="text-[10px] uppercase tracking-[0.08em] text-ink-faint mt-0.5 font-semibold">
                          {item.category}
                        </p>
                      )}
                    </div>
                    <span className={clsx(
                      'text-xs font-bold tabular-nums px-2.5 py-1 rounded-full font-mono border ml-3 flex-shrink-0',
                      item.quantity === 1
                        ? 'bg-status-danger-bg text-status-danger border-status-danger-border'
                        : item.quantity <= 2
                        ? 'bg-status-warning-bg text-status-warning border-status-warning-border'
                        : 'bg-canvas-muted text-ink-muted border-line',
                    )}>
                      {item.quantity} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RECENT QUOTES */}
        <div className="card overflow-hidden p-0 card-hover-lift">
          <header className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
            <h3 className="font-semibold flex items-center gap-2 text-ink text-sm">
              <span className="w-7 h-7 rounded-lg bg-dc-blue-soft flex items-center justify-center">
                <Clock className="h-3.5 w-3.5 text-dc-blue" />
              </span>
              Recent Quotes
            </h3>
            <Link href="/quotation/history" className="text-xs text-dc-blue hover:text-dc-blue-glow flex items-center gap-1 font-semibold transition-colors">
              View all <ChevronRight className="h-3 w-3" />
            </Link>
          </header>
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="p-6 text-center text-ink-muted text-sm">Loading…</p>
            ) : recent.length === 0 ? (
              <p className="p-10 text-center text-sm text-ink-muted">No quotations yet</p>
            ) : (
              <div className="divide-y divide-line-subtle">
                {recent.map((q) => (
                  <Link
                    key={q.id}
                    href={`/quotation/${q.id}`}
                    className="px-5 py-3 flex items-center justify-between hover:bg-white/60 transition-colors group/row"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink truncate font-medium">{q.customer_name}</p>
                      <p className="text-[10px] font-mono text-ink-faint mt-0.5">{q.quote_number}</p>
                    </div>
                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      <span className={clsx('pill', `pill-${q.status}`)}>{q.status}</span>
                      <span className="text-sm tabular-nums font-mono font-semibold text-ink">{fmtINR(q.grand_total)}</span>
                      <ChevronRight className="h-4 w-4 text-ink-faint group-hover/row:text-ink-muted group-hover/row:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function getGreetingName() {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function KpiCard({
  label, value, subtitle, icon, accent, highlight,
}: {
  label: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent: 'success' | 'blue' | 'purple' | 'amber';
  highlight?: boolean;
}) {
  const accentStyles = {
    success: 'bg-status-success-bg text-status-success border-status-success-border',
    blue:    'bg-dc-blue-soft text-dc-blue border-dc-blue/15',
    purple:  'bg-dc-purple-soft text-dc-purple border-dc-purple/15',
    amber:   'bg-status-warning-bg text-status-warning border-status-warning-border',
  };
  const glowStyles = {
    success: 'group-hover:shadow-[0_0_40px_-8px_rgba(5,150,105,0.35)]',
    blue:    'group-hover:shadow-[0_0_40px_-8px_rgba(30,136,229,0.35)]',
    purple:  'group-hover:shadow-[0_0_40px_-8px_rgba(126,87,194,0.35)]',
    amber:   'group-hover:shadow-[0_0_40px_-8px_rgba(217,119,6,0.30)]',
  };

  return (
    <div className={clsx(
      'card card-hover-lift p-5 group relative overflow-hidden',
      glowStyles[accent],
    )}>
      {/* Subtle hover gradient */}
      <div className={clsx(
        'absolute -top-12 -right-12 w-32 h-32 rounded-full opacity-0 group-hover:opacity-30 blur-2xl transition-opacity duration-500',
        accent === 'success' && 'bg-status-success',
        accent === 'blue' && 'bg-dc-blue',
        accent === 'purple' && 'bg-dc-purple',
        accent === 'amber' && 'bg-status-warning',
      )} />

      <div className="relative">
        <div className="flex items-start justify-between mb-3">
          <span className="label">{label}</span>
          <div className={clsx(
            'h-9 w-9 rounded-xl flex items-center justify-center border flex-shrink-0 shadow-subtle',
            accentStyles[accent],
          )}>
            {icon}
          </div>
        </div>
        <p className={clsx(
          'font-bold tabular-nums tracking-[-0.02em] font-mono text-ink',
          highlight ? 'text-3xl md:text-4xl' : 'text-2xl md:text-3xl',
        )}>
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-ink-dim mt-1.5 font-medium">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
