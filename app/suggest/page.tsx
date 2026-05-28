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
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold">AI Suggestion (Day 2 — testing)</h1>
        <p className="text-sm text-slate-600 mt-1">
          Pick a profile and budget. The AI will pull from your current stock and suggest a config.
          Day 3 will turn this into a full editable quotation table.
        </p>
      </header>

      {/* INPUT FORM */}
      <form
        onSubmit={onSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-slate-700">Customer Profile</label>
            <select
              value={profile}
              onChange={(e) => setProfile(e.target.value as CustomerProfile)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {CUSTOMER_PROFILES.map((p) => (
                <option key={p} value={p}>{PROFILE_LABELS[p]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700">Budget (₹) — optional</label>
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="e.g. 45000"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={status === 'loading'}
              className="w-full rounded-lg bg-brand-accent px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Sparkles className="h-4 w-4" />
              {status === 'loading' ? 'Thinking…' : 'Get AI Suggestion'}
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-slate-700">Customer Notes (optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Customer wants quiet PC, mainly for AutoCAD"
            rows={3}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </form>

      {/* LOADING */}
      {status === 'loading' && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Cpu className="mx-auto h-10 w-10 text-brand-accent animate-pulse" />
          <p className="mt-3 text-slate-600">Gemini is selecting the best parts from your stock…</p>
          <p className="mt-1 text-xs text-slate-400">Usually takes 3–8 seconds</p>
        </div>
      )}

      {/* ERROR */}
      {status === 'error' && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-6 w-6 text-red-600 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-red-900">AI suggestion failed</h3>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-red-100 p-3 text-xs text-red-900">
                {error}
              </pre>
              <button
                onClick={() => navigator.clipboard.writeText(error)}
                className="mt-3 text-sm font-medium text-slate-600 hover:underline"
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
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 flex-shrink-0" />
          <div className="flex-1">
            <h2 className="text-xl font-bold text-emerald-900">{suggestion.configuration_name}</h2>
            <p className="mt-1 text-sm text-emerald-800">{suggestion.expert_note}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {meta.ai_duration_ms}ms · {meta.ai_attempts} attempt{meta.ai_attempts > 1 ? 's' : ''}
              </span>
              <span>{meta.candidate_items} candidate items considered</span>
              {suggestion.has_compromises && (
                <span className="text-amber-700 font-medium">⚠️ contains compromises</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Validation warnings */}
      {meta.validation_warnings.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Validation warnings (auto-corrected):</strong>
          <ul className="mt-1 list-disc list-inside">
            {meta.validation_warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}

      {/* Items table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600">
            <tr>
              <th className="px-3 py-2">Slot</th>
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Unit Price</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2">Why?</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {suggestion.items.map((item, i) => (
              <tr key={i} className={clsx(!item.item_name && 'opacity-50')}>
                <td className="px-3 py-2 font-medium">{item.slot}</td>
                <td className="px-3 py-2">
                  {item.item_name ?? <span className="italic text-slate-400">— not filled —</span>}
                  {item.warning && (
                    <div className="text-xs text-amber-700 mt-0.5">⚠ {item.warning}</div>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{item.quantity}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {item.item_name ? `₹${item.unit_price.toLocaleString('en-IN')}` : '—'}
                </td>
                <td className="px-3 py-2 text-right tabular-nums font-medium">
                  {item.item_name ? `₹${(item.unit_price * item.quantity).toLocaleString('en-IN')}` : '—'}
                </td>
                <td className="px-3 py-2 text-xs text-slate-500 max-w-xs">{item.reason}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 font-semibold">
            <tr>
              <td colSpan={4} className="px-3 py-2 text-right">Total:</td>
              <td className="px-3 py-2 text-right tabular-nums text-lg">
                ₹{suggestion.total_price.toLocaleString('en-IN')}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Empty slots */}
      {suggestion.empty_slots.length > 0 && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <strong>Slots left empty:</strong>{' '}
          {suggestion.empty_slots.join(', ')} — either not relevant for this profile, or no matching stock.
        </div>
      )}
    </div>
  );
}
