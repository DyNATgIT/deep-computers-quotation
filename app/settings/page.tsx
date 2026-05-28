'use client';

import { useEffect, useState } from 'react';
import { Save, AlertTriangle, CheckCircle2, Plus, X } from 'lucide-react';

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
  authorised_for: string;
  terms: string[];
  brand_footer: string[];
  default_cgst_pct: number;
  default_sgst_pct: number;
}

const EMPTY: Settings = {
  shop_name: '', tagline: '', address_line1: '', address_line2: '',
  phone: '', mobile: '', email: '', gstin: '', hsn_default: '8471',
  bank_name: '', bank_branch: '', bank_account_no: '', bank_ifsc: '',
  authorised_for: '', terms: [], brand_footer: [],
  default_cgst_pct: 9, default_sgst_pct: 9,
};

export default function SettingsPage() {
  const [s, setS] = useState<Settings>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/settings');
        const text = await res.text();
        const json: any = text ? JSON.parse(text) : null;
        if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
        if (json?.settings) {
          setS({
            ...EMPTY,
            ...json.settings,
            default_cgst_pct: Number(json.settings.default_cgst_pct ?? 9),
            default_sgst_pct: Number(json.settings.default_sgst_pct ?? 9),
            terms: json.settings.terms ?? [],
            brand_footer: json.settings.brand_footer ?? [],
          });
        }
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s),
      });
      const text = await res.text();
      const json: any = text ? JSON.parse(text) : null;
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      setSuccess('Settings saved. New PDFs will use these values immediately.');
      setTimeout(() => setSuccess(null), 4000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const updateArrayItem = (key: 'terms' | 'brand_footer', i: number, v: string) =>
    setS((prev) => ({ ...prev, [key]: prev[key].map((x, idx) => (idx === i ? v : x)) }));
  const addArrayItem = (key: 'terms' | 'brand_footer') =>
    setS((prev) => ({ ...prev, [key]: [...prev[key], ''] }));
  const removeArrayItem = (key: 'terms' | 'brand_footer', i: number) =>
    setS((prev) => ({ ...prev, [key]: prev[key].filter((_, idx) => idx !== i) }));

  if (loading) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 pb-24">
      <header>
        <h1 className="text-2xl font-bold">Shop Settings</h1>
        <p className="text-sm text-slate-600 mt-1">
          These values appear on every PDF quotation. Changes take effect immediately for new PDFs.
        </p>
      </header>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span className="flex-1 whitespace-pre-wrap">{error}</span>
        </div>
      )}
      {success && (
        <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {success}
        </div>
      )}

      <Section title="Shop Identity">
        <Field label="Shop Name *" value={s.shop_name} onChange={(v) => setS({ ...s, shop_name: v })} />
        <Field label="Tagline" value={s.tagline} onChange={(v) => setS({ ...s, tagline: v })} />
        <Field label="Address Line 1" value={s.address_line1} onChange={(v) => setS({ ...s, address_line1: v })} />
        <Field label="Address Line 2" value={s.address_line2} onChange={(v) => setS({ ...s, address_line2: v })} />
      </Section>

      <Section title="Contact">
        <Field label="Phone (landline)" value={s.phone} onChange={(v) => setS({ ...s, phone: v })} />
        <Field label="Mobile" value={s.mobile} onChange={(v) => setS({ ...s, mobile: v })} />
        <Field label="Email" type="email" value={s.email} onChange={(v) => setS({ ...s, email: v })} />
        <Field label="GSTIN" value={s.gstin} onChange={(v) => setS({ ...s, gstin: v })} />
      </Section>

      <Section title="Banking (for the PDF footer)">
        <Field label="Bank Name" value={s.bank_name} onChange={(v) => setS({ ...s, bank_name: v })} />
        <Field label="Branch" value={s.bank_branch} onChange={(v) => setS({ ...s, bank_branch: v })} />
        <Field label="Account No." value={s.bank_account_no} onChange={(v) => setS({ ...s, bank_account_no: v })} />
        <Field label="IFSC" value={s.bank_ifsc} onChange={(v) => setS({ ...s, bank_ifsc: v })} />
      </Section>

      <Section title="Tax Defaults">
        <Field label="Default HSN code" value={s.hsn_default} onChange={(v) => setS({ ...s, hsn_default: v })} />
        <Field label="Default CGST %" type="number"
          value={String(s.default_cgst_pct)}
          onChange={(v) => setS({ ...s, default_cgst_pct: parseFloat(v) || 0 })} />
        <Field label="Default SGST %" type="number"
          value={String(s.default_sgst_pct)}
          onChange={(v) => setS({ ...s, default_sgst_pct: parseFloat(v) || 0 })} />
        <Field label="Authorised for (signature line)" value={s.authorised_for}
          onChange={(v) => setS({ ...s, authorised_for: v })} />
      </Section>

      <Section title="Terms & Conditions">
        <div className="md:col-span-2 space-y-2">
          {s.terms.map((t, i) => (
            <div key={i} className="flex gap-2">
              <span className="text-xs text-slate-400 w-5 pt-2 text-right">{i + 1}.</span>
              <input value={t} onChange={(e) => updateArrayItem('terms', i, e.target.value)}
                className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-sm" />
              <button onClick={() => removeArrayItem('terms', i)}
                className="text-slate-400 hover:text-red-600 p-1"><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button onClick={() => addArrayItem('terms')}
            className="text-xs text-brand-accent hover:underline flex items-center gap-1">
            <Plus className="h-3 w-3" /> Add term
          </button>
        </div>
      </Section>

      <Section title="Brand Footer Strip">
        <div className="md:col-span-2 space-y-2">
          <p className="text-xs text-slate-500">These appear in the dark band at the very bottom of the PDF.</p>
          {s.brand_footer.map((b, i) => (
            <div key={i} className="flex gap-2">
              <input value={b} onChange={(e) => updateArrayItem('brand_footer', i, e.target.value.toUpperCase())}
                className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-sm font-mono" />
              <button onClick={() => removeArrayItem('brand_footer', i)}
                className="text-slate-400 hover:text-red-600 p-1"><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button onClick={() => addArrayItem('brand_footer')}
            className="text-xs text-brand-accent hover:underline flex items-center gap-1">
            <Plus className="h-3 w-3" /> Add brand
          </button>
        </div>
      </Section>

      <div className="fixed bottom-4 right-4 z-30">
        <button onClick={save} disabled={saving}
          className="rounded-lg bg-brand-accent px-5 py-3 text-sm font-medium text-white shadow-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold uppercase text-slate-500 mb-3">{title}</h2>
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
      <label className="text-xs font-medium text-slate-700">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" />
    </div>
  );
}
