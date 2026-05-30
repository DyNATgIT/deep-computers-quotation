'use client';

import { useEffect, useRef, useState } from 'react';
import { User, Phone } from 'lucide-react';
import clsx from 'clsx';

interface Customer {
  customer_name: string;
  customer_phone: string | null;
  customer_address: string | null;
  customer_gst: string | null;
  quote_count: number;
  last_quote_at: string;
}

interface Props {
  value: string;
  onChange: (name: string) => void;
  onPickCustomer: (c: Customer) => void;
}

export default function CustomerAutocomplete({ value, onChange, onPickCustomer }: Props) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!open) return;
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/customers?q=${encodeURIComponent(value)}`);
        const json = await res.json();
        if (res.ok) setResults(json.customers ?? []);
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [value, open]);

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setOpen(true)}
        placeholder="Customer name…"
        className="input w-full h-9"
      />

      {open && (results.length > 0 || loading) && (
        <div className="absolute z-30 mt-2 w-full max-w-md card-elevated rounded-xl shadow-card overflow-hidden">
          {loading && (
            <div className="px-3 py-2 text-xs text-ink-faint">Searching…</div>
          )}
          {results.map((c) => (
            <button
              key={c.customer_name}
              type="button"
              onClick={() => {
                onPickCustomer(c);
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-canvas-subtle border-b border-line-subtle last:border-b-0 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="h-3.5 w-3.5 text-ink-faint flex-shrink-0" />
                  <span className="text-sm font-medium text-ink truncate">{c.customer_name}</span>
                </div>
                <span className={clsx(
                  'text-[10px] px-1.5 py-0.5 rounded-full',
                  c.quote_count > 1
                    ? 'bg-status-success-bg text-status-success border border-status-success-border'
                    : 'bg-canvas-subtle text-ink-muted border border-line',
                )}>
                  {c.quote_count} quote{c.quote_count > 1 ? 's' : ''}
                </span>
              </div>
              {(c.customer_phone || c.customer_address) && (
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-faint">
                  {c.customer_phone && (
                    <span className="inline-flex items-center gap-0.5">
                      <Phone className="h-2.5 w-2.5" /> {c.customer_phone}
                    </span>
                  )}
                  {c.customer_address && (
                    <span className="truncate">· {c.customer_address}</span>
                  )}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
