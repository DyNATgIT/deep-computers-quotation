'use client';

import { useEffect, useState } from 'react';
import { Save, AlertTriangle, CheckCircle2, Plus, X, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import NotificationToggle from '@/components/NotificationToggle';
import { createClient } from '@/lib/supabase-browser';
import { listPdfProfiles, type PdfProfileSummary } from '@/lib/pdf/load-shop';

interface Settings {
  shop_name: string;
  tagline: string;
  address_line1: string;
  address_line2: string;
  phone: string;
  mobile: string;
  email: string;
  gstin: string;
  hsn_default: string;
  bank_name: string;
  bank_branch: string;
  bank_account_no: string;
  bank_ifsc: string;
  bank_account_type: string;
  authorised_for: string;
  terms: string[];
  brand_footer: string[];
  default_cgst_pct: number;
  default_sgst_pct: number;
  upi_id: string;
  upi_payee_name: string;
  upi_show_on_pdf: boolean;
  upi_show_amount_qr: boolean;
  customer_label: string;
}

const EMPTY: Settings = {
  shop_name: '', tagline: '', address_line1: '', address_line2: '',
  phone: '', mobile: '', email: '', gstin: '', hsn_default: '8471',
  bank_name: '', bank_branch: '', bank_account_no: '', bank_ifsc: '', bank_account_type: '',
  authorised_for: '', terms: [], brand_footer: [],
  default_cgst_pct: 9, default_sgst_pct: 9,
  upi_id: '', upi_payee_name: '',
  upi_show_on_pdf: true, upi_show_amount_qr: true,
  customer_label: 'BILLED TO',
};

export default function SettingsPage() {
  const [profiles, setProfiles] = useState<PdfProfileSummary[]>([]);
  const [activeKey, setActiveKey] = useState<string>('dc');
  const [s, setS] = useState<Settings>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  // 1. Load list of profiles once
  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const list = await listPdfProfiles(supabase);
      setProfiles(list);
      if (list.length > 0) {
        // Default to the global-default profile if present, else first
        const defaultKey = list.find((p) => p.is_default)?.key ?? list[0].key;
        setActiveKey(defaultKey);
      }
    })();
  }, []);

  // 2. Load settings whenever the active profile changes
  useEffect(() => {
    if (!activeKey) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/settings?key=${encodeURIComponent(activeKey)}`);
        const text = await res.text();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const json: any = text ? JSON.parse(text) : null;
        if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
        if (cancelled) return;
        if (json?.settings) {
          setS({ ...EMPTY, ...json.settings });
        } else {
          setS(EMPTY);
        }
        setDirty(false);
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Load failed');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeKey]);

  const switchTo = (key: string) => {
    if (dirty) {
      const ok = confirm('You have unsaved changes. Switch profiles and discard?');
      if (!ok) return;
    }
    setActiveKey(key);
  };

  const update = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    setS((prev) => ({ ...prev, [k]: v }));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/settings?key=${encodeURIComponent(activeKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s),
      });
      const text = await res.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const json: any = text ? JSON.parse(text) : null;
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      const name = profiles.find((p) => p.key === activeKey)?.display_name ?? activeKey;
      setSuccess(`${name} saved. New PDFs printed under "${name}" will use these values immediately.`);
      setDirty(false);
      setTimeout(() => setSuccess(null), 4000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const updateArrayItem = (key: 'terms' | 'brand_footer', i: number, v: string) => {
    setS((prev) => ({ ...prev, [key]: prev[key].map((x, idx) => (idx === i ? v : x)) }));
    setDirty(true);
  };
  const addArrayItem = (key: 'terms' | 'brand_footer') => {
    setS((prev) => ({ ...prev, [key]: [...prev[key], ''] }));
    setDirty(true);
  };
  const removeArrayItem = (key: 'terms' | 'brand_footer', i: number) => {
    setS((prev) => ({ ...prev, [key]: prev[key].filter((_, idx) => idx !== i) }));
    setDirty(true);
  };

  const activeProfile = profiles.find((p) => p.key === activeKey);

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto space-y-7 pb-24 animate-fade-in">
      <header>
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-ink">Shop Settings</h1>
        <p className="text-sm text-ink-muted mt-1">
          These values appear on every PDF quotation. Pick a firm tab below to edit its details.
        </p>
      </header>

      {/* Profile tab switcher */}
      {profiles.length > 0 && (
        <div className="card p-2 flex flex-wrap gap-1">
          {profiles.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => switchTo(p.key)}
              className={clsx(
                'px-4 py-2.5 rounded-lg text-sm font-semibold transition-all flex-1 sm:flex-initial',
                activeKey === p.key
                  ? 'bg-dc-blue text-white shadow-sm'
                  : 'bg-canvas-subtle text-ink-muted hover:bg-canvas-muted hover:text-ink'
              )}
            >
              {p.display_name}
              {p.is_default && (
                <span className="ml-1.5 text-[9px] opacity-80 align-middle">DEFAULT</span>
              )}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="card border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span className="flex-1 whitespace-pre-wrap">{error}</span>
        </div>
      )}
      {success && (
        <div className="card border-status-success-border bg-status-success-bg p-3 text-sm text-status-success flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-status-success" /> {success}
        </div>
      )}

      <div>
        <h2 className="section-heading mb-4">Notifications</h2>
        <NotificationToggle />
      </div>

      {loading ? (
        <div className="card p-8 flex items-center gap-2 text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading {activeProfile?.display_name ?? 'profile'}…
        </div>
      ) : (
        <>
          <Section title={`Firm Identity — ${activeProfile?.display_name ?? activeKey}`}>
            <Field label="Firm Name *" value={s.shop_name} onChange={(v) => update('shop_name', v)} />
            <Field label="Tagline" value={s.tagline} onChange={(v) => update('tagline', v)} />
            <Field label="Address Line 1" value={s.address_line1} onChange={(v) => update('address_line1', v)} />
            <Field label="Address Line 2" value={s.address_line2} onChange={(v) => update('address_line2', v)} />
          </Section>

          <Section title="Contact">
            <Field label="Phone (landline)" value={s.phone} onChange={(v) => update('phone', v)} />
            <Field label="Mobile" value={s.mobile} onChange={(v) => update('mobile', v)} />
            <Field label="Email" type="email" value={s.email} onChange={(v) => update('email', v)} />
            <Field label="GSTIN" value={s.gstin} onChange={(v) => update('gstin', v)} />
          </Section>

          <Section title="Banking (for the PDF footer)">
            <Field label="Bank Name" value={s.bank_name} onChange={(v) => update('bank_name', v)} />
            <Field label="Branch" value={s.bank_branch} onChange={(v) => update('bank_branch', v)} />
            <Field label="Account No." value={s.bank_account_no} onChange={(v) => update('bank_account_no', v)} />
            <Field label="IFSC" value={s.bank_ifsc} onChange={(v) => update('bank_ifsc', v)} />
            <Field label="Account Type (saved only; not printed)" value={s.bank_account_type} onChange={(v) => update('bank_account_type', v)} />
          </Section>

          <Section title="Tax Defaults">
            <Field label="Default HSN code" value={s.hsn_default} onChange={(v) => update('hsn_default', v)} />
            <Field label="Default CGST %" type="number"
              value={String(s.default_cgst_pct)}
              onChange={(v) => update('default_cgst_pct', parseFloat(v) || 0)} />
            <Field label="Default SGST %" type="number"
              value={String(s.default_sgst_pct)}
              onChange={(v) => update('default_sgst_pct', parseFloat(v) || 0)} />
            <Field label="Authorised for (signature line)" value={s.authorised_for}
              onChange={(v) => update('authorised_for', v)} />
            <Field label='PDF "Billed To" label' value={s.customer_label}
              onChange={(v) => update('customer_label', v)} />
          </Section>

          <Section title="UPI Payment (QR on every PDF)">
            <Field label="UPI ID (VPA)" value={s.upi_id}
              onChange={(v) => update('upi_id', v)} />
            <Field label="Payee Name (shown when customer scans)" value={s.upi_payee_name}
              onChange={(v) => update('upi_payee_name', v)} />
            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-start gap-2 p-3 rounded-lg border border-line hover:bg-canvas-subtle cursor-pointer transition-colors">
                <input type="checkbox"
                  checked={s.upi_show_on_pdf}
                  onChange={(e) => update('upi_show_on_pdf', e.target.checked)}
                  className="mt-0.5" />
                <span className="text-sm">
                  <span className="font-medium block">Show UPI QR on PDFs</span>
                  <span className="text-xs text-ink-muted">Master toggle for this firm. Uncheck to hide all QRs.</span>
                </span>
              </label>
              <label className="flex items-start gap-2 p-3 rounded-lg border border-line hover:bg-canvas-subtle cursor-pointer transition-colors">
                <input type="checkbox"
                  checked={s.upi_show_amount_qr}
                  onChange={(e) => update('upi_show_amount_qr', e.target.checked)}
                  className="mt-0.5"
                  disabled={!s.upi_show_on_pdf} />
                <span className="text-sm">
                  <span className="font-medium block">Pre-fill amount in QR</span>
                  <span className="text-xs text-ink-muted">Customer scans → app opens with the grand total. Just tap pay.</span>
                </span>
              </label>
            </div>
            {s.upi_id && (
              <div className="md:col-span-2 mt-1 p-3 rounded-lg bg-dc-blue-soft border border-dc-blue/20 text-xs text-dc-blue">
                ✓ UPI QR will appear on every PDF printed as <strong>{activeProfile?.display_name ?? activeKey}</strong>: <code className="font-mono font-semibold">{s.upi_id}</code>
                {s.upi_show_amount_qr ? ' with the exact amount pre-filled' : ' as an open-amount QR'}.
              </div>
            )}
          </Section>

          <Section title="Terms & Conditions">
            <div className="md:col-span-2 space-y-2">
              {s.terms.map((t, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-xs text-ink-faint w-5 pt-2 text-right font-mono">{i + 1}.</span>
                  <input value={t} onChange={(e) => updateArrayItem('terms', i, e.target.value)}
                    className="input flex-1 h-9" />
                  <button onClick={() => removeArrayItem('terms', i)}
                    className="text-ink-faint hover:text-status-danger p-1 transition-colors"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <button onClick={() => addArrayItem('terms')}
                className="text-xs text-dc-blue hover:text-dc-blue transition-colors flex items-center gap-1">
                <Plus className="h-3 w-3" /> Add term
              </button>
            </div>
          </Section>

          <Section title="Brand Footer Strip">
            <div className="md:col-span-2 space-y-2">
              <p className="text-xs text-ink-faint">These appear in the band at the very bottom of the PDF.</p>
              {s.brand_footer.map((b, i) => (
                <div key={i} className="flex gap-2">
                  <input value={b} onChange={(e) => updateArrayItem('brand_footer', i, e.target.value.toUpperCase())}
                    className="input flex-1 h-9 font-mono" />
                  <button onClick={() => removeArrayItem('brand_footer', i)}
                    className="text-ink-faint hover:text-status-danger p-1 transition-colors"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <button onClick={() => addArrayItem('brand_footer')}
                className="text-xs text-dc-blue hover:text-dc-blue transition-colors flex items-center gap-1">
                <Plus className="h-3 w-3" /> Add brand
              </button>
            </div>
          </Section>

          <div className="fixed bottom-4 right-4 z-30">
            <button onClick={save} disabled={saving || !dirty}
              className={clsx(
                'h-12 px-5 text-base shadow-2xl flex items-center gap-2 rounded-xl font-semibold transition-all',
                dirty && !saving
                  ? 'btn-brand'
                  : 'bg-canvas-muted text-ink-faint cursor-not-allowed'
              )}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving…' : `Save ${activeProfile?.display_name ?? 'Profile'}`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 md:p-6">
      <h2 className="section-heading mb-4">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{children}</div>
    </section>
  );
}

function Field({
  label, value, onChange, type = 'text',
}: {
  label: string; value: string; onChange: (v: string) => void; type?: string;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className="input mt-1.5 w-full h-9" />
    </div>
  );
}
