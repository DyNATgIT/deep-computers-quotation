/**
 * Load PDF profile (firm identity) from Supabase.
 *
 * Single source of truth: the `pdf_profiles` table.
 * Each profile = one printable identity (firm name, address, bank, GSTIN, UPI, terms, etc.)
 *
 * `loadShopSettings()` is kept as a thin wrapper around `loadPdfProfile('dc')`
 * for backwards compatibility with older code paths. New code should call
 * `loadPdfProfile(key)` directly.
 */
import { SHOP as DEFAULT_SHOP } from './shop-config';

export type ShopSettings = typeof DEFAULT_SHOP & {
  bank: typeof DEFAULT_SHOP.bank & { account_type?: string };
  default_cgst_pct?: number;
  default_sgst_pct?: number;
  pdf_template?: 'standard' | 'doctor-pc';
  logo_url?: string;
};

export interface PdfProfileSummary {
  key: string;
  display_name: string;
  is_default: boolean;
}

/** List all available PDF profiles (for the dropdown in QuotationBuilder + the Settings tab switcher). */
export async function listPdfProfiles(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
): Promise<PdfProfileSummary[]> {
  try {
    const { data, error } = await supabase
      .from('pdf_profiles')
      .select('key, display_name, is_default')
      .order('display_order', { ascending: true });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

/**
 * Load a PDF profile by key (e.g. 'dc' or 'dcp') and return it in the
 * ShopSettings shape that buildQuotationPDF expects.
 * Null/empty key resolves to 'dc' (the conventional default).
 */
export async function loadPdfProfile(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  profileKey: string | null | undefined,
): Promise<ShopSettings> {
  const key = profileKey || 'dc';

  try {
    const { data, error } = await supabase
      .from('pdf_profiles')
      .select('*')
      .eq('key', key)
      .maybeSingle();
    if (error || !data) {
      // If 'dc' itself is missing, fall back to compile-time defaults so the
      // PDF still renders something rather than crashing.
      return DEFAULT_SHOP as ShopSettings;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const row: any = data;
    return {
      name: row.firm_name || DEFAULT_SHOP.name,
      tagline: row.tagline || DEFAULT_SHOP.tagline,
      address: [row.address_line1 ?? '', row.address_line2 ?? ''].filter(Boolean),
      phone: row.phone ?? '',
      mobile: row.mobile ?? '',
      email: row.email ?? '',
      gstin: row.gstin ?? '',
      hsn_default: row.hsn_default ?? '8471',
      bank: {
        name: row.bank_name ?? '',
        branch: row.bank_branch ?? '',
        account_name: row.bank_account_name || row.firm_name || DEFAULT_SHOP.name,
        account_no: row.bank_account_no ?? '',
        ifsc: row.bank_ifsc ?? '',
        account_type: row.bank_account_type ?? '',
      },
      pdf_template: row.pdf_template === 'doctor-pc' ? 'doctor-pc' : 'standard',
      logo_url: row.logo_url ?? '',
      authorised_for: row.authorised_for || `for ${row.firm_name || DEFAULT_SHOP.name}`,
      brand_footer: row.brand_footer?.length ? row.brand_footer : DEFAULT_SHOP.brand_footer,
      terms: row.terms?.length ? row.terms : DEFAULT_SHOP.terms,
      default_cgst_pct: row.default_cgst_pct != null ? Number(row.default_cgst_pct) : 9,
      default_sgst_pct: row.default_sgst_pct != null ? Number(row.default_sgst_pct) : 9,
      upi_id: row.upi_id ?? '',
      upi_payee_name: row.upi_payee_name || row.firm_name || DEFAULT_SHOP.name,
      upi_show_on_pdf: row.upi_show_on_pdf ?? true,
      upi_show_amount_qr: row.upi_show_amount_qr ?? true,
      customer_label: row.customer_label || 'BILLED TO',
    };
  } catch {
    return DEFAULT_SHOP as ShopSettings;
  }
}

/**
 * Backwards-compatible alias. Always loads the 'dc' profile.
 * Prefer `loadPdfProfile(key)` in new code.
 */
export async function loadShopSettings(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
): Promise<ShopSettings> {
  return loadPdfProfile(supabase, 'dc');
}
