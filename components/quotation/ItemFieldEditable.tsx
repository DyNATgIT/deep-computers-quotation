'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Package, X } from 'lucide-react';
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
  /** Inventory pool to pick from */
  options: StockOption[];
  /** Current free-text item name shown in the input */
  value: string;
  /** Optional inventory_id if the row is linked to stock */
  inventoryId: string | null;
  /** If set, the stock dropdown pre-filters to this category */
  category?: string;
  /** Called when the user types directly in the text box */
  onTextChange: (newName: string) => void;
  /** Called when the user picks an item from the stock dropdown. Pass null to unlink. */
  onPickStock: (option: StockOption | null) => void;
  placeholder?: string;
}

/**
 * Editable item field. Always lets the user type freely.
 * "Pick from stock" link opens a searchable dropdown that fills in the name + price.
 * After picking, the text remains editable (the user can tweak the name if needed).
 */
export default function ItemFieldEditable({
  options, value, inventoryId, category,
  onTextChange, onPickStock, placeholder = 'Type item name…',
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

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
    if (open) setTimeout(() => searchRef.current?.focus(), 50);
  }, [open]);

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

  const linked = inventoryId
    ? options.find((o) => o.id === inventoryId)
    : null;

  return (
    <div ref={wrapRef} className="relative">
      {/* Always-editable text field */}
      <div className="relative">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            onTextChange(e.target.value);
            // If user manually edits, we keep the inventory link unless the text
            // diverges a lot — leave it intact so price doesn't reset.
          }}
          placeholder={placeholder}
          className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm pr-20"
        />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          title="Pick from inventory"
          className={clsx(
            'absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition',
            linked
              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
          )}
        >
          <Package className="h-3 w-3" />
          {linked ? 'stock' : 'pick'}
        </button>
      </div>

      {/* Linked indicator (subtle, not customer-facing) */}
      {linked && linked.item_name !== value && (
        <div className="text-[10px] text-slate-400 mt-0.5 truncate" title={linked.item_name}>
          linked to: {linked.item_name}
          <button
            type="button"
            onClick={() => onPickStock(null)}
            className="ml-2 underline hover:text-red-600"
          >
            unlink
          </button>
        </div>
      )}

      {/* Dropdown */}
      {open && (
        <div className="absolute z-30 mt-1 w-96 max-w-[420px] rounded-lg border border-slate-300 bg-white shadow-lg">
          <div className="border-b border-slate-200 p-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                ref={searchRef}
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
                    'w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-b-0',
                    inventoryId === o.id && 'bg-blue-100',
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
                    <span className="text-emerald-700">Stock: {o.quantity}</span>
                  </div>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-slate-200 p-1.5 text-[10px] text-slate-500 text-center">
            Or just close this and type any name in the field above.
          </div>
        </div>
      )}
    </div>
  );
}
