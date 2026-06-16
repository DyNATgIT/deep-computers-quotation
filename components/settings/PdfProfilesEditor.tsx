'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Loader2, Save, AlertCircle, CheckCircle2 } from 'lucide-react';

interface PdfProfile {
  id: string;
  key: string;
  display_name: string;
  display_order: number;
  is_default: boolean;
  firm_name: string;
  tagline: string | null;
  address_line1: string | null;
  address_line2: string | null;
  phone: string | null;
  mobile: string | null;
  email: string | null;
  gstin: string | null;
  bank_name: string | null;
  bank_branch: string | null;
  bank_account_name: string | null;
  bank_account_no: string | null;
  bank_ifsc: string | null;
  upi_id: string | null;
  upi_payee_name: string | null;
  upi_show_on_pdf: boolean;
  authorised_for: string | null;
}

export default function PdfProfilesEditor() {
  const [profiles, setProfiles] = useState<PdfProfile[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load on mount
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/pdf-profiles');
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
        setProfiles(json.profiles ?? []);
        if (json.profiles?.length) {
          setActiveKey(json.profiles[0].key);
        }
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load PDF profiles');
      }
      setLoading(false);
    })();
  }, []);

  const active = profiles.find((p) => p.key === activeKey) ?? null;

  const updateActive = <K extends keyof PdfProfile>(key: K, value: PdfProfile[K]) => {
    if (!active) return;
    setProfiles((all) => all.map((p) => (p.key === active.key ? { ...p, [key]: value } : p)));
  };

  const save = async () => {
    if (!active) return;
    setSaving(true); setError(null); setSuccess(null);
    try {
      const { id: _id, key, ...rest } = active;
      void _id;
      const res = await fetch('/api/pdf-profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, updates: rest }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      setSuccess(`${active.display_name} saved.`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Save failed');
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="card p-6 flex items-center gap-2 text-ink-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading PDF profiles…
      </div>
    );
  }

  if (profiles.length === 0) {
    return (
      <div className="card p-4 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-status-warning flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-ink">No PDF profiles configured</p>
          <p className="text-xs text-ink-muted mt-1">
            Run <code className="px-1 py-0.5 bg-canvas-muted rounded">schema_pdf_profiles.sql</code> in Supabase SQL Editor to seed the default profiles.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-ink">PDF Profiles</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Different firm identities for the printed PDF. Inventory + history stay shared.
          </p>
        </div>
        {/* Tabs */}
        <div className="flex gap-2 flex-wrap">
          {profiles.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => { setActiveKey(p.key); setError(null); setSuccess(null); }}
              className={clsx(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                activeKey === p.key
                  ? 'bg-dc-blue text-white shadow-sm'
                  : 'bg-canvas-subtle text-ink-muted hover:bg-canvas-muted'
              )}
            >
              {p.display_name}
              {p.is_default && (
                <span className="ml-1.5 text-[9px] opacity-80">DEFAULT</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {active && (
        <>
          {/* Header / Identity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ProfileField label="Firm Name (printed on PDF)" value={active.firm_name}
              onChange={(v) => updateActive('firm_name', v)} />
            <ProfileField label="Display Name (in dropdown)" value={active.display_name}
              onChange={(v) => updateActive('display_name', v)} />
            <ProfileField label="Tagline" value={active.tagline ?? ''}
              onChange={(v) => updateActive('tagline', v)} />
            <ProfileField label="GSTIN" value={active.gstin ?? ''}
              onChange={(v) => updateActive('gstin', v)} />
            <ProfileField label="Address Line 1" value={active.address_line1 ?? ''}
              onChange={(v) => updateActive('address_line1', v)} />
            <ProfileField label="Address Line 2" value={active.address_line2 ?? ''}
              onChange={(v) => updateActive('address_line2', v)} />
            <ProfileField label="Phone (landline)" value={active.phone ?? ''}
              onChange={(v) => updateActive('phone', v)} />
            <ProfileField label="Mobile" value={active.mobile ?? ''}
              onChange={(v) => updateActive('mobile', v)} />
            <ProfileField label="Email" value={active.email ?? ''}
              onChange={(v) => updateActive('email', v)} />
            <ProfileField label="Authorised Signature Line" value={active.authorised_for ?? ''}
              onChange={(v) => updateActive('authorised_for', v)}
              hint="e.g. 'for DEEP COMPUTERS'" />
          </div>

          {/* Bank */}
          <div className="border-t border-line-subtle pt-4">
            <p className="section-heading mb-3">Bank Details</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ProfileField label="Bank Name" value={active.bank_name ?? ''}
                onChange={(v) => updateActive('bank_name', v)} />
              <ProfileField label="Branch" value={active.bank_branch ?? ''}
                onChange={(v) => updateActive('bank_branch', v)} />
              <ProfileField label="A/c Name" value={active.bank_account_name ?? ''}
                onChange={(v) => updateActive('bank_account_name', v)} />
              <ProfileField label="A/c Number" value={active.bank_account_no ?? ''}
                onChange={(v) => updateActive('bank_account_no', v)} />
              <ProfileField label="IFSC" value={active.bank_ifsc ?? ''}
                onChange={(v) => updateActive('bank_ifsc', v)} />
            </div>
          </div>

          {/* UPI */}
          <div className="border-t border-line-subtle pt-4">
            <p className="section-heading mb-3">UPI Payment QR</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ProfileField label="UPI ID (VPA)" value={active.upi_id ?? ''}
                onChange={(v) => updateActive('upi_id', v)}
                hint="e.g. yourname@ybl" />
              <ProfileField label="UPI Payee Name" value={active.upi_payee_name ?? ''}
                onChange={(v) => updateActive('upi_payee_name', v)} />
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={active.upi_show_on_pdf}
                onChange={(e) => updateActive('upi_show_on_pdf', e.target.checked)} />
              Show UPI QR on this profile&apos;s PDF
            </label>
          </div>

          {/* Default toggle */}
          <div className="border-t border-line-subtle pt-4">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={active.is_default}
                onChange={(e) => updateActive('is_default', e.target.checked)}
                className="mt-1" />
              <span>
                <span className="font-semibold">Use as global default</span>
                <span className="block text-xs text-ink-muted mt-0.5">
                  New quotes default to this profile on devices that haven&apos;t set their own preference.
                  Only one profile can be the global default.
                </span>
              </span>
            </label>
          </div>

          {/* Errors / Success */}
          {error && (
            <div className="rounded-lg border border-status-danger-border bg-status-danger-bg px-3 py-2 text-sm text-status-danger flex items-start gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" /> {error}
            </div>
          )}
          {success && (
            <div className="rounded-lg border border-status-success-border bg-status-success-bg px-3 py-2 text-sm text-status-success flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" /> {success}
            </div>
          )}

          {/* Save */}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="btn-brand flex items-center gap-2"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save {active.display_name}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ProfileField({
  label, value, onChange, hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input mt-1.5 w-full h-10"
      />
      {hint && <p className="text-[10px] text-ink-faint mt-1">{hint}</p>}
    </div>
  );
}
