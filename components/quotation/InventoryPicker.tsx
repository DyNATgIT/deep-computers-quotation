'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, AlertCircle } from 'lucide-react';
import clsx from 'clsx';

export interface InventoryOption {
  id: string;
  item_name: string;
  category: string | null;
  brand: string | null;
  price: number;
  quantity: number;
}

interface Props {
  options: InventoryOption[];
  /** Currently selected inventory_id, or null */
  value: string | null;
  /** Fallback display text if value is null (e.g. AI's free-text suggestion) */
  fallbackText?: string;
  /** If set, options are pre-filtered by this category */
  category?: string;
  /** Show items with 0 stock too (greyed) — useful for showing AI's out-of-stock picks */
  showOutOfStock?: boolean;
  onChange: (option: InventoryOption | null) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * Searchable inventory dropdown. Click to open, type to filter, click again to pick.
 * Shows price + stock level inline.
 */
export default function InventoryPicker({
  options,
  value,
  fallbackText,
  category,
  showOutOfStock = false,
  onChange,
  disabled,
  placeholder = 'Select item…',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const filtered = useMemo(() => {
    let pool = options;
    if (category) pool = pool.filter((o) => o.category === category);
    if (!showOutOfStock) pool = pool.filter((o) => o.quantity > 0);
    const q = query.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (o) =>
          o.item_name.toLowerCase().includes(q) ||
          (o.brand?.toLowerCase().includes(q) ?? false),
      );
    }
    return pool.slice(0, 50); // cap for performance
  }, [options, category, query, showOutOfStock]);

  const selected = value ? options.find((o) => o.id === value) : null;
  const displayText = selected?.item_name ?? fallbackText ?? '';
  const isFallback = !selected && !!fallbackText;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={clsx(
          'w-full text-left rounded border px-2 py-1.5 text-sm flex items-center gap-2',
          disabled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : 'bg-white hover:border-slate-400',
          isFallback ? 'border-amber-400 bg-amber-50' : 'border-slate-300',
          open && 'ring-2 ring-blue-200 border-blue-400',
        )}
        title={isFallback ? 'AI suggestion not matched to inventory — pick a real item' : displayText}
      >
        {isFallback && <AlertCircle className="h-3.5 w-3.5 text-amber-600 flex-shrink-0" />}
        <span className={clsx('flex-1 truncate', !displayText && 'text-slate-400')}>
          {displayText || placeholder}
        </span>
        {selected && !disabled && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            className="text-slate-400 hover:text-red-600"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        )}
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-80 max-w-[400px] rounded-lg border border-slate-300 bg-white shadow-lg">
          <div className="border-b border-slate-200 p-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={category ? `Search ${category}…` : 'Search items…'}
                className="w-full rounded border border-slate-200 pl-7 pr-2 py-1 text-sm"
              />
            </div>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                No matches{category ? ` in ${category}` : ''}.
              </div>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    onChange(o);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={clsx(
                    'w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-b-0',
                    value === o.id && 'bg-blue-100',
                    o.quantity === 0 && 'opacity-60',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm flex-1">{o.item_name}</span>
                    <span className="text-xs font-mono text-slate-700 whitespace-nowrap">
                      ₹{o.price.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="mt-0.5 flex gap-2 text-[10px] text-slate-500">
                    {o.brand && <span>{o.brand}</span>}
                    {o.category && <span className="bg-slate-100 px-1 rounded">{o.category}</span>}
                    <span className={o.quantity > 0 ? 'text-emerald-700' : 'text-red-600'}>
                      Stock: {o.quantity}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
