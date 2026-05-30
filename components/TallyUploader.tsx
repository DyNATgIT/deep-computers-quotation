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
          'border-2 border-dashed rounded-2xl p-12 text-center transition-all card',
          dragOver ? 'border-dc-blue/50 bg-dc-blue-soft shadow-glow-blue' : 'border-line hover:border-line-strong',
        )}
      >
        <Upload className="mx-auto h-12 w-12 text-ink-faint" />
        <h3 className="mt-4 text-lg font-semibold text-ink">
          {status === 'parsing' ? 'Parsing Tally export…' : 'Upload TallyPrime Stock Export'}
        </h3>
        <p className="mt-1 text-sm text-ink-muted">
          Drag & drop your <code className="bg-canvas-subtle border border-line px-1.5 py-0.5 rounded text-dc-blue font-mono">.xlsx</code> file here, or
        </p>
        <label className="btn-brand mt-5 inline-block cursor-pointer">
          Browse file
          <input
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </label>
        <p className="mt-6 text-xs text-ink-faint">
          In Tally: Gateway → Stock Summary → <kbd className="bg-canvas-subtle border border-line px-1.5 py-0.5 rounded text-dc-blue font-mono text-[10px]">Alt+E</kbd> → Excel
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="card border-status-danger-border bg-status-danger-bg p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-6 w-6 text-status-danger flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-status-danger">Upload failed</h3>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-status-danger-bg border border-status-danger-border p-3 text-xs text-status-danger/90">
              {error}
            </pre>
            <div className="mt-3 flex gap-2">
              <button onClick={reset} className="text-sm text-status-danger hover:underline">
                Try again
              </button>
              <button
                onClick={() => navigator.clipboard.writeText(error ?? '')}
                className="text-sm text-ink-muted hover:text-ink transition-colors"
              >
                Copy error
              </button>
            </div>
            <p className="mt-3 text-xs text-status-danger/80">
              Also check the terminal where <code>npm run dev</code> is running &mdash; it logs the full stack trace.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'done' && result) {
    return (
      <div className="card border-status-success-border bg-status-success-bg p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-status-success flex-shrink-0" />
          <div className="flex-1">
            <h3 className="font-semibold text-status-success">Sync complete</h3>
            <p className="mt-1 text-sm text-status-success">
              <strong>{result.inserted}</strong> new items added,{' '}
              <strong>{result.updated}</strong> updated. Total processed: {result.total}.
            </p>
            <button
              onClick={reset}
              className="btn-success mt-5"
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
      <div className="card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="h-8 w-8 text-status-success" />
            <div>
              <p className="font-semibold text-ink">{filename}</p>
              <p className="text-xs text-ink-muted">
                Sheet: <strong>{report?.sheetName}</strong> · Header row:{' '}
                <strong>{(report?.detectedHeaderRow ?? 0) + 1}</strong>
              </p>
            </div>
          </div>
          <button onClick={reset} className="text-sm text-ink-muted hover:text-ink transition-colors">
            Cancel
          </button>
        </div>

        {report?.fileWarnings.length ? (
          <div className="mt-3 rounded-lg bg-status-warning-bg border border-status-warning-border p-3 text-xs text-status-warning">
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

      <div className="card p-0 overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-canvas-subtle border-b border-line-subtle text-left">
            <tr>
              <th className="px-4 py-3 label">Item Name</th>
              <th className="px-4 py-3 label">Category</th>
              <th className="px-4 py-3 label">Brand</th>
              <th className="px-4 py-3 text-right label">Qty</th>
              <th className="px-4 py-3 text-right label">Price (₹)</th>
              <th className="px-4 py-3 label">Notes</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {rows.map((r, i) => (
              <tr key={i} className={clsx(r.skip && 'opacity-40 line-through')}>
                <td className="px-4 py-3 max-w-xs truncate text-ink" title={r.item_name}>
                  {r.item_name}
                </td>
                <td className="px-3 py-2">
                  <select
                    value={r.category ?? ''}
                    onChange={(e) => updateRow(i, { category: (e.target.value || null) as Slot | null })}
                    className={clsx(
                      'input h-8 text-xs px-1.5',
                      !r.category && 'border-status-warning-border bg-status-warning-bg',
                    )}
                  >
                    <option value="">— Unset —</option>
                    {SLOTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-ink-muted">{r.brand ?? '—'}</td>
                <td className={clsx('px-4 py-3 text-right tabular-nums font-mono', r.quantity <= 0 ? 'text-status-warning' : 'text-ink')}>
                  {r.quantity}
                </td>
                <td className="px-4 py-3 text-right">
                  <input
                    type="number"
                    value={r.price}
                    onChange={(e) => updateRow(i, { price: parseFloat(e.target.value) || 0 })}
                    className={clsx(
                      'input w-24 h-8 text-right tabular-nums font-mono',
                      r.price === 0 && 'border-status-warning-border bg-status-warning-bg',
                    )}
                  />
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted max-w-[200px]">
                  {r.warnings.length ? r.warnings.join(' · ') : '—'}
                </td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => removeRow(i)}
                    className="text-ink-faint hover:text-status-danger transition-colors"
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
          className="btn-ghost"
        >
          Cancel
        </button>
        <button
          disabled={status === 'uploading' || !rows.length}
          onClick={confirmUpload}
          className="btn-brand"
        >
          {status === 'uploading' ? 'Syncing…' : `Confirm & Sync ${rows.length} items`}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, tone = 'slate' }: { label: string; value: number; tone?: 'slate' | 'amber' | 'emerald' }) {
  const colors = {
    slate: 'bg-canvas-subtle text-ink border border-line',
    amber: 'bg-status-warning-bg text-status-warning border border-status-warning-border',
    emerald: 'bg-status-success-bg text-status-success border border-status-success-border',
  };
  return (
    <div className={clsx('rounded-lg p-3', colors[tone])}>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs uppercase tracking-wide">{label}</div>
    </div>
  );
}
