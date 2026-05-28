'use client';

import { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { parseTallyExcel, type ParseReport } from '@/lib/tally-parser';
import type { ParsedTallyRow, Slot } from '@/types/inventory';
import { SLOTS } from '@/types/inventory';
import clsx from 'clsx';

type Status = 'idle' | 'parsing' | 'preview' | 'uploading' | 'done' | 'error';

export default function TallyUploader({ onComplete }: { onComplete?: () => void }) {
  const [status, setStatus] = useState<Status>('idle');
  const [filename, setFilename] = useState('');
  const [report, setReport] = useState<ParseReport | null>(null);
  const [rows, setRows] = useState<ParsedTallyRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ inserted: number; updated: number; total: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setFilename(file.name);
    setStatus('parsing');
    try {
      const buf = await file.arrayBuffer();
      const r = await parseTallyExcel(buf);
      setReport(r);
      setRows(r.rows);
      setStatus('preview');
    } catch (e: any) {
      setError(e.message ?? 'Failed to parse file');
      setStatus('error');
    }
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const updateRow = (idx: number, patch: Partial<ParsedTallyRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const confirmUpload = async () => {
    if (!rows.length) return;
    setStatus('uploading');
    setError(null);
    try {
      const res = await fetch('/api/inventory/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename,
          rows: rows
            .filter((r) => !r.skip)
            .map((r) => ({
              item_name: r.item_name,
              category: r.category,
              brand: r.brand,
              price: r.price,
              quantity: r.quantity,
              unit: r.unit,
            })),
        }),
      });

      // Read as text first so we can show real errors (HTML, empty body, etc.)
      const text = await res.text();
      let json: any = null;
      if (text) {
        try { json = JSON.parse(text); } catch { /* not JSON */ }
      }

      if (!res.ok) {
        const parts = [
          json?.error,
          json?.detail ? `Detail: ${typeof json.detail === 'string' ? json.detail : JSON.stringify(json.detail)}` : null,
          !json && text ? `Server returned ${res.status}: ${text.slice(0, 500)}` : null,
          !json && !text ? `Server returned ${res.status} with empty body. Check the dev-server terminal.` : null,
        ].filter(Boolean);
        throw new Error(parts.join(' — '));
      }
      if (!json) {
        throw new Error('Server returned an empty response. Check the dev-server terminal for errors.');
      }

      setResult(json);
      setStatus('done');
      onComplete?.();
    } catch (e: any) {
      setError(e.message);
      setStatus('error');
    }
  };

  const reset = () => {
    setStatus('idle');
    setReport(null);
    setRows([]);
    setResult(null);
    setError(null);
    setFilename('');
  };

  // ---------- RENDER ----------

  if (status === 'idle' || status === 'parsing') {
    return (
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={clsx(
          'border-2 border-dashed rounded-xl p-12 text-center transition-colors',
          dragOver ? 'border-brand-accent bg-blue-50' : 'border-slate-300 bg-slate-50',
        )}
      >
        <Upload className="mx-auto h-12 w-12 text-slate-400" />
        <h3 className="mt-4 text-lg font-semibold">
          {status === 'parsing' ? 'Parsing Tally export…' : 'Upload TallyPrime Stock Export'}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Drag & drop your <code className="bg-slate-200 px-1 rounded">.xlsx</code> file here, or
        </p>
        <label className="mt-4 inline-block cursor-pointer rounded-lg bg-brand-accent px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          Browse file
          <input
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </label>
        <p className="mt-6 text-xs text-slate-400">
          In Tally: Gateway → Stock Summary → <kbd className="bg-slate-200 px-1 rounded">Alt+E</kbd> → Excel
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-6 w-6 text-red-600 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-red-900">Upload failed</h3>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-red-100 p-3 text-xs text-red-900">
              {error}
            </pre>
            <div className="mt-3 flex gap-2">
              <button onClick={reset} className="text-sm font-medium text-red-700 hover:underline">
                Try again
              </button>
              <button
                onClick={() => navigator.clipboard.writeText(error ?? '')}
                className="text-sm font-medium text-slate-600 hover:underline"
              >
                Copy error
              </button>
            </div>
            <p className="mt-3 text-xs text-red-700">
              Also check the terminal where <code>npm run dev</code> is running &mdash; it logs the full stack trace.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'done' && result) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="font-semibold text-emerald-900">Sync complete</h3>
            <p className="mt-1 text-sm text-emerald-800">
              <strong>{result.inserted}</strong> new items added,{' '}
              <strong>{result.updated}</strong> updated. Total processed: {result.total}.
            </p>
            <button
              onClick={reset}
              className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Upload another file
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- PREVIEW ----------
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="h-8 w-8 text-emerald-600" />
            <div>
              <p className="font-semibold">{filename}</p>
              <p className="text-xs text-slate-500">
                Sheet: <strong>{report?.sheetName}</strong> · Header row:{' '}
                <strong>{(report?.detectedHeaderRow ?? 0) + 1}</strong>
              </p>
            </div>
          </div>
          <button onClick={reset} className="text-sm text-slate-500 hover:text-slate-900">
            Cancel
          </button>
        </div>

        {report?.fileWarnings.length ? (
          <div className="mt-3 rounded-md bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            {report.fileWarnings.map((w, i) => (
              <div key={i} className="flex gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" /> {w}
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-4 gap-3 text-center">
          <Stat label="Total rows" value={report?.stats.total ?? 0} />
          <Stat label="Zero stock" value={report?.stats.zeroStock ?? 0} tone="amber" />
          <Stat label="Uncategorized" value={report?.stats.uncategorized ?? 0} tone="amber" />
          <Stat label="Ready to import" value={rows.filter((r) => !r.skip).length} tone="emerald" />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600">
            <tr>
              <th className="px-3 py-2">Item Name</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Brand</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Price (₹)</th>
              <th className="px-3 py-2">Notes</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => (
              <tr key={i} className={clsx(r.skip && 'opacity-40 line-through')}>
                <td className="px-3 py-2 max-w-xs truncate" title={r.item_name}>
                  {r.item_name}
                </td>
                <td className="px-3 py-2">
                  <select
                    value={r.category ?? ''}
                    onChange={(e) => updateRow(i, { category: (e.target.value || null) as Slot | null })}
                    className={clsx(
                      'rounded border px-2 py-1 text-xs',
                      !r.category ? 'border-amber-400 bg-amber-50' : 'border-slate-200',
                    )}
                  >
                    <option value="">— Unset —</option>
                    {SLOTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2 text-slate-600">{r.brand ?? '—'}</td>
                <td className={clsx('px-3 py-2 text-right tabular-nums', r.quantity <= 0 && 'text-amber-700')}>
                  {r.quantity}
                </td>
                <td className="px-3 py-2 text-right">
                  <input
                    type="number"
                    value={r.price}
                    onChange={(e) => updateRow(i, { price: parseFloat(e.target.value) || 0 })}
                    className={clsx(
                      'w-24 rounded border px-2 py-1 text-right tabular-nums',
                      r.price === 0 ? 'border-amber-400 bg-amber-50' : 'border-slate-200',
                    )}
                  />
                </td>
                <td className="px-3 py-2 text-xs text-slate-500 max-w-[200px]">
                  {r.warnings.length ? r.warnings.join(' · ') : '—'}
                </td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => removeRow(i)}
                    className="text-slate-400 hover:text-red-600"
                    title="Remove"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end gap-3">
        <button
          onClick={reset}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          disabled={status === 'uploading' || !rows.length}
          onClick={confirmUpload}
          className="rounded-lg bg-brand-accent px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {status === 'uploading' ? 'Syncing…' : `Confirm & Sync ${rows.length} items`}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, tone = 'slate' }: { label: string; value: number; tone?: 'slate' | 'amber' | 'emerald' }) {
  const colors = {
    slate: 'bg-slate-50 text-slate-700',
    amber: 'bg-amber-50 text-amber-800',
    emerald: 'bg-emerald-50 text-emerald-800',
  };
  return (
    <div className={clsx('rounded-lg p-3', colors[tone])}>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs uppercase tracking-wide">{label}</div>
    </div>
  );
}
