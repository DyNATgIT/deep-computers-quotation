'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Package } from 'lucide-react';
import { createClient } from '@/lib/supabase-browser';
import type { InventoryRow } from '@/types/inventory';
import { SLOTS } from '@/types/inventory';
import clsx from 'clsx';

export default function InventoryTable({ refreshKey }: { refreshKey?: number }) {
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<string>('');
  const [onlyInStock, setOnlyInStock] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const supabase = createClient();
      const { data } = await supabase
        .from('inventory')
        .select('*')
        .order('category', { ascending: true })
        .order('item_name', { ascending: true });
      if (!cancelled) {
        setRows((data ?? []) as InventoryRow[]);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (category && r.category !== category) return false;
      if (onlyInStock && r.quantity <= 0) return false;
      if (q && !r.item_name.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [rows, q, category, onlyInStock]);

  const totalValue = filtered.reduce((s, r) => s + r.price * r.quantity, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search items…"
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All categories</option>
          {SLOTS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
          />
          In stock only
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-3 py-2 text-left">Item</th>
              <th className="px-3 py-2 text-left">Category</th>
              <th className="px-3 py-2 text-left">Brand</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Rate</th>
              <th className="px-3 py-2 text-right">Stock Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="p-6 text-center text-slate-500">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-slate-500">
                  <Package className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2">No inventory yet — upload your Tally export above.</p>
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 max-w-md truncate" title={r.item_name}>{r.item_name}</td>
                  <td className="px-3 py-2">
                    <span className={clsx(
                      'inline-block rounded px-2 py-0.5 text-xs',
                      r.category ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-800',
                    )}>
                      {r.category ?? 'Unset'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-600">{r.brand ?? '—'}</td>
                  <td className={clsx('px-3 py-2 text-right tabular-nums', r.quantity <= 0 && 'text-red-600')}>
                    {r.quantity}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">₹{r.price.toLocaleString('en-IN')}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">
                    ₹{(r.price * r.quantity).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot className="bg-slate-50 text-sm font-semibold">
              <tr>
                <td colSpan={5} className="px-3 py-2 text-right">Total stock value:</td>
                <td className="px-3 py-2 text-right tabular-nums">₹{totalValue.toLocaleString('en-IN')}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
