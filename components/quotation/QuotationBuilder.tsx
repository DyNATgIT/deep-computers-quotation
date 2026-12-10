'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles, Save, Lock, Unlock, Plus, Trash2,
  AlertTriangle, CheckCircle2, RotateCw, Download, Printer, Eye,
  PackageCheck, MessageCircle, Copy, Loader2,
} from 'lucide-react';
import clsx from 'clsx';
import { createClient } from '@/lib/supabase-browser';
import { SLOTS, type Slot } from '@/types/inventory';
import SlotPill from '@/components/SlotPill';
import { celebrate } from '@/lib/confetti';
import { CUSTOMER_PROFILES, PROFILE_LABELS, type CustomerProfile } from '@/types/suggestion';
import type { QuotationHeader, QuotationRow, GstMode } from '@/types/quotation';
import ItemFieldEditable, { type StockOption } from './ItemFieldEditable';
import CustomerAutocomplete from './CustomerAutocomplete';
import { openWhatsApp, shareViaNativeShare } from '@/lib/whatsapp';
import { numberToWordsIN } from '@/lib/number-to-words-in';
import { downloadQuotationPDF, printQuotationPDF, previewBlobUrl, buildQuotationPDFBlob } from '@/lib/pdf/quotation-pdf';
import { loadShopSettings, loadPdfProfile, listPdfProfiles, type ShopSettings, type PdfProfileSummary } from '@/lib/pdf/load-shop';
import { humanize, formatHumanError } from '@/lib/humanize-error';

// Default ordering for the standard slots that pre-fill every new quotation.
// LIQUID COOLER sits right after GRAPHIC CARD (thermal group).
// SPEAKER is intentionally excluded — legacy slot, kept in types only for old data.
const DEFAULT_SLOTS: Slot[] = [
  'PROCESSOR', 'MOTHERBOARD', 'RAM', 'SSD', 'HDD', 'GRAPHIC CARD',
  'LIQUID COOLER',
  'CABINET', 'SMPS', 'MONITOR', 'KEYBOARD', 'MOUSE',
  'UPS', 'PRINTER',
];

// crypto.randomUUID() only exists on iOS 15.4+ / Chrome 92+ — without this
// fallback the whole quotation page crashes on older phones.
function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function emptyRow(slot: Slot, position: number): QuotationRow {
  return {
    id: uid(),
    slot,
    position,
    inventory_id: null,
    item_name: '',
    quantity: 1,
    unit_price: 0,
    amount: 0,
    locked: false,
    ai_reason: null,
    is_external: true,  // default to "free-form" until user picks from stock
  };
}

const DEFAULT_ROWS: QuotationRow[] = DEFAULT_SLOTS.map((s, i) => emptyRow(s, i));

