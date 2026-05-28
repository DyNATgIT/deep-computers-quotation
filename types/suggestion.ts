import type { Slot } from './inventory';

/**
 * The 5 standard customer profiles. "CUSTOM" means the user typed their own
 * free-text requirement and we trust them to describe the use case.
 */
export const CUSTOMER_PROFILES = [
  'OFFICE',
  'GAMING',
  'VIDEO_EDITING',
  'STUDENT',
  'WORKSTATION',
  'CUSTOM',
] as const;

export type CustomerProfile = (typeof CUSTOMER_PROFILES)[number];

export const PROFILE_LABELS: Record<CustomerProfile, string> = {
  OFFICE:         'Office / Business',
  GAMING:         'Gaming',
  VIDEO_EDITING:  'Video / Photo Editing',
  STUDENT:        'Student / Home Use',
  WORKSTATION:    'Professional Workstation',
  CUSTOM:         'Custom Requirement',
};

export interface SuggestionRequest {
  profile: CustomerProfile;
  budget?: number;          // INR
  notes?: string;           // free-text additional requirements
  /** If true, prefer recently restocked / high-margin items (Day 5) */
  preferHighMargin?: boolean;
}

export interface SuggestedItem {
  slot: Slot;
  item_name: string | null;   // null = AI couldn't fill this slot
  inventory_id: string | null;
  unit_price: number;
  quantity: number;
  reason: string;
  warning?: string;           // e.g. "compromise pick — only option in stock"
}

export interface SuggestionResponse {
  configuration_name: string;
  items: SuggestedItem[];
  total_price: number;
  expert_note: string;
  /** Slots the AI deliberately left empty (not requested or no stock) */
  empty_slots: Slot[];
  /** True if AI had to compromise (over budget, no ideal parts, etc.) */
  has_compromises: boolean;
}
