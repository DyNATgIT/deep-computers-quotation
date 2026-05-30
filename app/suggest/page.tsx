'use client';

import { useState } from 'react';
import { Sparkles, AlertTriangle, CheckCircle2, Cpu, Clock } from 'lucide-react';
import { CUSTOMER_PROFILES, PROFILE_LABELS, type CustomerProfile } from '@/types/suggestion';
import clsx from 'clsx';

type Status = 'idle' | 'loading' | 'done' | 'error';

interface SuggestionItem {
  slot: string;
  item_name: string | null;
  inventory_id: string | null;
  unit_price: number;
  quantity: number;
  reason: string;
  warning?: string | null;
}

interface SuggestionResult {
  configuration_name: string;
  items: SuggestionItem[];
  total_price: number;
  expert_note: string;
  empty_slots: string[];
  has_compromises: boolean;
}

interface ApiResponse {
  ok: true;
  suggestion: SuggestionResult;
  meta: {
    candidate_items: number;
    ai_model: string;
    ai_attempts: number;
    ai_duration_ms: number;
    validation_warnings: string[];
  };
}

export default function SuggestPage() {
  const [profile, setProfile] = useState<CustomerProfile>('OFFICE');
  const [budget, setBudget] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          budget: budget ? parseInt(budget, 10) : undefined,
          notes: notes.trim() || undefined,
        }),
      });

      const text = await res.text();
      let json: any = null;
      if (text) { try { json = JSON.parse(text); } catch { /* not JSON */ } }

      if (!res.ok) {
        const parts = [
          json?.error,
          json?.detail
            ? `Detail: ${typeof json.detail === 'string' ? json.detail : JSON.stringify(json.detail)}`
            : null,
          !json && text ? `Server returned ${res.status}: ${text.slice(0, 500)}` : null,
        ].filter(Boolean);
        throw new Error(parts.join(' — '));
      }
      setResult(json as ApiResponse);
      setStatus('done');
    } catch (e: any) {
      setError(e.message);
      setStatus('error');
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-7 animate-fade-in">
      <header>
        <div><div className="badge-ai inline-flex mb-3"><span>✨</span>Experimental</div><h1 className="text-4xl font-extrabold tracking-[-0.03em] text-ink"><span className="text-gradient-ai">AI Suggestion</span></h1></div>
        <p className="text-sm text-ink-muted mt-1">
          Pick a profile and budget. The AI will pull from your current stock and suggest a config.
          Day 3 will turn this into a full editable quotation table.
        </p>
      </header>

      {/* INPUT FORM */}
      <form
        onSubmit={onSubmit}
        className="card p-5 md:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="label">Customer Profile</label>
            <select
              value={profile}
              onChange={(e) => setProfile(e.target.value as CustomerProfile)}
              className="input mt-1.5 w-full h-9"
            >
              {CUSTOMER_PROFILES.map((p) => (
                <option key={p} value={p}>{PROFILE_LABELS[p]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Budget (₹) — optional</label>
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="e.g. 45000"
              className="input mt-1.5 w-full h-9"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={status === 'loading'}
              className="btn-ai w-full h-9 flex items-center justify-center gap-2"
            >
              <Sparkles className="h-4 w-4" />
              {status === 'loading' ? 'Thinking…' : 'Get AI Suggestion'}
            </button>
          </div>
        </div>

        <div>
          <label className="label">Customer Notes (optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Customer wants quiet PC, mainly for AutoCAD"
            rows={3}
            className="input mt-1.5 w-full h-9"
          />
        </div>
      </form>

      {/* LOADING */}
      {status === 'loading' && (
        <div className="card p-12 text-center">
          <Cpu className="mx-auto h-10 w-10 text-dc-blue animate-pulse" />
          <p className="mt-3 text-ink-muted">Gemini is selecting the best parts from your stock…</p>
          <p className="mt-1 text-xs text-ink-faint">Usually takes 3–8 seconds</p>
        </div>
      )}

      {/* ERROR */}
      {status === 'error' && error && (
        <div className="card border-status-danger-border bg-status-danger-bg p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-6 w-6 text-status-danger flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-status-danger">AI suggestion failed</h3>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-status-danger-bg border border-status-danger-border p-3 text-xs text-status-danger/90">
                {error}
              </pre>
              <button
                onClick={() => navigator.clipboard.writeText(error)}
                className="mt-3 text-sm text-ink-muted hover:text-ink transition-colors"
              >
                Copy error
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESULT */}
      {status === 'done' && result && (
        <SuggestionResultView data={result} />
      )}
    </div>
  );
}

function SuggestionResultView({ data }: { data: ApiResponse }) {
  const { suggestion, meta } = data;

  return (
    <div className="space-y-4">
      {/* Header card */}
      <div className="card border-status-success-border bg-status-success-bg p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-status-success flex-shrink-0" />
          <div className="flex-1">
            <h2 className="text-xl font-bold text-status-success">{suggestion.configuration_name}</h2>
            <p className="mt-1 text-sm text-status-success">{suggestion.expert_note}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {meta.ai_duration_ms}ms · {meta.ai_attempts} attempt{meta.ai_attempts > 1 ? 's' : ''}
              </span>
              <span className="font-mono text-[10px]">{meta.ai_model}</span>
              <span>{meta.candidate_items} candidate items considered</span>
              {suggestion.has_compromises && (
                <span className="text-status-warning font-medium">⚠️ contains compromises</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Validation warnings */}
      {meta.validation_warnings.length > 0 && (
        <div className="card border-amber-500/30 bg-status-warning-bg p-3 text-xs text-status-warning">
          <strong>Validation warnings (auto-corrected):</strong>
          <ul className="mt-1 list-disc list-inside">
            {meta.validation_warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}

      {/* Items table */}
      <div className="card p-0 overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-canvas-subtle border-b border-line-subtle text-left">
            <tr>
              <th className="px-3 py-2.5 label">Slot</th>
              <th className="px-3 py-2.5 label">Item</th>
              <th className="px-3 py-2.5 text-right label">Qty</th>
              <th className="px-3 py-2.5 text-right label">Unit Price</th>
              <th className="px-3 py-2.5 text-right label">Amount</th>
              <th className="px-3 py-2.5 label">Why?</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {suggestion.items.map((item, i) => (
              <tr key={i} className={clsx(!item.item_name && 'opacity-50')}>
                <td className="px-3 py-2 font-medium">{item.slot}</td>
                <td className="px-3 py-2">
                  {item.item_name ?? <span className="italic text-ink-faint">— not filled —</span>}
                  {item.warning && (
                    <div className="text-xs text-status-warning mt-0.5">⚠ {item.warning}</div>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{item.quantity}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {item.item_name ? `₹${item.unit_price.toLocaleString('en-IN')}` : '—'}
                </td>
                <td className="px-3 py-2 text-right tabular-nums font-medium">
                  {item.item_name ? `₹${(item.unit_price * item.quantity).toLocaleString('en-IN')}` : '—'}
                </td>
                <td className="px-3 py-2 text-xs text-ink-muted max-w-xs">{item.reason}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-canvas-subtle border-t border-line-subtle font-semibold">
            <tr>
              <td colSpan={4} className="px-3 py-3 text-right label">Total</td>
              <td className="px-3 py-3 text-right tabular-nums text-lg font-mono font-bold text-gradient">
                ₹{suggestion.total_price.toLocaleString('en-IN')}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Empty slots */}
      {suggestion.empty_slots.length > 0 && (
        <div className="card p-3 text-xs text-ink-muted">
          <strong>Slots left empty:</strong>{' '}
          {suggestion.empty_slots.join(', ')} — either not relevant for this profile, or no matching stock.
        </div>
      )}
    </div>
  );
}