// Local date in YYYY-MM-DD (no timezone surprises)
function todayISO(): string {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

const DEFAULT_HEADER: QuotationHeader = {
  customer_name: '',
  customer_address: '',
  customer_phone: '',
  customer_gst: '',
  status: 'draft',
  budget: null,
  notes: '',
  cgst_pct: 9,
  sgst_pct: 9,
  discount: 0,
  gst_mode: 'exclusive',
  show_gst_breakdown: true,
  pdf_profile_key: null,
  quote_date: undefined,  // set to todayISO() in initial state
};

interface Props {
  /** If provided, load an existing quotation for editing */
  loadId?: string;
}

export default function QuotationBuilder({ loadId }: Props) {
  const router = useRouter();

  // ----- state -----
  const [header, setHeader] = useState<QuotationHeader>({ ...DEFAULT_HEADER, quote_date: todayISO() });
  const [rows, setRows] = useState<QuotationRow[]>(DEFAULT_ROWS);
  const [inventory, setInventory] = useState<StockOption[]>([]);
  const [profile, setProfile] = useState<CustomerProfile>('OFFICE');
  const [budgetInput, setBudgetInput] = useState('');
  const [aiNotes, setAiNotes] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | undefined>(loadId);
  const [aiMeta, setAiMeta] = useState<{ model: string; ms: number } | null>(null);
  const [shop, setShop] = useState<ShopSettings | undefined>(undefined);
  const [profiles, setProfiles] = useState<PdfProfileSummary[]>([]);

  // ----- load inventory once -----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('inventory')
        .select('id, item_name, category, brand, price, quantity')
        .order('item_name', { ascending: true });
      if (!cancelled) setInventory((data ?? []) as StockOption[]);
      const s = await loadPdfProfile(supabase, header.pdf_profile_key);
      if (!cancelled) setShop(s);
    })();
    return () => { cancelled = true; };
    // header.pdf_profile_key intentionally not in deps — shop reload is handled by separate effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [header.pdf_profile_key]);

  // Load list of PDF profiles once, and pick a device default for brand-new quotes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const list = await listPdfProfiles(supabase);
      if (cancelled) return;
      setProfiles(list);
      // If this is a brand-new quote (no loadId, no pdf_profile_key yet),
      // pick the device default from localStorage, falling back to the DB default.
      if (!loadId && !header.pdf_profile_key && list.length > 0) {
        let chosen: string | null = null;
        try {
          chosen = typeof window !== 'undefined' ? localStorage.getItem('dc:pdf-profile-default') : null;
        } catch { /* localStorage blocked */ }
        if (!chosen || !list.find((p) => p.key === chosen)) {
          chosen = list.find((p) => p.is_default)?.key ?? list[0].key;
        }
        setHeader((h) => ({ ...h, pdf_profile_key: chosen }));
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- load existing quotation if loadId -----
  useEffect(() => {
    if (!loadId) return;
    (async () => {
      try {
        const res = await fetch(`/api/quotations/${loadId}`);
        const ct = res.headers.get('content-type') || '';
        const text = await res.text();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const json: any = (text && ct.includes('json')) ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
        if (!res.ok || !json) {
          throw new Error(
            json?.error ??
              (text.trim().startsWith('<')
                ? `Server returned HTML (status ${res.status}). Check the dev-server terminal for the real error.`
                : `HTTP ${res.status}: ${text.slice(0, 300)}`)
          );
        }
        setHeader({
          id: json.header.id,
          quote_number: json.header.quote_number,
          customer_name: json.header.customer_name ?? '',
          customer_address: json.header.customer_address ?? '',
          customer_phone: json.header.customer_phone ?? '',
          customer_gst: json.header.customer_gst ?? '',
          status: json.header.status,
          profile: json.header.profile,
          budget: json.header.budget,
          notes: json.header.notes ?? '',
          valid_until: json.header.valid_until,
          cgst_pct: Number(json.header.cgst_pct),
          sgst_pct: Number(json.header.sgst_pct),
          discount: Number(json.header.discount),
          gst_mode: (json.header.gst_mode as GstMode) ?? 'exclusive',
          show_gst_breakdown: json.header.show_gst_breakdown ?? true,
          pdf_profile_key: json.header.pdf_profile_key ?? null,
          quote_date: json.header.quote_date ?? (json.header.created_at ? String(json.header.created_at).slice(0, 10) : todayISO()),
        });
        setRows(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          json.items.map((i: any) => ({
            id: uid(),
            db_id: i.id,
            slot: i.slot,
            position: i.position,
            inventory_id: i.inventory_id,
            item_name: i.item_name,
            description: i.description ?? '',
            hsn_code: i.hsn_code ?? '',
            quantity: i.quantity,
            unit_price: Number(i.unit_price),
            amount: Number(i.amount),
            locked: i.locked,
            ai_reason: i.ai_reason,
            is_external: !!i.is_external,
          })),
        );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (e: any) {
        setError(formatHumanError(humanize("Couldn't load the quotation", e)));
      }
    })();
  }, [loadId]);

  // ----- derived totals (handles inclusive / exclusive GST) -----
  const totals = useMemo(() => {
    const lineSum = rows.reduce((s, r) => s + r.amount, 0);
    const totalGstPct = header.cgst_pct + header.sgst_pct;
    if (header.gst_mode === 'inclusive') {
      const gross = Math.max(0, lineSum - header.discount);
      const base = gross / (1 + totalGstPct / 100);
      const cgst = +(base * header.cgst_pct / 100).toFixed(2);
      const sgst = +(base * header.sgst_pct / 100).toFixed(2);
      return { subtotal: +base.toFixed(2), cgst, sgst, grand: +gross.toFixed(2) };
    }
    const subtotal = lineSum;
    const afterDiscount = Math.max(0, subtotal - header.discount);
    const cgst = +(afterDiscount * header.cgst_pct / 100).toFixed(2);
    const sgst = +(afterDiscount * header.sgst_pct / 100).toFixed(2);
    const grand = +(afterDiscount + cgst + sgst).toFixed(2);
    return { subtotal, cgst, sgst, grand };
  }, [rows, header.discount, header.cgst_pct, header.sgst_pct, header.gst_mode]);

  // ----- PDF helpers -----
  const buildPdfData = () => ({
    header: {
      quote_number: header.quote_number,
      customer_name: header.customer_name,
      customer_address: header.customer_address,
      customer_phone: header.customer_phone,
      customer_gst: header.customer_gst,
      status: header.status,
      cgst_pct: header.cgst_pct,
      sgst_pct: header.sgst_pct,
      discount: header.discount,
      gst_mode: header.gst_mode,
      show_gst_breakdown: header.show_gst_breakdown,
      pdf_profile_key: header.pdf_profile_key,
      valid_until: header.valid_until ?? null,
      notes: header.notes,
      // PDF uses the user-picked quote_date if set, else today
      created_at: header.quote_date ? header.quote_date + 'T00:00:00' : undefined,
    },
    items: rows
      .filter((r) => r.item_name.trim().length > 0)
      .map((r) => ({
        slot: r.slot,
        item_name: r.item_name,
        description: r.description ?? null,
        hsn_code: r.hsn_code ?? null,
        quantity: r.quantity,
        unit_price: r.unit_price,
        amount: r.amount,
        is_external: r.is_external,
      })),
    totals: { subtotal: totals.subtotal, cgst: totals.cgst, sgst: totals.sgst, grand: totals.grand },
  });

  const onDownload = async () => {
    if (!header.customer_name.trim()) {
      setError('Customer name is required for PDF generation');
      return;
    }
    if (rows.every((r) => !r.item_name.trim())) {
      setError('Add at least one line item before generating PDF');
      return;
    }
    setError(null);
    await downloadQuotationPDF(buildPdfData(), undefined, shop);
  };

  const onPrint = async () => {
    if (!header.customer_name.trim()) {
      setError('Customer name is required for PDF generation');
      return;
    }
    if (rows.every((r) => !r.item_name.trim())) {
      setError('Add at least one line item before printing');
      return;
    }
    setError(null);
    await printQuotationPDF(buildPdfData(), shop);
  };

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const onPreview = async () => {
    if (!header.customer_name.trim()) {
      setError('Customer name is required for PDF preview');
      return;
    }
    if (rows.every((r) => !r.item_name.trim())) {
      setError('Add at least one line item to preview');
      return;
    }
    setError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(await previewBlobUrl(buildPdfData(), shop));
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- row helpers -----
  // Standard update: any change recomputes amount = qty * unit_price
  const updateRow = (id: string, patch: Partial<QuotationRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const merged = { ...r, ...patch };
        merged.amount = +(merged.quantity * merged.unit_price).toFixed(2);
        return merged;
      }),
    );
  };

  // When the user edits the Amount field directly, back-solve the unit_price
  const updateRowAmount = (id: string, newAmount: number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const qty = r.quantity || 1;
        const unit_price = +(newAmount / qty).toFixed(2);
        return { ...r, amount: +newAmount.toFixed(2), unit_price };
      }),
    );
  };

  // Pick an item from inventory: fill name + price, mark as inventory-linked
  const onPickStock = (rowId: string, opt: StockOption | null) => {
    if (opt) {
      updateRow(rowId, {
        inventory_id: opt.id,
        item_name: opt.item_name,
        unit_price: opt.price,
        is_external: false,
      });
    } else {
      updateRow(rowId, { inventory_id: null, is_external: true });
    }
  };

  // Free-text edit: keep the inventory link (we don't auto-unlink on edit)
  const onItemTextChange = (rowId: string, text: string) => {
    updateRow(rowId, { item_name: text });
  };

  const toggleLock = (id: string) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, locked: !r.locked } : r)));

  const removeRow = (id: string) =>
    setRows((prev) => prev.filter((r) => r.id !== id).map((r, i) => ({ ...r, position: i })));

  const addRow = () =>
    setRows((prev) => [...prev, emptyRow('OTHER', prev.length)]);

  const resetToDefaultSlots = () => setRows(DEFAULT_ROWS);

  /**
   * Ref-based focus management for Enter-to-next-field navigation.
   * Each row input registers its element here under key = `${rowId}:${field}`.
   * focusField(rowId, field) finds the registered element and focuses + selects it.
   *
   * Why refs instead of DOM querySelector? React re-renders can lose focus mid-transition,
   * and DOM queries can race with React commits. refs + requestAnimationFrame is bulletproof.
   */
  const fieldRefs = useRef<Map<string, HTMLInputElement | null>>(new Map());

  const registerFieldRef = (rowId: string, field: string) => (el: HTMLInputElement | null) => {
    const key = `${rowId}:${field}`;
    if (el) fieldRefs.current.set(key, el);
    else fieldRefs.current.delete(key);
  };

  /** Field order within a row. */
  const FIELD_ORDER: Array<'item' | 'quantity' | 'unit_price' | 'amount'> = ['item', 'quantity', 'unit_price', 'amount'];

  /**
   * Move focus to the next field. Order: item → qty → rate → amount → next row's item.
   * Wrapped in requestAnimationFrame so any React re-render from the prior input
   * finishes before we try to focus (otherwise focus can be stolen by re-renders).
   */
  const focusNextField = (rowId: string, currentField: 'item' | 'quantity' | 'unit_price' | 'amount') => {
    const idx = FIELD_ORDER.indexOf(currentField);
    const nextField = FIELD_ORDER[idx + 1];

    const tryFocus = (key: string) => {
      const el = fieldRefs.current.get(key);
      if (el) {
        el.focus();
        // Number inputs: select content so typing replaces it (spreadsheet feel)
        try { el.select(); } catch { /* some browsers throw on number inputs */ }
        return true;
      }
      return false;
    };

    requestAnimationFrame(() => {
      if (nextField) {
        if (tryFocus(`${rowId}:${nextField}`)) return;
      }
      // No next field in row → next row's item
      const currentRowIdx = rows.findIndex((r) => r.id === rowId);
      const nextRow = rows[currentRowIdx + 1];
      if (nextRow) {
        tryFocus(`${nextRow.id}:item`);
      }
      // No next row → leave focus alone.
    });
  };

  // ------- Shift+N global shortcut handler (dispatched from AppShell) -------
  // Fresh blank quote by full page reload → 100% clean state.
  // If user has typed anything (customer name or any item), confirm before discarding.
  useEffect(() => {
    const onNewShortcut = () => {
      const hasCustomer = header.customer_name.trim().length > 0;
      const hasItems = rows.some((r) => r.item_name.trim().length > 0);
      const isDirty = hasCustomer || hasItems;

      // If quote is already saved AND nothing changed since load, no confirm needed
      // (simple heuristic — saved quotes are almost always "dirty" by this measure, but
      // saving means the data is safe in DB, so we still confirm to avoid surprise navigation).
      if (isDirty) {
        const ok = confirm(
          'Start a new quotation?\n\n' +
          'Any unsaved changes on this quote will be lost.\n' +
          '(If you already clicked Save, your work is safe in the database.)'
        );
        if (!ok) return;
      }
      // Full page reload guarantees a completely fresh QuotationBuilder state.
      window.location.href = '/quotation';
    };
    window.addEventListener('dc:new-quote-shortcut', onNewShortcut);
    return () => window.removeEventListener('dc:new-quote-shortcut', onNewShortcut);
  }, [header.customer_name, rows]);

  /**
   * Move focus to the PREVIOUS field. Reverse of focusNextField.
   * Field order backwards: amount → rate → qty → item → previous row's amount.
   * Triggered by pressing Esc in any row input.
   */
  const focusPrevField = (rowId: string, currentField: 'item' | 'quantity' | 'unit_price' | 'amount') => {
    const idx = FIELD_ORDER.indexOf(currentField);
    const prevField = idx > 0 ? FIELD_ORDER[idx - 1] : null;

    const tryFocus = (key: string) => {
      const el = fieldRefs.current.get(key);
      if (el) {
        el.focus();
        try { el.select(); } catch { /* number inputs may not support select */ }
        return true;
      }
      return false;
    };

    requestAnimationFrame(() => {
      if (prevField) {
        if (tryFocus(`${rowId}:${prevField}`)) return;
      }
      // At the first field (item) → jump to previous row's LAST field (amount)
      const currentRowIdx = rows.findIndex((r) => r.id === rowId);
      const prevRow = rows[currentRowIdx - 1];
      if (prevRow) {
        tryFocus(`${prevRow.id}:amount`);
      }
      // No previous row → leave focus alone.
    });
  };

  // ----- AI suggestion -----
  const runAI = async () => {
    setAiLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          budget: budgetInput ? parseInt(budgetInput, 10) : undefined,
          notes: aiNotes.trim() || undefined,
        }),
      });
      const text = await res.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let json: any = null;
      if (text) { try { json = JSON.parse(text); } catch {} }
      if (!res.ok) {
        const detail = json?.error ?? text?.slice(0, 300) ?? `HTTP ${res.status}`;
        throw new Error(detail);
      }

      const suggested: Array<{
        slot: Slot; item_name: string | null; inventory_id: string | null;
        unit_price: number; quantity: number; reason: string;
      }> = json.suggestion.items;

      setAiMeta({ model: json.meta.ai_model, ms: json.meta.ai_duration_ms });

      // Merge AI suggestions into rows. Rules:
      //   - Skip rows where `locked === true` (manual override protection)
      //   - For each slot the AI filled, update the first matching unlocked row
      setRows((prev) => {
        const next = [...prev];
        for (const sg of suggested) {
          if (!sg.inventory_id || !sg.item_name) continue;
          const idx = next.findIndex((r) => r.slot === sg.slot && !r.locked);
          if (idx === -1) continue;
          next[idx] = {
            ...next[idx],
            inventory_id: sg.inventory_id,
            item_name: sg.item_name,
            unit_price: sg.unit_price,
            quantity: sg.quantity,
            amount: +(sg.quantity * sg.unit_price).toFixed(2),
            ai_reason: sg.reason,
          };
        }
        return next;
      });

      setHeader((h) => ({
        ...h,
        profile,
        budget: budgetInput ? parseInt(budgetInput, 10) : null,
      }));

      setSuccess(`AI filled ${suggested.filter((s) => s.inventory_id).length} slots${json.suggestion.has_compromises ? ' (with compromises — review!)' : ''}.`);
      setTimeout(() => setSuccess(null), 5000);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setError(formatHumanError(humanize('AI Suggest failed', e)));
    } finally {
      setAiLoading(false);
    }
  };

  // ----- save -----
  const save = async (status: 'draft' | 'sent' = 'draft') => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (!header.customer_name.trim()) {
        throw new Error('Customer name is required');
      }
      const cleaned = rows
        .filter((r) => r.item_name.trim().length > 0)
        .map((r, i) => ({
          slot: r.slot,
          position: i,
          inventory_id: r.is_external ? null : r.inventory_id,
          item_name: r.item_name,
          description: r.description ?? '',
          hsn_code: r.hsn_code ?? '',
          quantity: r.quantity,
          unit_price: r.unit_price,
          amount: r.amount,
          locked: r.locked,
          ai_reason: r.ai_reason ?? null,
          is_external: !!r.is_external,
        }));

      if (cleaned.length === 0) {
        throw new Error('Add at least one line item before saving');
      }

      const res = await fetch('/api/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: savedId,
          header: { ...header, status },
          items: cleaned,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      const text = await res.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let json: any = null;
      if (text && ct.includes('json')) { try { json = JSON.parse(text); } catch {} }

      if (!res.ok || !json) {
        const isHtml = text.trim().startsWith('<');
        let detail: string;
        if (json?.error) {
          detail = json.error + (json.detail ? ' — ' + JSON.stringify(json.detail) : '');
        } else if (isHtml) {
          detail = `Server returned HTML (status ${res.status}). This usually means:\n` +
                     `1. The dev-server crashed on this request — check the terminal running \`npm run dev\` for the real error.\n` +
                     `2. The Day 3 schema (\`supabase/schema_day3.sql\`) wasn't applied — missing tables/functions.\n` +
                     `3. SUPABASE_SERVICE_ROLE_KEY is wrong in .env.local.`;
        } else {
          detail = `HTTP ${res.status}: ${text.slice(0, 300) || '(empty body)'}`;
        }
        throw new Error(detail);
      }

      setSavedId(json.quotation.id);
      setHeader((h) => ({ ...h, quote_number: json.quotation.quote_number, status: json.quotation.status }));
      setSuccess(`Saved as ${json.quotation.quote_number} (${json.quotation.status})`);
      if (!loadId) router.replace(`/quotation/${json.quotation.id}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setError(formatHumanError(humanize("Couldn't save the quotation", e)));
    } finally {
      setSaving(false);
    }
  };

  // ----- WhatsApp share -----
  const onShareWhatsApp = async () => {
    if (!header.customer_name.trim()) {
      setError('Customer name is required to share via WhatsApp.');
      return;
    }
    const items = rows.filter((r) => r.item_name.trim().length > 0);
    if (items.length === 0) {
      setError('Add at least one line item before sharing.');
      return;
    }
    setError(null);
    setSuccess(null);

    const shareData = {
      customer_name: header.customer_name,
      customer_phone: header.customer_phone,
      quote_number: header.quote_number,
      items,
      grand_total: totals.grand,
      shop_name: shop?.name,
      shop_phone: shop?.mobile || shop?.phone,
      gst_mode: header.gst_mode,
    };

    // ---------- MOBILE PATH — Web Share API (real PDF attaches) ----------
    // Build the PDF as a Blob (in memory, no download) and try the native
    // share sheet. Works on Android Chrome, installed PWAs, and iOS Safari 15+.
    try {
      const { blob, filename } = await buildQuotationPDFBlob(buildPdfData(), undefined, shop);
      const shared = await shareViaNativeShare(blob, filename, shareData);
      if (shared) {
        setSuccess('✅ Shared successfully. Pick WhatsApp from the share menu → pick contact → send.');
        setTimeout(() => setSuccess(null), 6000);
        return;
      }
    } catch (e) {
      console.warn('[share] Web Share API failed, falling back to download flow:', e);
    }

    // ---------- DESKTOP FALLBACK — download PDF + open WhatsApp Web ----------
    await downloadQuotationPDF(buildPdfData(), undefined, shop);
    setSuccess(
      '✅ PDF downloaded to your Downloads folder.\n' +
      '⚠️  In WhatsApp, tap the 📎 (attach) icon → Document → pick the PDF you just downloaded.'
    );
    setTimeout(() => {
      openWhatsApp(shareData);
    }, 400);
    setTimeout(() => setSuccess(null), 12000);
  };

  // ----- Duplicate -----
  const [duplicating, setDuplicating] = useState(false);
  const onDuplicate = async () => {
    if (!savedId) {
      setError('Save the quotation first before duplicating.');
      return;
    }
    setDuplicating(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${savedId}/duplicate`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      router.push(`/quotation/${json.id}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setError(formatHumanError(humanize("Couldn't duplicate the quotation", e)));
    } finally {
      setDuplicating(false);
    }
  };

  // ----- Delete -----
  const [deleting, setDeleting] = useState(false);
  const onDelete = async () => {
    if (!savedId) {
      setError('Nothing to delete — this quotation isn\'t saved yet.');
      return;
    }
    if (!confirm(`Delete quotation ${header.quote_number ?? ''}? This cannot be undone.`)) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${savedId}/delete`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      router.push('/quotation/history');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setError(formatHumanError(humanize("Couldn't delete the quotation", e)));
      setDeleting(false);
    }
  };

  // ----- Convert to Sale -----
  const [converting, setConverting] = useState(false);
  const convertToSale = async () => {
    if (!savedId) {
      setError('Save the quotation first before converting to sale.');
      return;
    }
    if (!confirm('Convert this quotation to a SALE? This will reduce inventory for every line item. This cannot be undone.')) {
      return;
    }
    setConverting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/quotations/${savedId}/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: header.notes ?? null }),
      });
      const text = await res.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let json: any = null;
      if (text) { try { json = JSON.parse(text); } catch {} }
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error ?? `HTTP ${res.status}: ${text.slice(0, 200)}`);
      }
      setHeader((h) => ({ ...h, status: 'accepted' }));
      const warn = json.warnings?.length ? ` Warnings: ${json.warnings.join(' | ')}` : '';
      setSuccess(`Converted to sale: ${json.decremented} items decremented, ${json.skipped} skipped.${warn}`);
      celebrate();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setError(formatHumanError(humanize("Couldn't convert to sale", e)));
    } finally {
      setConverting(false);
    }
  };

  // Friendly display date for the helper line
  const displayPickedDate = header.quote_date
    ? new Date(header.quote_date + 'T00:00').toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
      })
    : '';

  // ----- render -----
  return (
    <div className="space-y-6">
      {/* HEADER: Customer Info */}
      <section className="card p-5 md:p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-heading">Customer Details</h2>
          {header.quote_number && (
            <span className="font-mono text-xs bg-canvas-subtle border border-line px-3 py-1.5 rounded-lg">
              {header.quote_number} · <em className="not-italic text-ink-muted">{header.status}</em>
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="label">Customer Name *</label>
            <div className="mt-1">
              <CustomerAutocomplete
                value={header.customer_name}
                onChange={(v) => setHeader({ ...header, customer_name: v })}
                onPickCustomer={(c) => setHeader({
                  ...header,
                  customer_name: c.customer_name,
                  customer_phone: c.customer_phone ?? header.customer_phone,
                  customer_address: c.customer_address ?? header.customer_address,
                  customer_gst: c.customer_gst ?? header.customer_gst,
                })}
              />
            </div>
          </div>

          {/* === EDITABLE QUOTATION DATE === */}
          <div>
            <label className="label flex items-center justify-between">
              <span>Quotation Date</span>
              {header.status === 'accepted' && (
                <span className="text-[10px] normal-case tracking-normal text-status-warning font-medium">
                  🔒 Locked (sold)
                </span>
              )}
            </label>
            <input
              type="date"
              value={header.quote_date ?? todayISO()}
              disabled={header.status === 'accepted'}
              onChange={(e) => setHeader({ ...header, quote_date: e.target.value })}
              max="2099-12-31"
              className="input mt-1.5 w-full h-9"
              title={
                header.status === 'accepted'
                  ? 'Date is locked after Convert to Sale (accounting safety)'
                  : 'Pick any date — useful for back-dating or future-dating quotations'
              }
            />
            {header.quote_date && header.quote_date !== todayISO() && header.status !== 'accepted' && (
              <p className="text-[10px] text-ink-dim mt-1 italic">
                Not today's date — will print as <strong>{displayPickedDate}</strong>
              </p>
            )}
          </div>

          <Field label="Phone" value={header.customer_phone}
            onChange={(v) => setHeader({ ...header, customer_phone: v })} />
          <Field label="Address" value={header.customer_address}
            onChange={(v) => setHeader({ ...header, customer_address: v })} className="md:col-span-2" />
          <Field label="Customer GST (optional)" value={header.customer_gst}
            onChange={(v) => setHeader({ ...header, customer_gst: v })} />
          <Field label="Internal Notes" value={header.notes ?? ''}
            onChange={(v) => setHeader({ ...header, notes: v })} />
        </div>
      </section>

      {/* AI ASSISTANT */}
      <section className="card relative overflow-hidden p-5 md:p-6">
        <h2 className="section-heading flex items-center gap-2 mb-3">
          <Sparkles className="h-4 w-4" /> AI Assistant
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="label">Profile</label>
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
          <Field label="Budget (₹)" value={budgetInput} onChange={setBudgetInput} type="number" />
          <Field label="Notes for AI" value={aiNotes} onChange={setAiNotes}
            placeholder="e.g. needs to run AutoCAD" className="md:col-span-1" />
          <button
            type="button"
            disabled={aiLoading}
            onClick={runAI}
            className="btn-ai h-9 flex items-center justify-center gap-2"
          >
            <Sparkles className="h-4 w-4" />
            {aiLoading ? 'Thinking…' : 'AI Suggest'}
          </button>
        </div>
        {aiMeta && (
          <p className="mt-3 text-[11px] text-ink-faint flex items-center gap-2">
            Last AI run: <span className="font-mono">{aiMeta.model}</span> · {aiMeta.ms}ms ·
            Locked rows are protected from AI changes. 🔒
          </p>
        )}
      </section>

      {/* MESSAGES */}
      {error && (
        <div className="card border-status-danger-border bg-status-danger-bg p-3 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-status-danger flex-shrink-0 mt-0.5" />
          <pre className="text-xs text-status-danger/90 whitespace-pre-wrap break-words flex-1">{error}</pre>
          <button onClick={() => setError(null)} className="text-status-danger hover:text-status-danger text-lg leading-none">×</button>
        </div>
      )}
      {success && (
        <div className="card border-status-success-border bg-status-success-bg p-3 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-status-success" />
          <span className="text-sm text-status-success flex-1 whitespace-pre-line">{success}</span>
        </div>
      )}

      {/* LINE ITEMS TABLE */}
      <section className="card p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line-subtle px-5 py-4">
          <h2 className="section-heading">Configuration</h2>
          <div className="flex gap-2">
            <button onClick={resetToDefaultSlots} className="text-xs text-ink-muted hover:text-ink transition-colors flex items-center gap-1">
              <RotateCw className="h-3 w-3" /> Reset rows
            </button>
            <button onClick={addRow} className="text-xs text-dc-blue hover:text-dc-blue transition-colors flex items-center gap-1">
              <Plus className="h-3 w-3" /> Add row
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-canvas-subtle border-b border-line-subtle">
              <tr>
                <th className="px-3 py-2.5 w-8 text-left label">#</th>
                <th className="px-3 py-2.5 w-32 text-left label">Slot</th>
                <th className="px-3 py-2.5 text-left label">Item</th>
                <th className="px-3 py-2.5 w-16 text-right label">Qty</th>
                <th className="px-3 py-2.5 w-28 text-right label" title="Per-unit price. Editing recalculates Amount.">Rate</th>
                <th className="px-3 py-2.5 w-28 text-right label" title="Total amount. Editing back-solves Rate.">Amount</th>
                <th className="px-3 py-2.5 w-24"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {rows.map((row, i) => (
                <tr key={row.id} className={clsx(
                    'transition-colors hover:bg-canvas-subtle',
                    row.locked && 'bg-status-warning-bg'
                  )}>
                    <td className="px-3 py-2 text-center text-ink-faint tabular-nums font-mono text-xs">{i + 1}</td>
                    <td className="px-3 py-2">
                      <div className="relative inline-block group/slot">
                        <SlotPill slot={row.slot} className="pr-5 cursor-pointer" />
                        <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] opacity-60 group-hover/slot:opacity-100">▾</span>
                        <select
                          value={row.slot}
                          onChange={(e) => updateRow(row.id!, { slot: e.target.value as Slot })}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          title="Change slot"
                          aria-label="Change slot"
                        >
                          {SLOTS.filter((s) => s !== 'SPEAKER' || row.slot === 'SPEAKER').map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <ItemFieldEditable
                        options={inventory}
                        value={row.item_name}
                        inventoryId={row.inventory_id}
                        category={row.slot}
                        onTextChange={(text) => onItemTextChange(row.id!, text)}
                        onPickStock={(opt) => onPickStock(row.id!, opt)}
                        onEnterNext={() => focusNextField(row.id!, 'item')}
                        onEscapePrev={() => focusPrevField(row.id!, 'item')}
                        registerRef={registerFieldRef(row.id!, 'item')}
                      />
                      {row.ai_reason && (
                        <div className="text-[10px] text-dc-blue/90 mt-1 italic flex items-center gap-1">
                          ✨ {row.ai_reason}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" min={0} value={row.quantity}
                        ref={registerFieldRef(row.id!, 'quantity')}
                        onChange={(e) => updateRow(row.id!, { quantity: parseInt(e.target.value) || 0 })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); focusNextField(row.id!, 'quantity'); }
                          else if (e.key === 'Escape') { e.preventDefault(); focusPrevField(row.id!, 'quantity'); }
                        }}
                        className="input w-full h-8 text-right tabular-nums px-2 text-sm" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" min={0} step="0.01" value={row.unit_price}
                        ref={registerFieldRef(row.id!, 'unit_price')}
                        onChange={(e) => updateRow(row.id!, { unit_price: parseFloat(e.target.value) || 0 })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); focusNextField(row.id!, 'unit_price'); }
                          else if (e.key === 'Escape') { e.preventDefault(); focusPrevField(row.id!, 'unit_price'); }
                        }}
                        className="input w-full h-8 text-right tabular-nums px-2 text-sm"
                        title="Rate. Editing this auto-updates Amount." />
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" min={0} step="0.01" value={row.amount}
                        ref={registerFieldRef(row.id!, 'amount')}
                        onChange={(e) => updateRowAmount(row.id!, parseFloat(e.target.value) || 0)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); focusNextField(row.id!, 'amount'); }
                          else if (e.key === 'Escape') { e.preventDefault(); focusPrevField(row.id!, 'amount'); }
                        }}
                        className="input w-full h-8 text-right tabular-nums px-2 text-sm font-medium font-mono"
                        title="Amount. Editing this back-solves the Rate." />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => toggleLock(row.id!)}
                          title={row.locked ? 'Unlock (allow AI changes)' : 'Lock (protect from AI)'}
                          className={clsx('p-1.5 rounded-md transition-all', row.locked ? 'text-status-warning bg-status-warning-bg hover:bg-status-warning-bg' : 'text-ink-faint hover:text-ink-muted hover:bg-canvas-subtle')}>
                          {row.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        </button>
                        <button onClick={() => removeRow(row.id!)}
                          title="Remove row" className="p-1.5 rounded-md text-ink-faint hover:text-status-danger hover:bg-status-danger-bg transition-all">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* TOTALS */}
      <section className="card p-5 md:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* GST Controls */}
          <div>
            <h3 className="section-heading mb-3">Tax &amp; Discount</h3>

            {/* GST mode toggle */}
            <div className="mb-3">
              <label className="label">GST mode</label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <button type="button"
                  onClick={() => setHeader({ ...header, gst_mode: 'exclusive' })}
                  className={clsx(
                    'rounded-xl border px-3 py-2.5 text-sm text-left transition-all',
                    header.gst_mode === 'exclusive'
                      ? 'border-dc-blue/30 bg-dc-blue-soft text-dc-blue shadow-[0_0_0_3px_rgba(30,136,229,0.10)]'
                      : 'border-line bg-canvas-subtle hover:bg-canvas-muted text-ink-muted'
                  )}>
                  <div className="font-semibold">GST excluded</div>
                  <div className="text-[10px] opacity-70 mt-0.5">Pre-tax · GST added on top</div>
                </button>
                <button type="button"
                  onClick={() => setHeader({ ...header, gst_mode: 'inclusive' })}
                  className={clsx(
                    'rounded-xl border px-3 py-2.5 text-sm text-left transition-all',
                    header.gst_mode === 'inclusive'
                      ? 'border-dc-purple/30 bg-dc-purple-soft text-dc-blue shadow-[0_0_0_3px_rgba(126,87,194,0.10)]'
                      : 'border-line bg-canvas-subtle hover:bg-canvas-muted text-ink-muted'
                  )}>
                  <div className="font-semibold">GST included</div>
                  <div className="text-[10px] opacity-70 mt-0.5">Prices already contain GST</div>
                </button>
              </div>
            </div>

            <div className="mb-3">
              <label className="label">Show GST on PDF</label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <button type="button"
                  onClick={() => setHeader({ ...header, show_gst_breakdown: true })}
                  className={clsx(
                    'rounded-xl border px-3 py-2.5 text-sm text-left transition-all',
                    header.show_gst_breakdown
                      ? 'border-dc-blue/30 bg-dc-blue-soft text-dc-blue shadow-[0_0_0_3px_rgba(30,136,229,0.10)]'
                      : 'border-line bg-canvas-subtle hover:bg-canvas-muted text-ink-muted'
                  )}>
                  <div className="font-semibold">Show breakdown</div>
                  <div className="text-[10px] opacity-70 mt-0.5">Subtotal · CGST · SGST · Total</div>
                </button>
                <button type="button"
                  onClick={() => setHeader({ ...header, show_gst_breakdown: false })}
                  className={clsx(
                    'rounded-xl border px-3 py-2.5 text-sm text-left transition-all',
                    !header.show_gst_breakdown
                      ? 'border-dc-purple/30 bg-dc-purple-soft text-dc-blue shadow-[0_0_0_3px_rgba(126,87,194,0.10)]'
                      : 'border-line bg-canvas-subtle hover:bg-canvas-muted text-ink-muted'
                  )}>
                  <div className="font-semibold">Hide GST</div>
                  <div className="text-[10px] opacity-70 mt-0.5">Only Grand Total on PDF</div>
                </button>
              </div>
            </div>

            {profiles.length > 1 && (
              <div className="mb-3">
                <label className="label flex items-center justify-between">
                  <span>Print PDF as</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!header.pdf_profile_key) return;
                      try { localStorage.setItem('dc:pdf-profile-default', header.pdf_profile_key); } catch { /* ignore */ }
                      setSuccess(`This device will default to ${profiles.find((p) => p.key === header.pdf_profile_key)?.display_name ?? header.pdf_profile_key} for new quotes.`);
                      setTimeout(() => setSuccess(null), 3000);
                    }}
                    className="text-[10px] text-ink-muted hover:text-dc-blue transition-colors underline"
                    title="Remember this firm as the default on THIS device"
                  >
                    Set as device default
                  </button>
                </label>
                <select
                  value={header.pdf_profile_key ?? ''}
                  onChange={(e) => setHeader({ ...header, pdf_profile_key: e.target.value || null })}
                  className="input w-full mt-1.5 h-10"
                >
                  {profiles.map((p) => (
                    <option key={p.key} value={p.key}>{p.display_name}</option>
                  ))}
                </select>
                <p className="text-[10px] text-ink-faint mt-1">
                  Only affects the printed PDF (firm name, address, bank, GSTIN, UPI). Inventory + totals stay the same.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Discount (₹)" type="number" value={String(header.discount)}
                onChange={(v) => setHeader({ ...header, discount: parseFloat(v) || 0 })} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="CGST %" type="number" value={String(header.cgst_pct)}
                  onChange={(v) => setHeader({ ...header, cgst_pct: parseFloat(v) || 0 })} />
                <Field label="SGST %" type="number" value={String(header.sgst_pct)}
                  onChange={(v) => setHeader({ ...header, sgst_pct: parseFloat(v) || 0 })} />
              </div>
            </div>
          </div>

          {/* Totals */}
          <div>
            <h3 className="section-heading mb-3">Totals</h3>
            <dl className="space-y-1 text-sm">
              {header.gst_mode === 'inclusive' ? (
                <>
                  <TotalRow label="Gross (incl. GST)" value={totals.subtotal + totals.cgst + totals.sgst} />
                  {header.discount > 0 && <TotalRow label="Discount" value={-header.discount} />}
                  <TotalRow label="Taxable value" value={totals.subtotal} />
                  <TotalRow label={`CGST (${header.cgst_pct}%) incl.`} value={totals.cgst} />
                  <TotalRow label={`SGST (${header.sgst_pct}%) incl.`} value={totals.sgst} />
                </>
              ) : (
                <>
                  <TotalRow label="Subtotal" value={totals.subtotal} />
                  {header.discount > 0 && <TotalRow label="Discount" value={-header.discount} />}
                  <TotalRow label={`CGST (${header.cgst_pct}%)`} value={totals.cgst} />
                  <TotalRow label={`SGST (${header.sgst_pct}%)`} value={totals.sgst} />
                </>
              )}
              <div className="border-t border-line pt-2 mt-2">
                <TotalRow label="Grand Total" value={totals.grand} bold />
              </div>
              <div className="mt-4 p-3 rounded-lg bg-canvas-subtle border border-line-subtle text-xs text-ink-muted italic">
                <strong>In words:</strong> {numberToWordsIN(totals.grand)}
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* ACTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-3 sticky bottom-0 md:bottom-4 z-20 card-elevated p-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-3">
        <div className="text-[11px] text-ink-faint">
          {savedId ? `Editing ${header.quote_number}` : 'New quotation (unsaved)'}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={onPreview}
            className="btn-ghost h-9 flex items-center gap-2">
            <Eye className="h-4 w-4" /> Preview
          </button>
          <button onClick={onDownload}
            className="btn-ghost h-9 flex items-center gap-2">
            <Download className="h-4 w-4" /> Download PDF
          </button>
          <button onClick={onPrint}
            className="btn-ghost h-9 flex items-center gap-2">
            <Printer className="h-4 w-4" /> Print
          </button>
          <button onClick={onShareWhatsApp}
            className="h-9 px-3 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 text-white font-semibold shadow-[0_4px_16px_-2px_rgba(16,185,129,0.4)] hover:shadow-[0_6px_24px_-2px_rgba(16,185,129,0.55)] hover:-translate-y-px transition-all flex items-center gap-2"
            title="Downloads the PDF + opens WhatsApp with a pre-filled message">
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </button>
          <span className="w-px bg-slate-300 mx-1" />
          <button onClick={() => save('draft')} disabled={saving}
            className="btn-ghost h-9 flex items-center gap-2">
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Draft'}
          </button>
          <button onClick={() => save('sent')} disabled={saving}
            className="btn-success h-9 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Save &amp; Mark Sent
          </button>
          {savedId && header.status !== 'accepted' && (
            <button onClick={convertToSale} disabled={converting || saving}
              className="h-9 px-3 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 text-white font-semibold shadow-[0_4px_16px_-2px_rgba(245,158,11,0.4)] hover:shadow-[0_6px_24px_-2px_rgba(245,158,11,0.55)] hover:-translate-y-px transition-all flex items-center gap-2 disabled:opacity-50"
              title="Reduce inventory for every line item">
              <PackageCheck className="h-4 w-4" />
              {converting ? 'Converting…' : 'Convert to Sale'}
            </button>
          )}
          {header.status === 'accepted' && (
            <span className="inline-flex items-center gap-1 px-3 py-2 rounded bg-emerald-100 text-emerald-800 text-sm">
              <PackageCheck className="h-4 w-4" /> Sold
            </span>
          )}
          {savedId && (
            <>
              <span className="w-px bg-slate-300 mx-1" />
              <button onClick={onDuplicate} disabled={duplicating}
                className="btn-ghost h-9 flex items-center gap-2"
                title="Create a new draft with the same items">
                {duplicating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                Duplicate
              </button>
              {header.status !== 'accepted' && (
                <button onClick={onDelete} disabled={deleting}
                  className="btn-danger-ghost h-9 flex items-center gap-2">
                  {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Delete
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {previewUrl && (
        <PreviewModal url={previewUrl} onClose={() => { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }} />
      )}
    </div>
  );
}

function PreviewModal({ url, onClose }: { url: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
          <h3 className="font-semibold text-sm">PDF Preview</h3>
          <button onClick={onClose} className="text-sm text-slate-500 hover:text-slate-900">Close ×</button>
        </div>
        <iframe src={url} className="flex-1 w-full" title="PDF preview" />
      </div>
    </div>
  );
}

// ----- small helpers -----

function Field({
  label, value, onChange, type = 'text', placeholder, className,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; placeholder?: string; className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="input mt-1.5 w-full h-9"
      />
    </div>
  );
}

function TotalRow({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <div className={clsx('flex justify-between items-baseline', bold && 'text-base font-bold pt-2 mt-2 border-t border-line')}>
      <dt>{label}:</dt>
      <dd className="tabular-nums font-mono text-ink">₹{value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</dd>
    </div>
  );
}
