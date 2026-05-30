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
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search items…"
            className="input w-full pl-9 pr-3 h-10"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="input h-10 px-3 pr-8"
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

      <div className="card p-0 overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-canvas-subtle border-b border-line-subtle">
            <tr>
              <th className="px-4 py-3 text-left label">Item</th>
              <th className="px-4 py-3 text-left label">Category</th>
              <th className="px-4 py-3 text-left label">Brand</th>
              <th className="px-4 py-3 text-right label">Qty</th>
              <th className="px-4 py-3 text-right label">Rate</th>
              <th className="px-4 py-3 text-right label">Stock Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center text-ink-muted">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-12 text-center text-ink-muted">
                  <Package className="mx-auto h-10 w-10 text-ink-faint" />
                  <p className="mt-2">No inventory yet — upload your Tally export above.</p>
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 max-w-md truncate text-ink" title={r.item_name}>{r.item_name}</td>
                  <td className="px-3 py-2">
                    <span className={clsx(
                      'pill',
                      r.category ? 'bg-canvas-subtle text-ink-muted border border-line' : 'bg-status-warning-bg text-status-warning border border-status-warning-border',
                    )}>
                      {r.category ?? 'Unset'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{r.brand ?? '—'}</td>
                  <td className={clsx('px-4 py-3 text-right tabular-nums font-mono', r.quantity <= 0 ? 'text-status-danger' : 'text-ink')}>
                    {r.quantity}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-mono text-ink-muted">₹{r.price.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-mono font-semibold text-ink">
                    ₹{(r.price * r.quantity).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot className="bg-canvas-subtle border-t border-line-subtle text-sm font-semibold">
              <tr>
                <td colSpan={5} className="px-4 py-3 text-right label">Total stock value</td>
                <td className="px-4 py-3 text-right tabular-nums font-mono text-gradient text-base">₹{totalValue.toLocaleString('en-IN')}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
