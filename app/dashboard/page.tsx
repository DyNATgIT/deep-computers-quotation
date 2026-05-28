'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp, Package, FileText, AlertTriangle,
  Calendar, ChevronRight, IndianRupee, ShoppingCart,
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

        // Stats from the view
        const { data: s, error: sErr } = await supabase
          .from('v_dashboard_today')
          .select('*')
          .maybeSingle();
        if (sErr) throw new Error(sErr.message);
        setStats(s as DashStats);

        // Low stock: items with qty <= 3 (and > 0 — anything 0 is invisible to AI anyway)
        const { data: ls } = await supabase
          .from('inventory')
          .select('id, item_name, category, quantity')
          .gt('quantity', 0)
          .lte('quantity', 3)
          .order('quantity', { ascending: true })
          .limit(10);
        setLowStock((ls ?? []) as LowStockItem[]);

        // Last 5 quotations
        const { data: r } = await supabase
          .from('quotations')
          .select('id, quote_number, customer_name, status, grand_total, created_at')
          .order('created_at', { ascending: false })
          .limit(5);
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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
            })}
          </p>
        </div>
        <Link href="/quotation"
          className="rounded-lg bg-brand-accent px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 flex items-center gap-2">
          <FileText className="h-4 w-4" /> New Quotation
        </Link>
      </header>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          {error}
          <div className="mt-1 text-xs">
            If you see "relation v_dashboard_today does not exist" — run <code>supabase/schema_day5.sql</code>.
          </div>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat
          label="Today's Revenue"
          value={fmtINR(stats?.today_revenue ?? 0)}
          icon={<IndianRupee className="h-5 w-5" />}
          accent="emerald"
        />
        <Stat
          label="This Month"
          value={fmtINR(stats?.month_revenue ?? 0)}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="blue"
        />
        <Stat
          label="Today's Sales"
          value={`${stats?.today_sold ?? 0} / ${stats?.today_count ?? 0}`}
          subtitle="sold / created"
          icon={<ShoppingCart className="h-5 w-5" />}
          accent="amber"
        />
        <Stat
          label="Open Drafts"
          value={String(stats?.open_drafts ?? 0)}
          subtitle={`${stats?.pending_sent ?? 0} sent, awaiting reply`}
          icon={<FileText className="h-5 w-5" />}
          accent="slate"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Low stock alerts */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <header className="border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Low Stock Alerts
            </h2>
            <Link href="/inventory" className="text-xs text-brand-accent hover:underline">
              View all →
            </Link>
          </header>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="p-6 text-center text-slate-500 text-sm">Loading…</p>
            ) : lowStock.length === 0 ? (
              <p className="p-6 text-center text-slate-500 text-sm">
                <Package className="mx-auto h-8 w-8 text-emerald-400 mb-2" />
                All stock healthy 🎉
              </p>
            ) : (
              lowStock.map((item) => (
                <div key={item.id} className="px-4 py-2 flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-sm truncate">{item.item_name}</p>
                    {item.category && (
                      <p className="text-[10px] uppercase text-slate-400">{item.category}</p>
                    )}
                  </div>
                  <span className={clsx(
                    'text-sm font-bold tabular-nums px-2 py-0.5 rounded',
                    item.quantity === 1 ? 'bg-red-100 text-red-700'
                      : item.quantity <= 2 ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-700',
                  )}>
                    {item.quantity} left
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent quotations */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <header className="border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-600" /> Recent Quotations
            </h2>
            <Link href="/quotation/history" className="text-xs text-brand-accent hover:underline">
              View all →
            </Link>
          </header>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="p-6 text-center text-slate-500 text-sm">Loading…</p>
            ) : recent.length === 0 ? (
              <p className="p-6 text-center text-slate-500 text-sm">No quotations yet</p>
            ) : (
              recent.map((q) => (
                <Link href={`/quotation/${q.id}`} key={q.id}
                  className="px-4 py-2 flex items-center justify-between hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="text-sm truncate">{q.customer_name}</p>
                    <p className="text-[10px] uppercase text-slate-400 font-mono">{q.quote_number}</p>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <span className="text-sm tabular-nums">{fmtINR(q.grand_total)}</span>
                    <ChevronRight className="h-4 w-4 text-slate-300" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({
  label, value, subtitle, icon, accent,
}: {
  label: string; value: string; subtitle?: string;
  icon: React.ReactNode; accent: 'emerald' | 'blue' | 'amber' | 'slate';
}) {
  const colors = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    slate: 'bg-slate-50 text-slate-700 border-slate-200',
  };
  return (
    <div className={clsx('rounded-xl border p-4', colors[accent])}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs uppercase tracking-wide font-medium opacity-80">{label}</span>
        {icon}
      </div>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      {subtitle && <p className="text-[11px] opacity-70 mt-0.5">{subtitle}</p>}
    </div>
  );
}
