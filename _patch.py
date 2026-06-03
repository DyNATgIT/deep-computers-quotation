# -*- coding: utf-8 -*-
with open('components/quotation/QuotationBuilder.tsx', 'r', encoding='utf-8') as f:
    s = f.read()

# 1) Helper
needle = "const DEFAULT_HEADER: QuotationHeader = {"
inject = """function todayISO(): string {
  // Local date in YYYY-MM-DD (no timezone surprises)
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

const DEFAULT_HEADER: QuotationHeader = {"""
assert needle in s
s = s.replace(needle, inject)

# 2) Default header
old = """  gst_mode: 'exclusive',
};"""
new = """  gst_mode: 'exclusive',
  quote_date: undefined,
};"""
assert old in s
s = s.replace(old, new)

# 3) Init
old = """  const [header, setHeader] = useState<QuotationHeader>(DEFAULT_HEADER);"""
new = """  const [header, setHeader] = useState<QuotationHeader>({ ...DEFAULT_HEADER, quote_date: todayISO() });"""
assert old in s
s = s.replace(old, new)

# 4) Loader
old = """          notes: json.header.notes ?? '',
          valid_until: json.header.valid_until,
          cgst_pct: Number(json.header.cgst_pct),
          sgst_pct: Number(json.header.sgst_pct),
          discount: Number(json.header.discount),
          gst_mode: (json.header.gst_mode as GstMode) ?? 'exclusive',
        });"""
new = """          notes: json.header.notes ?? '',
          valid_until: json.header.valid_until,
          cgst_pct: Number(json.header.cgst_pct),
          sgst_pct: Number(json.header.sgst_pct),
          discount: Number(json.header.discount),
          gst_mode: (json.header.gst_mode as GstMode) ?? 'exclusive',
          quote_date: json.header.quote_date ?? (json.header.created_at ? String(json.header.created_at).slice(0, 10) : todayISO()),
        });"""
assert old in s
s = s.replace(old, new)

# 5) PDF data
old = """      cgst_pct: header.cgst_pct,
      sgst_pct: header.sgst_pct,
      discount: header.discount,
      gst_mode: header.gst_mode,
      valid_until: header.valid_until ?? null,
      notes: header.notes,
      created_at: undefined as string | undefined,
    },"""
new = """      cgst_pct: header.cgst_pct,
      sgst_pct: header.sgst_pct,
      discount: header.discount,
      gst_mode: header.gst_mode,
      valid_until: header.valid_until ?? null,
      notes: header.notes,
      created_at: header.quote_date ? header.quote_date + 'T00:00:00' : undefined,
    },"""
assert old in s
s = s.replace(old, new)

# 6) Insert the date picker field
old = """          <Field label="Phone" value={header.customer_phone}
            onChange={(v) => setHeader({ ...header, customer_phone: v })} />"""

new = """          <div>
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
              title={header.status === 'accepted'
                ? 'Date is locked after Convert to Sale (accounting safety)'
                : 'Pick any date — useful for back-dating or future-dating quotations'}
            />
            {header.quote_date && header.quote_date !== todayISO() && header.status !== 'accepted' && (
              <p className="text-[10px] text-ink-dim mt-1 italic">
                Not today's date — will print as <strong>{new Date(header.quote_date + 'T00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
              </p>
            )}
          </div>

          <Field label="Phone" value={header.customer_phone}
            onChange={(v) => setHeader({ ...header, customer_phone: v })} />"""
assert old in s
s = s.replace(old, new)

with open('components/quotation/QuotationBuilder.tsx', 'w', encoding='utf-8') as f:
    f.write(s)
print("OK")
