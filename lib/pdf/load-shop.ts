/**
 * Load shop settings from Supabase. Falls back to defaults in shop-config.ts
 * if the DB row doesn't exist.
 */
import { SHOP as DEFAULT_SHOP } from './shop-config';

export type ShopSettings = typeof DEFAULT_SHOP & {
  default_cgst_pct?: number;
  default_sgst_pct?: number;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rowToShop(row: any): ShopSettings {
  return {
    name: row.shop_name ?? DEFAULT_SHOP.name,
    tagline: row.tagline ?? DEFAULT_SHOP.tagline,
    address: [row.address_line1 ?? '', row.address_line2 ?? ''].filter(Boolean),
    phone: row.phone ?? '',
    mobile: row.mobile ?? '',
    email: row.email ?? '',
    gstin: row.gstin ?? '',
    hsn_default: row.hsn_default ?? '8471',
    bank: {
      name: row.bank_name ?? '',
      branch: row.bank_branch ?? '',
      account_name: row.shop_name ?? DEFAULT_SHOP.name,
      account_no: row.bank_account_no ?? '',
      ifsc: row.bank_ifsc ?? '',
    },
    authorised_for: row.authorised_for ?? `for ${row.shop_name ?? DEFAULT_SHOP.name}`,
    brand_footer: row.brand_footer?.length ? row.brand_footer : DEFAULT_SHOP.brand_footer,
    terms: row.terms?.length ? row.terms : DEFAULT_SHOP.terms,
    default_cgst_pct: row.default_cgst_pct != null ? Number(row.default_cgst_pct) : 9,
    default_sgst_pct: row.default_sgst_pct != null ? Number(row.default_sgst_pct) : 9,
    // UPI fields (added in schema_upi.sql migration)
    upi_id: row.upi_id ?? DEFAULT_SHOP.upi_id ?? '',
    upi_payee_name: row.upi_payee_name ?? row.shop_name ?? DEFAULT_SHOP.upi_payee_name ?? '',
    upi_show_on_pdf: row.upi_show_on_pdf ?? true,
    upi_show_amount_qr: row.upi_show_amount_qr ?? true,
  };
}

export async function loadShopSettings(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
): Promise<ShopSettings> {
  try {
    const { data, error } = await supabase
      .from('shop_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (error || !data) return DEFAULT_SHOP as ShopSettings;
    return rowToShop(data);
  } catch {
    return DEFAULT_SHOP as ShopSettings;
  }
}

// ============================================================
// PDF Profiles — multi-firm support
// ============================================================

export interface PdfProfileSummary {
  key: string;
  display_name: string;
  is_default: boolean;
}

/** List all available PDF profiles (for the dropdown in QuotationBuilder). */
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
 * Load a specific PDF profile by key (e.g. 'dc' or 'dcp') and return it
 * in the same ShopSettings shape that buildQuotationPDF expects.
 * Falls back to loadShopSettings() if the profile doesn't exist.
 */
export async function loadPdfProfile(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  profileKey: string | null | undefined,
): Promise<ShopSettings> {
  // No key → use the legacy shop_settings (backwards compat)
  if (!profileKey) return loadShopSettings(supabase);

  try {
    const { data, error } = await supabase
      .from('pdf_profiles')
      .select('*')
      .eq('key', profileKey)
      .maybeSingle();
    if (error || !data) return loadShopSettings(supabase);

    // Map pdf_profiles row → ShopSettings shape
    return {
      name: data.firm_name || DEFAULT_SHOP.name,
      tagline: data.tagline || DEFAULT_SHOP.tagline,
      address: [data.address_line1 ?? '', data.address_line2 ?? ''].filter(Boolean),
      phone: data.phone ?? '',
      mobile: data.mobile ?? '',
      email: data.email ?? '',
      gstin: data.gstin ?? '',
      hsn_default: DEFAULT_SHOP.hsn_default,
      bank: {
        name: data.bank_name ?? '',
        branch: data.bank_branch ?? '',
        account_name: data.bank_account_name || data.firm_name || DEFAULT_SHOP.name,
        account_no: data.bank_account_no ?? '',
        ifsc: data.bank_ifsc ?? '',
      },
      authorised_for: data.authorised_for || `for ${data.firm_name || DEFAULT_SHOP.name}`,
      brand_footer: DEFAULT_SHOP.brand_footer,
      terms: DEFAULT_SHOP.terms,
      default_cgst_pct: 9,
      default_sgst_pct: 9,
      upi_id: data.upi_id ?? '',
      upi_payee_name: data.upi_payee_name || data.firm_name || DEFAULT_SHOP.name,
      upi_show_on_pdf: data.upi_show_on_pdf ?? true,
      upi_show_amount_qr: true,
    };
  } catch {
    return loadShopSettings(supabase);
  }
}
