/**
 * All shop-specific branding for the PDF lives here.
 * Edit these constants to rebrand the PDF letterhead.
 *
 * (Day 5 could turn this into a settings page stored in Supabase.)
 */
export const SHOP = {
  name: 'DEEP COMPUTERS',
  tagline: 'Sales · Service · Networking · AMC',
  address: [
    '163, Rama Complex, Near Axis Bank,',
    'Hoshangabad Road, Bhopal (MP) - 462026',
  ],
  phone: '0755-4275365',
  mobile: '+91-98XXXXXXXX',         // ← put your actual number
  email: 'deepcomputers@example.com',
  gstin: '23AAFPW3448R1ZZ',
  hsn_default: '8471',               // computer parts — change if needed
  bank: {
    name: 'Axis Bank',
    branch: 'Hoshangabad Road, Bhopal',
    account_name: 'DEEP COMPUTERS',
    account_no: 'XXXXXXXXXXX',
    ifsc: 'UTIB0000XXX',
  },
  // Top-right "Authorised Signature" label
  authorised_for: 'for DEEP COMPUTERS',
  // Brands you stock — used for the footer strip
  brand_footer: [
    'INTEL', 'AMD', 'NVIDIA', 'SAMSUNG', 'HP', 'DELL',
    'LENOVO', 'ASUS', 'GIGABYTE', 'CORSAIR', 'LOGITECH', 'EPSON',
  ],
  // Standard T&Cs
  terms: [
    'Prices quoted are valid for 7 days from the date of this quotation.',
    'Payment: 100% advance / on delivery (please confirm before order).',
    'Warranty: As per manufacturer\'s standard policy.',
    'Goods once sold will not be taken back / exchanged.',
    'Delivery: Subject to stock availability at the time of order.',
    'Subject to BHOPAL jurisdiction only.',
  ],
};
