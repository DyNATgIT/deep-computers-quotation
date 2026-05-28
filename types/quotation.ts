import type { Slot } from './inventory';

export const QUOTATION_STATUSES = ['draft', 'sent', 'accepted', 'rejected', 'expired'] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export interface QuotationRow {
  id?: string;                           // local UI id (uuid) before save
  db_id?: string;                        // server id once saved
  slot: Slot;
  position: number;
  inventory_id: string | null;
  item_name: string;
  description?: string;
  hsn_code?: string;
  quantity: number;
  unit_price: number;
  amount: number;                        // qty * unit_price
  locked: boolean;
  ai_reason?: string | null;
}

export interface QuotationHeader {
  id?: string;
  quote_number?: string;
  customer_name: string;
  customer_address: string;
  customer_phone: string;
  customer_gst: string;
  status: QuotationStatus;
  profile?: string;
  budget?: number | null;
  notes?: string;
  valid_until?: string | null;
  cgst_pct: number;
  sgst_pct: number;
  discount: number;
}

export interface QuotationFull {
  header: QuotationHeader;
  items: QuotationRow[];
  totals: {
    subtotal: number;
    cgst_amount: number;
    sgst_amount: number;
    grand_total: number;
  };
}
