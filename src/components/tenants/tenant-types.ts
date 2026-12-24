import type { UploadDocType } from "../../lib/image-upload";

export type TenantStatus = "pending" | "active" | "moved_out" | "rejected";

export type TenantSummary = {
  total: number;
  pending: number;
  active: number;
  moved_out: number;
  rejected: number;
};

export type HostelSummary = {
  id: string;
  name: string;
  location: string;
};

export type TenantSortOption =
  | "none"
  | "room_number"
  | "name"
  | "join_date"
  | "profile_completion"
  | "rent_amount";

export type PendingBreakdownItem = {
  monthLabel: string;
  start: string;
  end: string;
  occupiedDays: number;
  daysInMonth: number;
  amount: number;
  isPartial: boolean;
};

export type TenantPaymentCoverage = {
  status: "paid" | "pending";
  coveredTill: string | null;
  pendingFrom: string | null;
  pendingTo: string | null;
  pendingAmount: number;
  pendingBreakdown: PendingBreakdownItem[];
};

export type PaymentHistoryItem = {
  id: string;
  amount: number;
  month: string;
  billing_start: string | null;
  billing_end: string | null;
  status: "paid" | "disputed";
  method: string | null;
  receipt_number: string | null;
  notes: string | null;
  paid_at: string | null;
  paid_on: string;
  created_at: string;
  tenant_name: string;
  room_number: string | null;
  hostel_name: string;
  hostel_address: string | null;
  hostel_city: string | null;
  hostel_state: string | null;
  hostel_pincode: string | null;
  hostel_billing_address: string | null;
  hostel_gst_number: string | null;
  hostel_pan_number: string | null;
};

export type TenantRow = {
  id: string;
  hostel_id: string;
  hostel_name: string;
  hostel_location: string | null;
  room_id: string | null;
  room_number: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  status: TenantStatus;
  first_activated_at: string | null;
  profile_photo_url?: string | null;
  has_profile_photo?: boolean;
  profile_completion_percentage: number;
  agreed_rent_amount: number | null;
  security_deposit: number | null;
  security_deposit_returned: number | null;
  join_date: string | null;
  rent_start_date: string | null;
  move_out_date: string | null;
  covered_till: string | null;
  coverageUnavailable?: boolean;
  created_at: string;
  updated_at: string;
};

export type TenantProfileDetail = Omit<TenantRow, "covered_till" | "coverageUnavailable" | "has_profile_photo"> & {
  hostel_address: string | null;
  gender: string | null;
  phone_verified: boolean;
  occupation_type: string | null;
  institution_name: string | null;
  govt_id_type: string | null;
  govt_id_last4: string | null;
  aadhar_last4: string | null;
  profile_photo_url: string | null;
  govt_id_front_url: string | null;
  govt_id_back_url: string | null;
  alternate_id_url: string | null;
  document_presence: Record<UploadDocType, boolean>;
  profile_completion_missing: string[];
};

export type RoomSummary = {
  id: string;
  room_number: string;
  status: string;
  capacity: number;
  occupancy: number;
};
