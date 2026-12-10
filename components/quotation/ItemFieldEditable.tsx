'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Package, X, Link2 } from 'lucide-react';
import clsx from 'clsx';

export interface StockOption {
  id: string;
  item_name: string;
  category: string | null;
  brand: string | null;
  price: number;
  quantity: number;
}

interface Props {
  options: StockOption[];
  value: string;
  inventoryId: string | null;
  category?: string;
  onTextChange: (newName: string) => void;
  onPickStock: (option: StockOption | null) => void;
  placeholder?: string;
  /** Called when user presses Enter on the main input. */
  onEnterNext?: () => void;
  /** Called when user presses Escape on the main input. */
  onEscapePrev?: () => void;
  /** Callback ref so parent can register this input for focus management. */
  registerRef?: (el: HTMLInputElement | null) => void;
}

export default function ItemFieldEditable({
  options, value, inventoryId, category,
  onTextChange, onPickStock, placeholder = 'Type item name…',
  onEnterNext, onEscapePrev, registerRef,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // On phones the inline dropdown gets clipped by the table's horizontal scroll
  // container — so we render a full-width bottom sheet via a portal instead.
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsPhone(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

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

  useEffect(() => {
    // Don't auto-focus the search on phones — popping the keyboard would cover
    // the list the user is trying to tap.
    if (open && !isPhone) setTimeout(() => searchRef.current?.focus(), 50);
  }, [open, isPhone]);

  const filtered = useMemo(() => {
    let pool = options.filter((o) => o.quantity > 0);
    if (category) pool = pool.filter((o) => o.category === category);
    const q = query.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (o) =>
          o.item_name.toLowerCase().includes(q) ||
          (o.brand?.toLowerCase().includes(q) ?? false),
      );
    }
    return pool.slice(0, 50);
  }, [options, category, query]);

  const linked = inventoryId ? options.find((o) => o.id === inventoryId) : null;

  const pickList = (
    <>
      <div className="max-h-72 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-ink-faint">
            No matches{category ? ` in ${category}` : ''}.
            <div className="mt-1 text-[10px]">Just type the name in the field above.</div>
          </div>
        ) : (
          filtered.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                onPickStock(o);
                setOpen(false);
                setQuery('');
              }}
              className={clsx(
                'w-full text-left px-3 py-2 hover:bg-canvas-subtle border-b border-line-subtle last:border-b-0 transition-colors',
                inventoryId === o.id && 'bg-dc-blue-soft',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm flex-1 text-ink">{o.item_name}</span>
                <span className="text-xs font-mono text-ink-muted whitespace-nowrap">
                  ₹{o.price.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="mt-0.5 flex gap-2 text-[10px] text-ink-faint">
                {o.brand && <span>{o.brand}</span>}
                {o.category && <span className="bg-canvas-subtle px-1.5 py-0.5 rounded text-ink-muted">{o.category}</span>}
                <span className="text-status-success">Stock: {o.quantity}</span>
              </div>
            </button>
          ))
        )}
      </div>
      <div className="border-t border-line-subtle p-1.5 text-[10px] text-ink-faint text-center">
        Or close this and type any name in the field.
      </div>
    </>
  );

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <input
          ref={registerRef}
          type="text"
          value={value}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={(e) => {
            // If picker dropdown is open and Enter is pressed,
            // pick the first match instead of advancing focus.
            if (e.key === 'Enter') {
              e.preventDefault();
              if (open && filtered.length > 0) {
                onPickStock(filtered[0]);
                setOpen(false);
                setQuery('');
              }
              onEnterNext?.();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onEscapePrev?.();
            }
          }}
          placeholder={placeholder}
          className="input w-full pr-20 h-9"
        />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          title="Pick from inventory"
          className={clsx(
            'absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-all',
            linked
              ? 'bg-status-success-bg text-status-success border border-status-success-border hover:bg-status-success-bg'
              : 'bg-canvas-subtle text-ink-muted border border-line hover:bg-canvas-muted hover:text-ink',
          )}
        >
          <Package className="h-3 w-3" />
          {linked ? 'stock' : 'pick'}
        </button>
      </div>

      {linked && linked.item_name !== value && (
        <div className="text-[10px] text-ink-faint mt-0.5 truncate flex items-center gap-1" title={linked.item_name}>
          <Link2 className="h-2.5 w-2.5" />
          linked to: {linked.item_name}
          <button
            type="button"
            onClick={() => onPickStock(null)}
            className="ml-1 text-status-danger/70 hover:text-status-danger underline"
          >
            unlink
          </button>
        </div>
      )}

      {open && isPhone && createPortal(
        <div className="fixed inset-0 z-[70] flex items-end" onClick={() => { setOpen(false); setQuery(''); }}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div
            className="relative w-full bg-white rounded-t-2xl shadow-2xl max-h-[75vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2 flex justify-center">
              <div className="w-10 h-1 rounded-full bg-slate-300" />
            </div>
            <div className="border-b border-line-subtle p-2 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-faint" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={category ? `Search ${category}…` : 'Search items…'}
                  className="input w-full pl-7 h-10"
                />
              </div>
              <button
                type="button"
                onClick={() => { setOpen(false); setQuery(''); }}
                className="p-2 text-ink-muted hover:text-ink rounded-lg hover:bg-canvas-subtle"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {pickList}
          </div>
        </div>,
        document.body,
      )}

      {open && !isPhone && (
        <div className="absolute z-30 mt-2 w-96 max-w-[420px] card-elevated rounded-xl shadow-card overflow-hidden">
          <div className="border-b border-line-subtle p-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-faint" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={category ? `Search ${category}…` : 'Search items…'}
                className="input w-full pl-7 h-8 text-sm"
              />
            </div>
          </div>
          {pickList}
        </div>
      )}
    </div>
  );
}
