'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileText, Plus, Search, Download, Printer, Copy, Trash2, MessageCircle } from 'lucide-react';
import clsx from 'clsx';
import { downloadQuotationPDF, printQuotationPDF } from '@/lib/pdf/quotation-pdf';
import { loadPdfProfile } from '@/lib/pdf/load-shop';
import { createClient } from '@/lib/supabase-browser';

interface Q {
  id: string;
  quote_number: string;
  customer_name: string;
  status: string;
  grand_total: number;
  created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  sent: 'bg-blue-100 text-blue-800',
  accepted: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
  expired: 'bg-amber-100 text-amber-800',
};

export default function HistoryPage() {
  const [data, setData] = useState<Q[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState<number | null>(0);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const router = useRouter();

  const fetchPage = useCallback(async (offset: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations?offset=${offset}`);
      const text = await res.text();
      let json: any = null;
      if (text) { try { json = JSON.parse(text); } catch {} }
      if (!res.ok) {
        throw new Error(
          json?.error ??
            (text?.startsWith('<')
              ? `Server returned an HTML error page (likely a compile error). Check the terminal running 'npm run dev'.`
              : `Server returned ${res.status}`)
        );
      }
      if (!json) throw new Error('Empty response from server');
      const rows: Q[] = Array.isArray(json.quotations) ? json.quotations : [];
      setData((prev) => {
        if (!append) return rows;
        const seenIds = new Set(prev.map((row) => row.id));
        const additional = rows.filter((row) => {
          if (seenIds.has(row.id)) return false;
          seenIds.add(row.id);
          return true;
        });
        return [...prev, ...additional];
      });
      setTotalCount(Number.isSafeInteger(json.total) && json.total >= 0 ? json.total : null);
      setHasMore(Boolean(json.hasMore));
      setNextOffset(Number.isSafeInteger(json.nextOffset) ? json.nextOffset : null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPage(0, false);
  }, [fetchPage]);

  const filtered = data.filter(
    (d) =>
      d.customer_name.toLowerCase().includes(q.toLowerCase()) ||
      d.quote_number.toLowerCase().includes(q.toLowerCase()),
  );

  async function duplicateQuote(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${id}/duplicate`, { method: 'POST' });
      const text = await res.text();
      const json: any = text ? JSON.parse(text) : null;
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      router.push(`/quotation/${json.id}`);
    } catch (e: any) {
      setError(e.message);
      setBusyId(null);
    }
  }

  async function deleteQuote(id: string, quoteNumber: string) {
    if (!confirm(`Delete ${quoteNumber}? This cannot be undone.`)) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${id}/delete`, { method: 'POST' });
      const text = await res.text();
      const json: any = text ? JSON.parse(text) : null;
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      // Reload list
      setData((prev) => prev.filter((q) => q.id !== id));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  // Fetch a quotation by id and call the given action with the assembled PDF data
  async function withQuote(id: string, action: 'download' | 'print') {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${id}`);
      const text = await res.text();
      let json: any = null;
      if (text) { try { json = JSON.parse(text); } catch {} }
      if (!res.ok) {
        throw new Error(
          json?.error ??
            (text?.startsWith('<')
              ? `Server returned an HTML error page (likely a compile error). Check the terminal running 'npm run dev'.`
              : `Server returned ${res.status}`)
        );
      }
      if (!json) throw new Error('Empty response from server');
      const h = json.header;
      const items = json.items.map((i: any) => ({
        slot: i.slot,
        item_name: i.item_name,
        description: i.description,
        hsn_code: i.hsn_code,
        quantity: i.quantity,
        unit_price: Number(i.unit_price),
        amount: Number(i.amount),
      }));
      const totals = {
        subtotal: Number(h.subtotal),
        cgst: Number(h.cgst_amount),
        sgst: Number(h.sgst_amount),
        grand: Number(h.grand_total),
      };
      // Reprint under the SAME firm profile the quote was saved with
      // (a DCP quote must print with DCP's GSTIN/bank, not the default DC profile).
      const profileShop = await loadPdfProfile(createClient(), h.pdf_profile_key);
      const pdfData = {
        header: {
          quote_number: h.quote_number,
          customer_name: h.customer_name,
          customer_address: h.customer_address,
          customer_phone: h.customer_phone,
          customer_gst: h.customer_gst,
          status: h.status,
          cgst_pct: Number(h.cgst_pct),
          sgst_pct: Number(h.sgst_pct),
          discount: Number(h.discount),
          gst_mode: h.gst_mode ?? 'exclusive',
          show_gst_breakdown: h.show_gst_breakdown ?? true,
          valid_until: h.valid_until,
          notes: h.notes,
          // Print the user-picked quotation date; fall back to created date
          created_at: h.quote_date ? h.quote_date + 'T00:00:00' : h.created_at,
        },
        items,
        totals,
      };
      if (action === 'download') await downloadQuotationPDF(pdfData, undefined, profileShop);
      else await printQuotationPDF(pdfData, profileShop);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-7 animate-fade-in">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-ink">Quotation History</h1>
          <p className="text-sm text-ink-muted mt-1">
            {q.trim()
              ? hasMore
                ? `${filtered.length} match${filtered.length === 1 ? '' : 'es'} among ${data.length} loaded${totalCount !== null ? ` (${totalCount} total)` : ''}`
                : `${filtered.length} match${filtered.length === 1 ? '' : 'es'} across ${data.length} quotations`
              : totalCount !== null
                ? hasMore ? `Showing ${data.length} of ${totalCount} quotations` : `${totalCount} quotations total`
                : `${data.length} quotations loaded`}
          </p>
        </div>
        <Link href="/quotation"
          className="btn-brand flex items-center gap-2">
          <Plus className="h-4 w-4" /> New Quotation
        </Link>
      </header>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by customer or quote number…"
          className="input w-full pl-9 pr-3 h-10"
        />
      </div>

      {error && (
        <div className="card border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger">{error}</div>
      )}

      <div className="card p-0 overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-canvas-subtle border-b border-line-subtle">
            <tr>
              <th className="px-4 py-3 text-left label">Quote #</th>
              <th className="px-4 py-3 text-left label">Customer</th>
              <th className="px-4 py-3 text-left label">Status</th>
              <th className="px-4 py-3 text-right label">Amount</th>
              <th className="px-4 py-3 text-left label">Date</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center text-ink-muted">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-12 text-center text-ink-muted">
                  <FileText className="mx-auto h-10 w-10 text-ink-faint" />
                  <p className="mt-2">
                    {data.length === 0 ? 'No quotations yet' : 'No matches in the loaded quotations'}
                  </p>
                  {q.trim() && hasMore && (
                    <p className="mt-1 text-sm">Load older quotations below to search further back.</p>
                  )}
                </td>
              </tr>
            ) : (
              filtered.map((qt) => {
                const statusColors: Record<string, string> = {
                  draft: 'before:bg-slate-300',
                  sent: 'before:bg-dc-blue',
                  accepted: 'before:bg-emerald-500',
                  rejected: 'before:bg-status-danger',
                  expired: 'before:bg-status-warning',
                };
                const statusBar = statusColors[qt.status] ?? 'before:bg-slate-300';
                return (
                <tr key={qt.id} className={clsx(
                  'group hover:bg-canvas-subtle transition-all relative',
                  'before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:rounded-r-full',
                  'before:opacity-80 group-hover:before:opacity-100 before:transition-opacity',
                  statusBar,
                )}>
                  <td className="px-4 py-3 font-mono text-xs">
                    <Link href={`/quotation/${qt.id}`} className="text-dc-blue hover:text-dc-blue transition-colors">
                      {qt.quote_number}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink">{qt.customer_name}</td>
                  <td className="px-3 py-2">
                    <span className={clsx('pill', `pill-${qt.status}`)}>
                      {qt.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-mono text-ink">
                    ₹{Number(qt.grand_total).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {new Date(qt.created_at).toLocaleDateString('en-IN', {
                      day: '2-digit', month: 'short', year: 'numeric'
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => withQuote(qt.id, 'download')}
                        disabled={busyId === qt.id}
                        title="Download PDF"
                        className="p-1.5 rounded-md text-ink-muted hover:text-dc-blue hover:bg-canvas-subtle transition-all disabled:opacity-40"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => withQuote(qt.id, 'print')}
                        disabled={busyId === qt.id}
                        title="Print"
                        className="p-1.5 rounded-md text-ink-muted hover:text-dc-blue hover:bg-canvas-subtle transition-all disabled:opacity-40"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => duplicateQuote(qt.id)}
                        disabled={busyId === qt.id}
                        title="Duplicate quotation"
                        className="p-1.5 rounded-md text-ink-muted hover:text-dc-blue hover:bg-canvas-subtle transition-all disabled:opacity-40"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {qt.status !== 'accepted' && (
                        <button
                          onClick={() => deleteQuote(qt.id, qt.quote_number)}
                          disabled={busyId === qt.id}
                          title="Delete quotation"
                          className="p-1.5 rounded-md text-ink-faint hover:text-status-danger hover:bg-status-danger-bg transition-all disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {hasMore && nextOffset !== null && !loading && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void fetchPage(nextOffset, true)}
            disabled={loadingMore}
            className="btn-ghost min-h-11 px-5"
          >
            {loadingMore ? 'Loading older quotations…' : 'Load older quotations'}
          </button>
        </div>
      )}
      {!loading && !hasMore && data.length > 0 && (
        <p className="text-center text-xs text-ink-muted">All {data.length} quotations loaded</p>
      )}
    </div>
  );
}
