import type { Slot } from './inventory';

export const QUOTATION_STATUSES = ['draft', 'sent', 'accepted', 'rejected', 'expired'] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export type GstMode = 'inclusive' | 'exclusive';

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
  amount: number;                        // qty * unit_price (auto OR manually set)
  locked: boolean;
  ai_reason?: string | null;
  is_external: boolean;                  // true = ordered from another seller, not in our inventory
  supplier_name?: string;
  supplier_cost?: number;                // our cost (private, never shown on PDF)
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
  gst_mode: GstMode;                     // 'exclusive' = add GST on top; 'inclusive' = prices already contain GST
  show_gst_breakdown: boolean;           // if false, PDF shows only Grand Total (hides Subtotal/CGST/SGST)
  pdf_profile_key: string | null;        // which firm identity to print under ('dc', 'dcp', ...). Null = use device default.
  quote_date?: string;                   // YYYY-MM-DD; editable for drafts/sent, frozen on Convert to Sale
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
