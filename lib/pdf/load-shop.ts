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
