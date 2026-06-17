/**
 * Compile-time defaults for shop branding.
 * In production, these are overridden by `shop_settings` from the DB
 * via `loadShopSettings()` in load-shop.ts.
 */
export const SHOP = {
  name: 'DEEP COMPUTERS',
  tagline: 'Sales · Service · Networking · AMC',
  address: [
    '163, Rama Complex, Near Axis Bank,',
    'Hoshangabad Road, Bhopal (MP) - 462026',
  ],
  phone: '0755-4275365',
  mobile: '+91-98XXXXXXXX',
  email: 'deepcomputers@example.com',
  gstin: '23AAFPW3448R1ZZ',
  hsn_default: '8471',
  bank: {
    name: 'Axis Bank',
    branch: 'Hoshangabad Road, Bhopal',
    account_name: 'DEEP COMPUTERS',
    account_no: 'XXXXXXXXXXX',
    ifsc: 'UTIB0000XXX',
  },
  authorised_for: 'for DEEP COMPUTERS',
  brand_footer: [
    'INTEL', 'AMD', 'NVIDIA', 'SAMSUNG', 'HP', 'DELL',
    'LENOVO', 'ASUS', 'GIGABYTE', 'CORSAIR', 'LOGITECH', 'EPSON',
  ],
  terms: [
    'Prices quoted are valid for 7 days from the date of this quotation.',
    'Payment: 100% advance / on delivery (please confirm before order).',
    'Warranty: As per manufacturer\'s standard policy.',
    'Goods once sold will not be taken back / exchanged.',
    'Delivery: Subject to stock availability at the time of order.',
    'Subject to BHOPAL jurisdiction only.',
  ],
  // UPI payment QR
  upi_id: 'Q424157405@ybl',
  upi_payee_name: 'DEEP COMPUTERS',
  upi_show_on_pdf: true,
  upi_show_amount_qr: true,
  customer_label: 'BILLED TO',
};
