"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatDateInIndia } from "../../../lib/date";
import {
  Building2,
  Camera,
  CheckCircle2,
  FileImage,
  IndianRupee,
  Loader2,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card, CardContent } from "../../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { DatePicker } from "../../../components/ui/DatePicker";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  RecordPaymentModal,
} from "../../../components/payments/RecordPaymentModal";
import { calculateDirectoryCoverage, toISODate } from "../../../lib/tenant-directory";
import { printInvoice } from "../../../lib/invoice";
import { cn } from "../../../lib/utils";
import { processImageForUpload, type UploadDocType } from "../../../lib/image-upload";
import { TenantsSearchToolbar } from "../../../components/tenants/TenantsSearchToolbar";
import { TenantPaymentHistoryDialog } from "../../../components/tenants/TenantPaymentHistoryDialog";
import { TenantPendingInfoDialog } from "../../../components/tenants/TenantPendingInfoDialog";
import { TenantsSummary } from "../../../components/tenants/TenantsSummary";
import { TenantsTabs } from "../../../components/tenants/TenantsTabs";
import { STATUS_OPTIONS } from "../../../components/tenants/tenant-constants";
import type {
  HostelSummary,
  PaymentHistoryItem,
  TenantSortOption,
  TenantPaymentCoverage,
  TenantStatus,
} from "../../../components/tenants/tenant-types";

type TenantRow = {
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

type RoomSummary = {
  id: string;
  room_number: string;
  status: string;
  capacity: number;
  occupancy: number;
};

type TenantsResponse = {
  tenants: TenantRow[];
  summary: {
    total: number;
    pending: number;
    active: number;
    moved_out: number;
    rejected: number;
  };
  hostels: HostelSummary[];
  roomsByHostel: Record<string, RoomSummary[]>;
  paymentCoverageAvailable: boolean;
  total: number;
  propertyStatusCounts?: Record<string, { name: string; total: number; pending: number; active: number; moved_out: number }>;
};

type TenantDraft = {
  fullName: string;
  phone: string;
  status: TenantStatus;
  roomId: string | null;
  agreedRentAmount: string;
  securityDeposit: string;
  securityDepositReturned: string;
  joinDate: string;
  rentStartDate: string;
  moveOutDate: string;
};

type TenantProfileDetail = {
  id: string;
  hostel_id: string;
  hostel_name: string;
  hostel_location: string | null;
  room_id: string | null;
  room_number: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  phone_verified: boolean;
  status: TenantStatus;
  occupation_type: string | null;
  institution_name: string | null;
  govt_id_type: string | null;
  govt_id_last4: string | null;
  aadhar_last4: string | null;
  profile_photo_url: string | null;
  govt_id_front_url: string | null;
  govt_id_back_url: string | null;
  alternate_id_url: string | null;
  profile_completion_percentage: number;
  profile_completion_missing: string[];
  agreed_rent_amount: number | null;
  security_deposit: number | null;
  security_deposit_returned: number | null;
  join_date: string | null;
  rent_start_date: string | null;
  move_out_date: string | null;
  first_activated_at: string | null;
  created_at: string;
  updated_at: string;
};

type ApprovalDraft = {
  roomId: string;
  agreedRentAmount: string;
  securityDeposit: string;
  joinDate: string;
  rentStartDate: string;
};

type ReviewEditDraft = {
  fullName: string;
  phone: string;
  occupationType: string;
  institutionName: string;
  aadharNumber: string;
};

const STATUS_CHIP_CLASS: Record<TenantStatus, string> = {
  pending:
    "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300",
  active:
    "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300",
  moved_out:
    "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-500/40 dark:bg-slate-500/15 dark:text-slate-300",
  rejected:
    "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300",
};

const AVATAR_BG: Record<TenantStatus, string> = {
  pending: "from-amber-400 to-orange-500",
  active: "from-emerald-400 to-teal-500",
  moved_out: "from-slate-400 to-slate-500",
  rejected: "from-rose-400 to-rose-600",
};

const AVATAR_STATUS_DOT: Record<TenantStatus, string> = {
  pending: "bg-amber-500",
  active: "bg-emerald-500",
  moved_out: "bg-slate-500",
  rejected: "bg-rose-500",
};

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  const withoutCountryCode =
    digits.length > 10 && digits.startsWith("91") ? digits.slice(2) : digits;
  return withoutCountryCode.slice(0, 10);
}

function normalizeRentInput(value: string) {
  const cleaned = value.replace(/[^\d.]/g, "");
  const [whole = "", ...fractionParts] = cleaned.split(".");
  const fraction = fractionParts.join("").slice(0, 2);

  if (!whole && !fraction) {
    return "";
  }

  if (fractionParts.length === 0) {
    return whole;
  }

  return `${whole || "0"}.${fraction}`;
}

function formatDate(date: string | null) {
  return formatDateInIndia(date, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusLabel(status: TenantStatus) {
  return status.replace("_", " ");
}

function formatCurrency(amount: number | null) {
  if (!amount || amount <= 0) {
    return "-";
  }

  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatAmount(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

const TENANTS_PER_PAGE = 10;

type PaymentHistorySummary = {
  totalPaid: number;
  disputedAmount: number;
  total: number;
};

async function loadProfilePhotos(tenants: TenantRow[], signal: AbortSignal) {
  const ids = tenants.filter((tenant) => tenant.has_profile_photo).map((tenant) => tenant.id);
  if (!ids.length) return null;

  const search = new URLSearchParams({ view: "photos", ids: ids.join(",") });
  const response = await fetch("/api/tenants?" + search, { cache: "no-store", signal });
  if (!response.ok) return null;
  const { photos } = (await response.json()) as { photos: Record<string, string> };
  return photos;
}

type TenantListSession = {
  key: string;
  abort: AbortController;
  pending: boolean;
  lastPage: number;
  nextBatch?: Promise<TenantsResponse | null>;
};

async function fetchTenantBatch(query: string, page: number, signal: AbortSignal) {
  const params = new URLSearchParams(query);
  if (params.get("view") === "directory") params.set("page", String(page));
  const response = await fetch("/api/tenants?" + params, { cache: "no-store", signal });
  const payload = (await response.json()) as TenantsResponse | { error?: string };
  if (!response.ok) {
    throw new Error(("error" in payload && payload.error) || "Could not load tenants.");
  }
  return payload as TenantsResponse;
}

export default function OwnerTenantsPage() {
  const listSession = useRef<TenantListSession | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [initialLoad, setInitialLoad] = useState<{ key: string; status: "loading" | "ready" | "error" } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [profilePhotos, setProfilePhotos] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<TenantsResponse["summary"]>({
    total: 0,
    pending: 0,
    active: 0,
    moved_out: 0,
    rejected: 0,
  });
  const [hostels, setHostels] = useState<HostelSummary[]>([]);
  const [roomsByHostel, setRoomsByHostel] = useState<
    Record<string, RoomSummary[]>
  >({});

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [hostelFilter, setHostelFilter] = useState<string>("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    "all" | "paid" | "pending"
  >("all");
  const [sortOption, setSortOption] = useState<TenantSortOption>("room_number");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [revision, refresh] = useState(0);
  const [propertyStatusCounts, setPropertyStatusCounts] = useState<NonNullable<TenantsResponse["propertyStatusCounts"]>>({});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, TenantDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deleteTenant, setDeleteTenant] = useState<TenantRow | null>(null);
  const [deleteConfirmationName, setDeleteConfirmationName] = useState("");
  const [deletingTenantId, setDeletingTenantId] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewTenant, setReviewTenant] = useState<TenantProfileDetail | null>(
    null,
  );
  const [reviewEditing, setReviewEditing] = useState(false);
  const [reviewEditSaving, setReviewEditSaving] = useState(false);
  const [reviewUploading, setReviewUploading] = useState<UploadDocType | null>(
    null,
  );
  const [reviewEditDraft, setReviewEditDraft] = useState<ReviewEditDraft>({
    fullName: "",
    phone: "",
    occupationType: "",
    institutionName: "",
    aadharNumber: "",
  });
  const [approveSaving, setApproveSaving] = useState(false);
  const [approvalDraft, setApprovalDraft] = useState<ApprovalDraft>({
    roomId: "",
    agreedRentAmount: "",
    securityDeposit: "",
    joinDate: "",
    rentStartDate: "",
  });

  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [recordPaymentTenantId, setRecordPaymentTenantId] = useState<
    string | null
  >(null);
  const [recordPaymentLoading, setRecordPaymentLoading] = useState(false);
  const [recordPaymentExistingPayments, setRecordPaymentExistingPayments] =
    useState<
      Array<{ tenant_id: string; month: string; billing_end?: string | null }>
    >([]);

  const [paymentHistoryOpen, setPaymentHistoryOpen] = useState(false);
  const [paymentHistoryTenant, setPaymentHistoryTenant] =
    useState<TenantRow | null>(null);
  const [paymentHistoryItems, setPaymentHistoryItems] = useState<
    PaymentHistoryItem[]
  >([]);
  const [paymentHistorySummary, setPaymentHistorySummary] =
    useState<PaymentHistorySummary>({
      totalPaid: 0,
      disputedAmount: 0,
      total: 0,
    });
  const [paymentHistoryLoading, setPaymentHistoryLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"tenants" | "summary">("tenants");
  const [pendingInfoOpen, setPendingInfoOpen] = useState(false);
  const [pendingInfoTenant, setPendingInfoTenant] = useState<TenantRow | null>(
    null,
  );
  const [pendingInfoDetail, setPendingInfoDetail] =
    useState<TenantPaymentCoverage | null>(null);

  const paymentCoverageByTenant = useMemo(() => {
    return calculateDirectoryCoverage(tenants.filter((tenant) => !tenant.coverageUnavailable), toISODate(new Date()));
  }, [tenants]);

  const trimmedSearchQuery = searchQuery.trim();
  const query = new URLSearchParams(activeTab === "summary" ? { view: "summary" } : {
    view: "directory", q: trimmedSearchQuery, status: statusFilter,
    page_size: String(TENANTS_PER_PAGE),
    hostel_id: hostelFilter, payment_status: paymentStatusFilter, sort: sortOption, today: toISODate(new Date()),
  }).toString();
  const listKey = query + ":" + revision;
  const initialStatus = initialLoad?.key === listKey ? initialLoad.status : "loading";
  const hasMore = activeTab === "tenants" && initialStatus === "ready" && page * TENANTS_PER_PAGE < total;

  const loadTenants = useCallback(async (nextPage = 1) => {
    const session = listSession.current;
    if (!session || session.key !== listKey || session.pending || session.abort.signal.aborted) return;

    const { signal } = session.abort;
    const append = nextPage > 1;
    if (append && nextPage !== session.lastPage + 1) return;
    session.pending = true;
    setMoreError(false);
    if (append) setLoadingMore(true);
    else {
      setInitialLoad({ key: listKey, status: "loading" });
      setLoadingMore(false);
      setProfilePhotos({});
    }

    try {
      const preparedBatch = append ? await session.nextBatch : null;
      session.nextBatch = undefined;
      if (signal.aborted) return;
      const payload = preparedBatch ?? await fetchTenantBatch(query, nextPage, signal);
      if (signal.aborted) return;
      const coverageUnavailable = payload.paymentCoverageAvailable === false;
      if (coverageUnavailable) {
        toast.error("Could not load payment status.");
        if (paymentStatusFilter !== "all") {
          setPaymentStatusFilter("all");
          return;
        }
      }

      if (payload.summary) setSummary(payload.summary);
      if (payload.propertyStatusCounts) setPropertyStatusCounts(payload.propertyStatusCounts);
      if (payload.tenants) {
        const batch = coverageUnavailable
          ? payload.tenants.map((tenant) => ({ ...tenant, coverageUnavailable: true }))
          : payload.tenants;
        setTenants((previous) => {
          if (!append) return batch;
          const byId = new Map(previous.map((tenant) => [tenant.id, tenant]));
          for (const tenant of batch) byId.set(tenant.id, tenant);
          return [...byId.values()];
        });
        setTotal(payload.total);
        session.lastPage = nextPage;
        setPage(nextPage);
        void loadProfilePhotos(batch, signal).then((photos) => {
          if (photos && !signal.aborted) setProfilePhotos((previous) => ({ ...previous, ...photos }));
        }).catch(() => {
          // Leave initials in place if photos are unavailable.
        });
      }
      setHostels(payload.hostels ?? []);
      setRoomsByHostel((previous) => append
        ? { ...previous, ...payload.roomsByHostel }
        : payload.roomsByHostel ?? {});
      if (!append) setInitialLoad({ key: listKey, status: "ready" });
      if (activeTab === "tenants" && nextPage * TENANTS_PER_PAGE < payload.total) {
        // Keep only the next batch ready; retry on demand if prefetch fails.
        session.nextBatch = fetchTenantBatch(query, nextPage + 1, signal).catch(() => null);
      }
    } catch (error) {
      if (signal.aborted) return;
      if (append) setMoreError(true);
      else {
        setInitialLoad({ key: listKey, status: "error" });
        toast.error(error instanceof Error ? error.message : "Could not load tenants.");
      }
    } finally {
      session.pending = false;
      if (append && !signal.aborted) setLoadingMore(false);
    }
  }, [activeTab, listKey, paymentStatusFilter, query]);

  useEffect(() => {
    const abort = new AbortController();
    listSession.current = { key: listKey, abort, pending: false, lastPage: 0 };
    const timer = window.setTimeout(loadTenants, activeTab === "tenants" && trimmedSearchQuery ? 200 : 0);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [activeTab, listKey, loadTenants, trimmedSearchQuery]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore || loadingMore || moreError || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadTenants(page + 1);
    }, { root: target.closest("main") });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loadTenants, moreError, page]);

  function startEdit(tenant: TenantRow) {
    setEditingId(tenant.id);
    setDrafts((prev) => {
      const joinDate = tenant.join_date ?? "";
      const rentStartDate = tenant.rent_start_date ?? joinDate;
      return {
        ...prev,
        [tenant.id]: {
          fullName: tenant.full_name,
          phone: normalizePhone(tenant.phone ?? ""),
          status: tenant.status,
          roomId: tenant.room_id,
          agreedRentAmount:
            tenant.agreed_rent_amount != null
              ? String(tenant.agreed_rent_amount)
              : "",
          securityDeposit:
            tenant.security_deposit != null
              ? String(tenant.security_deposit)
              : "",
          securityDepositReturned:
            tenant.security_deposit_returned != null
              ? String(tenant.security_deposit_returned)
              : "",
          joinDate,
          rentStartDate,
          moveOutDate: tenant.move_out_date ?? "",
        },
      };
    });
  }

  function cancelEdit() {
    setEditingId(null);
  }

  function updateDraft(
    tenantId: string,
    field: keyof TenantDraft,
    value: string | TenantStatus | null,
  ) {
    setDrafts((prev) => {
      const current = prev[tenantId];
      if (!current) return prev;
      // If joinDate changes and rentStartDate matches old joinDate, update rentStartDate too
      if (field === "joinDate") {
        if (current.rentStartDate === current.joinDate) {
          return {
            ...prev,
            [tenantId]: {
              ...current,
              joinDate: value as string,
              rentStartDate: value as string,
            },
          };
        }
      }
      return {
        ...prev,
        [tenantId]: {
          ...current,
          [field]: value,
        },
      };
    });
  }

  function allRoomsForHostel(
    hostelId: string,
    currentRoomId: string | null = null,
  ) {
    const allRooms = roomsByHostel[hostelId] ?? [];
    return allRooms.sort((a, b) => {
      // Current room first, then sort by room number in ascending order
      if (a.id === currentRoomId) return -1;
      if (b.id === currentRoomId) return 1;
      const aNum = parseInt(a.room_number) || 0;
      const bNum = parseInt(b.room_number) || 0;
      return aNum - bNum;
    });
  }

  async function saveTenant(tenant: TenantRow) {
    const draft = drafts[tenant.id];
    if (!draft) {
      toast.error("Edit form not ready. Please try again.");
      return;
    }

    if (!draft.fullName || !draft.fullName.trim()) {
      toast.error("Full name is required.");
      return;
    }

    const normalizedPhone = normalizePhone(draft.phone);

    if (!normalizedPhone || normalizedPhone.length !== 10) {
      toast.error("Valid 10-digit phone number is required.");
      return;
    }

    if (draft.status === "active" && !draft.roomId) {
      toast.error("Room assignment is required.");
      return;
    }

    if (draft.status === "moved_out" && !draft.moveOutDate) {
      toast.error("Move-out date is required when moving out.");
      return;
    }

    if (
      draft.status === "moved_out" &&
      draft.moveOutDate &&
      draft.joinDate &&
      draft.moveOutDate < draft.joinDate
    ) {
      toast.error("Move-out date cannot be before join date.");
      return;
    }

    if (draft.status !== "moved_out" && !draft.agreedRentAmount) {
      toast.error("Agreed rent amount is required.");
      return;
    }

    if (draft.status !== "moved_out" && !draft.joinDate) {
      toast.error("Join date is required.");
      return;
    }

    if (draft.status !== "moved_out" && !draft.rentStartDate) {
      toast.error("Rent start date is required.");
      return;
    }

    setSavingId(tenant.id);

    try {
      const payload = {
        fullName: draft.fullName.trim(),
        phone: normalizedPhone,
        status: draft.status,
        roomId: draft.status === "active" ? draft.roomId : null,
        agreedRentAmount: draft.agreedRentAmount
          ? Number(draft.agreedRentAmount)
          : null,
        securityDeposit: draft.securityDeposit
          ? Number(draft.securityDeposit)
          : null,
        securityDepositReturned:
          draft.status === "moved_out" && draft.securityDepositReturned !== ""
            ? Number(draft.securityDepositReturned)
            : null,
        joinDate: draft.joinDate || null,
        rentStartDate: draft.rentStartDate || null,
        moveOutDate:
          draft.status === "moved_out" ? draft.moveOutDate || null : null,
      };

      const response = await fetch(`/api/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await response.json()) as
        | { error?: string }
        | {
            success: boolean;
            tenant?: {
              id: string;
              hostel_id: string;
              room_id: string | null;
              full_name: string;
              email: string | null;
              phone: string | null;
              status: TenantStatus;
              first_activated_at: string | null;
              agreed_rent_amount: number | null;
              security_deposit: number | null;
              join_date: string | null;
              rent_start_date: string | null;
              move_out_date: string | null;
              created_at: string;
              updated_at: string;
            };
          };

      if (!response.ok) {
        const error = "error" in json ? json.error : undefined;
        toast.error(error ?? "Could not update tenant.");
        return;
      }

      const updatedTenant = "tenant" in json ? json.tenant : undefined;
      setTenants((prev) =>
        prev.map((row) => {
          if (row.id !== tenant.id) return row;

          if (!updatedTenant) {
            return {
              ...row,
              full_name: payload.fullName,
              phone: payload.phone || null,
              status: payload.status,
              first_activated_at: row.first_activated_at,
              profile_completion_percentage: row.profile_completion_percentage,
              room_id: payload.roomId,
              agreed_rent_amount: payload.agreedRentAmount,
              room_number:
                (roomsByHostel[row.hostel_id] ?? []).find(
                  (room) => room.id === payload.roomId,
                )?.room_number ?? null,
              security_deposit: payload.securityDeposit,
              join_date: payload.joinDate,
              rent_start_date: payload.rentStartDate,
              move_out_date: payload.moveOutDate,
              updated_at: new Date().toISOString(),
            };
          }

          return {
            ...row,
            full_name: updatedTenant.full_name,
            email: updatedTenant.email,
            phone: updatedTenant.phone,
            status: updatedTenant.status,
            first_activated_at: updatedTenant.first_activated_at,
            profile_completion_percentage: row.profile_completion_percentage,
            room_id: updatedTenant.room_id,
            agreed_rent_amount: updatedTenant.agreed_rent_amount,
            room_number:
              (roomsByHostel[row.hostel_id] ?? []).find(
                (room) => room.id === updatedTenant.room_id,
              )?.room_number ?? null,
            security_deposit: updatedTenant.security_deposit,
            join_date: updatedTenant.join_date,
            rent_start_date: updatedTenant.rent_start_date,
            move_out_date: updatedTenant.move_out_date,
            updated_at: updatedTenant.updated_at,
          };
        }),
      );

      setEditingId(null);
      refresh((current) => current + 1);
      toast.success("Tenant updated successfully.");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSavingId(null);
    }
  }

  async function confirmDeleteTenant() {
    if (!deleteTenant || deleteConfirmationName !== deleteTenant.full_name) {
      return;
    }

    setDeletingTenantId(deleteTenant.id);
    try {
      const response = await fetch(`/api/tenants/${deleteTenant.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationName: deleteConfirmationName }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(json.error ?? "Could not delete tenant.");
        return;
      }

      setTenants((prev) => prev.filter((tenant) => tenant.id !== deleteTenant.id));
      setSummary((prev) => ({
        ...prev,
        total: Math.max(0, prev.total - 1),
        [deleteTenant.status]: Math.max(0, prev[deleteTenant.status] - 1),
      }));
      refresh((current) => current + 1);
      setDeleteTenant(null);
      setDeleteConfirmationName("");
      if (editingId === deleteTenant.id) {
        setEditingId(null);
      }
      toast.success("Tenant deleted permanently.");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setDeletingTenantId(null);
    }
  }

  function maskAadhaar(value: string | null) {
    if (!value || value.length < 4) {
      return "-";
    }
    return `XXXX XXXX ${value.slice(-4)}`;
  }

  function maskGovernmentId(value: string | null, type: string | null) {
    if (!value || value.length < 4) {
      return "-";
    }
    return `${type ?? "Government ID"} ending ${value.slice(-4)}`;
  }

  async function openReview(tenant: TenantRow) {
    setReviewOpen(true);
    setReviewLoading(true);
    setReviewTenant(null);

    setApprovalDraft({
      roomId: tenant.room_id ?? "",
      agreedRentAmount:
        tenant.agreed_rent_amount !== null
          ? String(tenant.agreed_rent_amount)
          : "",
      securityDeposit:
        tenant.security_deposit !== null ? String(tenant.security_deposit) : "",
      joinDate: tenant.join_date ?? "",
      rentStartDate: tenant.rent_start_date ?? "",
    });

    try {
      const response = await fetch(`/api/tenants/${tenant.id}`, {
        cache: "no-store",
      });
      const json = (await response.json()) as
        | { error?: string }
        | { tenant?: TenantProfileDetail };

      if (!response.ok) {
        const error = "error" in json ? json.error : undefined;
        toast.error(error ?? "Could not load tenant profile.");
        return;
      }

      const profile = "tenant" in json ? json.tenant : undefined;
      if (!profile) {
        toast.error("Could not load tenant profile.");
        return;
      }

      setReviewTenant(profile);
      setReviewEditDraft({
        fullName: profile.full_name,
        phone: normalizePhone(profile.phone ?? ""),
        occupationType: profile.occupation_type ?? "",
        institutionName: profile.institution_name ?? "",
        aadharNumber: "",
      });
      setApprovalDraft((prev) => ({
        roomId: profile.room_id ?? prev.roomId,
        agreedRentAmount:
          profile.agreed_rent_amount !== null
            ? String(profile.agreed_rent_amount)
            : prev.agreedRentAmount,
        securityDeposit:
          profile.security_deposit !== null
            ? String(profile.security_deposit)
            : prev.securityDeposit,
        joinDate: profile.join_date ?? prev.joinDate,
        rentStartDate: profile.rent_start_date ?? prev.rentStartDate,
      }));
    } catch {
      toast.error("Network error while loading tenant profile.");
    } finally {
      setReviewLoading(false);
    }
  }

  function closeReview(open: boolean) {
    setReviewOpen(open);
    if (!open) {
      setReviewLoading(false);
      setReviewTenant(null);
      setApproveSaving(false);
      setReviewEditing(false);
      setReviewUploading(null);
    }
  }

  async function saveReviewProfile() {
    if (!reviewTenant) return;
    const fullName = reviewEditDraft.fullName.trim();
    const phone = normalizePhone(reviewEditDraft.phone);
    if (!fullName) {
      toast.error("Full name is required.");
      return;
    }
    if (phone.length !== 10) {
      toast.error("Valid 10-digit phone number is required.");
      return;
    }
    if (
      reviewEditDraft.aadharNumber &&
      reviewEditDraft.aadharNumber.length !== 12
    ) {
      toast.error("Aadhaar number must be exactly 12 digits.");
      return;
    }

    setReviewEditSaving(true);
    try {
      const response = await fetch(`/api/tenants/${reviewTenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          occupationType: reviewEditDraft.occupationType.trim() || null,
          institutionName: reviewEditDraft.institutionName.trim() || null,
          ...(reviewEditDraft.aadharNumber
            ? { aadharNumber: reviewEditDraft.aadharNumber }
            : {}),
        }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(json.error ?? "Could not update tenant profile.");
        return;
      }

      setReviewTenant((prev) =>
        prev
          ? {
              ...prev,
              full_name: fullName,
              phone,
              occupation_type: reviewEditDraft.occupationType.trim() || null,
              institution_name: reviewEditDraft.institutionName.trim() || null,
              aadhar_last4: reviewEditDraft.aadharNumber
                ? reviewEditDraft.aadharNumber.slice(-4)
                : prev.aadhar_last4,
            }
          : prev,
      );
      setTenants((prev) =>
        prev.map((tenant) =>
          tenant.id === reviewTenant.id
            ? { ...tenant, full_name: fullName, phone }
            : tenant,
        ),
      );
      setReviewEditing(false);
      toast.success("Tenant profile updated successfully.");
      refresh((current) => current + 1);
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setReviewEditSaving(false);
    }
  }

  async function uploadReviewDocument(docType: UploadDocType, file: File) {
    if (!reviewTenant) return;
    setReviewUploading(docType);
    try {
      const processed = await processImageForUpload(file, docType);
      const formData = new FormData();
      formData.append("docType", docType);
      formData.append("file", processed);
      const response = await fetch(`/api/tenants/${reviewTenant.id}/upload`, {
        method: "POST",
        body: formData,
      });
      const json = (await response.json()) as {
        error?: string;
        signedUrl?: string | null;
      };
      if (!response.ok) {
        toast.error(json.error ?? "Could not upload image.");
        return;
      }

      const urlField = `${docType}_url` as
        | "profile_photo_url"
        | "govt_id_front_url"
        | "govt_id_back_url"
        | "alternate_id_url";
      setReviewTenant((prev) =>
        prev && json.signedUrl ? { ...prev, [urlField]: json.signedUrl } : prev,
      );
      refresh((current) => current + 1);
      toast.success("Photo uploaded successfully.");
    } catch {
      toast.error("Could not process this image. Try a clearer photo.");
    } finally {
      setReviewUploading(null);
    }
  }

  async function openRecordPayment(tenant: TenantRow) {
    setRecordPaymentTenantId(tenant.id);
    setRecordPaymentExistingPayments([]);
    setRecordPaymentOpen(true);
    setRecordPaymentLoading(true);
    try {
      const response = await fetch(`/api/tenants/${tenant.id}/payments`, {
        cache: "no-store",
      });
      const json = (await response.json()) as {
        payments?: Array<{ month: string; billing_end?: string | null }>;
        error?: string;
      };

      if (!response.ok) {
        toast.error(json.error ?? "Could not load tenant payment history.");
        return;
      }

      setRecordPaymentExistingPayments(
        (json.payments ?? []).map((payment) => ({
          tenant_id: tenant.id,
          month: payment.month,
          billing_end: payment.billing_end ?? null,
        })),
      );
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setRecordPaymentLoading(false);
    }
  }

  function closeRecordPayment() {
    setRecordPaymentOpen(false);
    setRecordPaymentTenantId(null);
    setRecordPaymentExistingPayments([]);
    setRecordPaymentLoading(false);
  }

  async function openPaymentHistory(tenant: TenantRow) {
    setPaymentHistoryTenant(tenant);
    setPaymentHistoryItems([]);
    setPaymentHistorySummary({ totalPaid: 0, disputedAmount: 0, total: 0 });
    setPaymentHistoryOpen(true);
    setPaymentHistoryLoading(true);
    try {
      const response = await fetch(`/api/tenants/${tenant.id}/payments`);
      const json = (await response.json()) as {
        payments?: PaymentHistoryItem[];
        summary?: PaymentHistorySummary;
        error?: string;
      };
      if (!response.ok) {
        toast.error(json.error ?? "Could not load payment history.");
        return;
      }
      setPaymentHistoryItems(json.payments ?? []);
      setPaymentHistorySummary(
        json.summary ?? { totalPaid: 0, disputedAmount: 0, total: 0 },
      );
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setPaymentHistoryLoading(false);
    }
  }

  function closePaymentHistory() {
    setPaymentHistoryOpen(false);
    setPaymentHistoryTenant(null);
  }

  function openPendingInfo(tenant: TenantRow, coverage: TenantPaymentCoverage) {
    setPendingInfoTenant(tenant);
    setPendingInfoDetail(coverage);
    setPendingInfoOpen(true);
  }

  return (
    <div className="space-y-4">
      <TenantsTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === "summary" && initialStatus === "error" ? (
        <Button type="button" variant="outline" onClick={() => void loadTenants()}>Could not load tenants. Retry</Button>
      ) : activeTab === "summary" && initialStatus === "loading" ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : activeTab === "summary" ? (
        <TenantsSummary
          summary={summary}
          hostelsCount={hostels.length}
          propertyStatusCounts={propertyStatusCounts}
        />
      ) : (
        <div
          id="tenants-panel"
          role="tabpanel"
          aria-labelledby="tenants-tab"
          className="space-y-3"
        >
          <TenantsSearchToolbar
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            hostelFilter={hostelFilter}
            paymentStatusFilter={paymentStatusFilter}
            sortOption={sortOption}
            hostels={hostels}
            onSearchChange={setSearchQuery}
            onStatusChange={setStatusFilter}
            onHostelChange={setHostelFilter}
            onPaymentStatusChange={setPaymentStatusFilter}
            onSortChange={setSortOption}
            onClear={() => {
              setSearchQuery("");
              setStatusFilter("active");
              setHostelFilter("all");
              setPaymentStatusFilter("all");
              setSortOption("none");
            }}
          />

      {initialStatus === "loading" ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : initialStatus === "error" ? (
        <Button type="button" variant="outline" onClick={() => void loadTenants()}>Could not load tenants. Retry</Button>
      ) : tenants.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-16 text-center">
          <User className="h-8 w-8 text-muted-foreground/40" />
          <p className="text-sm font-medium text-muted-foreground">
            No tenants found
          </p>
          <p className="text-xs text-muted-foreground/70">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {tenants.map((tenant) => {
            const isEditing = editingId === tenant.id;
            const draft = drafts[tenant.id];
            const coverage = paymentCoverageByTenant[tenant.id];
            const photoUrl = tenant.profile_photo_url ?? (tenant.has_profile_photo ? profilePhotos[tenant.id] : undefined);
            const initials = tenant.full_name
              .split(" ")
              .slice(0, 2)
              .map((n) => n[0])
              .join("")
              .toUpperCase();

            return (
              <Card
                key={tenant.id}
                className={cn(
                  "overflow-hidden rounded-2xl border transition-shadow duration-150",
                  isEditing
                    ? "border-primary/30 shadow-md shadow-primary/5"
                    : "border-border/70 hover:border-border hover:shadow-sm",
                )}
              >
                {/* ── Tenant identity row ── */}
                <CardContent className="p-0">
                  <div className="flex flex-col gap-0 sm:flex-row sm:items-center">
                    {/* Left: avatar + status bar */}
                    <div className="flex flex-col gap-3 border-b border-border/60 px-2 py-2 sm:w-[250px] sm:flex-none sm:border-b-0 sm:border-r sm:py-3">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => openReview(tenant)}
                          className="relative rounded-xl transition hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          aria-label={`Open ${tenant.full_name} profile review`}
                        >
                          {photoUrl ? (
                            <Image
                              src={photoUrl}
                              alt={`${tenant.full_name} profile`}
                              width={44}
                              height={44}
                              className="h-11 w-11 rounded-xl object-cover shadow-sm"
                            />
                          ) : (
                            <div
                              className={cn(
                                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold text-white shadow-sm",
                                AVATAR_BG[tenant.status],
                              )}
                            >
                              {initials}
                            </div>
                          )}
                          <span
                            className={cn(
                              "absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-white",
                              AVATAR_STATUS_DOT[tenant.status],
                            )}
                          />
                        </button>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {tenant.full_name}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {tenant.email ?? "No email on file"}
                          </p>
                          {tenant.phone ? (
                            <p className="text-[11px] text-muted-foreground">
                              {tenant.phone}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Right: property / dates / actions */}
                    <div className="flex flex-1 flex-col gap-3 px-2 py-2">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        {/* Meta */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                         
                            <div className="flex w-full flex-wrap items-center gap-2.5">
                                  {tenant.room_number ? (
                                    <span className="inline-flex max-w-max items-center rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-300">
                                      Room {tenant.room_number}
                                    </span>
                                  ) : null}
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-xs font-medium",
                                tenant.status === "active"
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                                  : "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300",
                              )}
                            >
                              {tenant.status === "active"
                                ? "KYC done"
                                : `Profile ${tenant.profile_completion_percentage}%`}
                            </span>

                            {coverage ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openPendingInfo(tenant, coverage)
                                }
                                className={cn(
                                  "rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                  coverage.status === "paid"
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                                    : "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-300",
                                )}
                              >
                                {coverage.status === "paid"
                                  ? "Rent Paid"
                                  : `Rent Pending till Today ${formatAmount(coverage.pendingAmount)}`}
                              </button>
                            ) : null}
                          </div> <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                            {tenant.hostel_name}
                          </span>
                          {tenant.agreed_rent_amount ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              <IndianRupee className="h-3 w-3" />
                              {formatCurrency(tenant.agreed_rent_amount)}
                              <span className="font-normal text-muted-foreground">
                                /mo
                              </span>
                            </span>
                          ) : null}

                       
                        </div>

                        {/* Right side: action buttons */}
                        <div className="flex flex-col items-start gap-2 sm:items-end">
                          {/* Row 1: Action buttons */}
                          <div className="flex shrink-0 flex-wrap items-center gap-1">
                            {!isEditing ? (
                              <div className="inline-flex overflow-hidden rounded-lg border border-border">
                                <button
                                  type="button"
                                  className="h-8 border-r border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-primary/5 hover:text-primary"
                                  onClick={() => startEdit(tenant)}
                                >
                                  Manage
                                </button>
                                <button
                                  type="button"
                                  className="h-8 border-r border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-emerald-500/5 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:text-emerald-400 whitespace-nowrap"
                                  onClick={() => openRecordPayment(tenant)}
                                  disabled={tenant.status !== "active"}
                                  title={
                                    tenant.status !== "active"
                                      ? "Tenant must be active to record payments"
                                      : "Record a payment"
                                  }
                                >
                                  Add Payment
                                </button>
                                <button
                                  type="button"
                                  className="h-8 bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                                  onClick={() => openPaymentHistory(tenant)}
                                  title="View payment history"
                                >
                                  History
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ── Manage panel ── */}
                  {isEditing && draft ? (
                    <div className="relative border-t border-primary/15 bg-gradient-to-br from-primary/[0.03] to-background px-4 pb-5 pt-4 sm:pr-14">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="absolute right-3 top-3 h-8 w-8 rounded-lg p-0 text-muted-foreground hover:text-foreground"
                        onClick={cancelEdit}
                        aria-label="Close manage panel"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                      {/* Section: Contact */}
                      <div className="mb-4">
                        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/80">
                          Contact Details
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`name-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Full Name
                              <span className="ml-1 text-rose-500">*</span>
                            </Label>
                            <Input
                              id={`name-${tenant.id}`}
                              value={draft.fullName}
                              disabled
                              className="h-9 text-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`phone-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Phone Number
                              <span className="ml-1 text-rose-500">*</span>
                            </Label>
                            <div className="flex items-center overflow-hidden rounded-md border border-input bg-background shadow-sm">
                              <div className="flex h-9 items-center border-r border-input bg-muted/40 px-3 text-sm font-medium text-foreground">
                                +91
                              </div>
                              <Input
                                id={`phone-${tenant.id}`}
                                value={draft.phone}
                                disabled
                                placeholder="9876543210"
                                className="h-9 flex-1 border-0 bg-transparent text-sm shadow-none focus-visible:ring-0"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Divider */}
                      <div className="mb-4 border-t border-border/50" />

                      {/* Section: Stay & Billing */}
                      <div className="mb-4">
                        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/80">
                          Stay &amp; Billing
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {/* Room */}
                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`room-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Room Assignment
                              <span className="ml-1 text-rose-500">*</span>
                            </Label>
                            <select
                              id={`room-${tenant.id}  `}
                              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                              value={draft.roomId ?? ""}
                              disabled={
                                savingId === tenant.id ||
                                draft.status === "moved_out"
                              }
                              onChange={(e) =>
                                updateDraft(
                                  tenant.id,
                                  "roomId",
                                  e.target.value || null,
                                )
                              }
                            >
                              <option value="">Select a room</option>
                              {(roomsByHostel[tenant.hostel_id] ?? [])
                                .sort((a, b) => {
                                  const aNum = parseInt(a.room_number) || 0;
                                  const bNum = parseInt(b.room_number) || 0;
                                  return aNum - bNum;
                                })
                                .map((room) => {
                                  const available =
                                    room.capacity - room.occupancy;
                                  const isFull = available === 0;
                                  return (
                                    <option
                                      key={room.id}
                                      value={room.id}
                                      disabled={isFull}
                                    >
                                      Room {room.room_number} ({room.occupancy}/
                                      {room.capacity}){isFull ? " - FULL" : ""}
                                    </option>
                                  );
                                })}
                            </select>
                          </div>

                          {/* Agreed Rent */}
                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`rent-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Agreed Rent/month
                              <span className="ml-1 text-rose-500">*</span>
                            </Label>
                            <div className="relative">
                              <IndianRupee className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                              <Input
                                id={`rent-${tenant.id}`}
                                value={draft.agreedRentAmount}
                                onChange={(e) =>
                                  updateDraft(
                                    tenant.id,
                                    "agreedRentAmount",
                                    normalizeRentInput(e.target.value),
                                  )
                                }
                                placeholder="Monthly rent"
                                disabled={
                                  savingId === tenant.id ||
                                  draft.status === "moved_out"
                                }
                                className="h-9 w-full pl-8 text-sm"
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`security-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Security Deposit
                            </Label>
                            <div className="relative">
                              <IndianRupee className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                              <Input
                                id={`security-${tenant.id}`}
                                value={draft.securityDeposit}
                                onChange={(e) =>
                                  updateDraft(
                                    tenant.id,
                                    "securityDeposit",
                                    normalizeRentInput(e.target.value),
                                  )
                                }
                                placeholder="Security deposit"
                                disabled={
                                  savingId === tenant.id ||
                                  draft.status === "moved_out"
                                }
                                className="h-9 w-full pl-8 text-sm"
                              />
                            </div>
                          </div>

                          {/* Join Date */}
                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`join-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Join Date
                              <span className="ml-1 text-rose-500">*</span>
                            </Label>
                            <DatePicker
                              id={`join-${tenant.id}`}
                              value={draft.joinDate}
                              disabled={
                                savingId === tenant.id ||
                                draft.status === "moved_out"
                              }
                              onChange={(value) =>
                                updateDraft(tenant.id, "joinDate", value)
                              }
                              placeholder="Select join date"
                              className="h-9 w-full text-sm"
                            />
                          </div>
                          {/* Rent Start Date */}
                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`rentstart-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Rent Start Date
                              <span className="ml-1 text-rose-500">*</span>
                            </Label>
                            <DatePicker
                              id={`rentstart-${tenant.id}`}
                              value={draft.rentStartDate}
                              disabled={
                                savingId === tenant.id ||
                                draft.status === "moved_out"
                              }
                              onChange={(value) =>
                                updateDraft(tenant.id, "rentStartDate", value)
                              }
                              placeholder="Select rent start date"
                              className="h-9 w-full text-sm"
                            />
                          </div>

                          {/* Status */}
                          <div className="space-y-1.5">
                            <Label
                              htmlFor={`status-${tenant.id}`}
                              className="text-xs font-medium"
                            >
                              Status
                            </Label>
                            <select
                              id={`status-${tenant.id}`}
                              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                              value={draft.status}
                              disabled={savingId === tenant.id}
                              onChange={(e) =>
                                updateDraft(
                                  tenant.id,
                                  "status",
                                  e.target.value as TenantStatus,
                                )
                              }
                            >
                              {STATUS_OPTIONS.map((option) => (
                                <option
                                  key={option.value}
                                  value={option.value}
                                >
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Section: Move-out Date (conditional) */}
                      {draft.status === "moved_out" ? (
                        <>
                          <div className="mb-4 border-t border-border/50" />
                          <div className="mb-4">
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/80">
                              Move-out
                            </p>
                            <div className="grid gap-3 sm:grid-cols-4">
                              <div className="space-y-1.5">
                                <Label
                                  htmlFor={`moveout-${tenant.id}`}
                                  className="text-xs font-medium"
                                >
                                  Move-out Date
                                  <span className="ml-1 text-rose-500">*</span>
                                </Label>
                                <DatePicker
                                  id={`moveout-${tenant.id}`}
                                  value={draft.moveOutDate}
                                  disabled={savingId === tenant.id}
                                  onChange={(value) =>
                                    updateDraft(tenant.id, "moveOutDate", value)
                                  }
                                  placeholder="Select move-out date"
                                  className="h-9 text-sm w-full"
                                />
                              </div>
                              {draft.securityDeposit !== "" ? (
                                <div className="space-y-1.5">
                                  <Label
                                    htmlFor={`security-returned-${tenant.id}`}
                                    className="text-xs font-medium"
                                  >
                                    Security deposit returned
                                  </Label>
                                  <div className="relative">
                                    <IndianRupee className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                    <Input
                                      id={`security-returned-${tenant.id}`}
                                      value={draft.securityDepositReturned}
                                      onChange={(e) =>
                                        updateDraft(
                                          tenant.id,
                                          "securityDepositReturned",
                                          normalizeRentInput(e.target.value),
                                        )
                                      }
                                      placeholder="Amount returned"
                                      disabled={savingId === tenant.id}
                                      className="h-9 w-full pl-8 text-sm"
                                    />
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    Security deposit received: ₹{draft.securityDeposit}
                                  </p>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </>
                      ) : null}

                      {/* Footer actions */}
                      <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-4">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 rounded-lg p-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          disabled={savingId === tenant.id || deletingTenantId === tenant.id}
                          onClick={() => {
                            setDeleteTenant(tenant);
                            setDeleteConfirmationName("");
                          }}
                          aria-label={`Delete ${tenant.full_name}`}
                          title="Delete tenant permanently"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg px-3.5 text-xs"
                            disabled={savingId === tenant.id}
                            onClick={cancelEdit}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 rounded-lg px-3.5 text-xs font-medium"
                            disabled={savingId === tenant.id}
                            onClick={() => saveTenant(tenant)}
                          >
                            {savingId === tenant.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <>
                                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                Save Changes
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
          {hasMore ? (
            <div ref={loadMoreRef} className="flex min-h-8 justify-center py-4">
              <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                {loadingMore && (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Loading more tenants…
                  </>
                )}
              </div>
              {!loadingMore && (moreError || typeof IntersectionObserver === "undefined") && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadTenants(page + 1)}
                >
                  {moreError ? "Retry loading tenants" : "Load more tenants"}
                </Button>
              )}
            </div>
          ) : null}
        </div>
      )}

        </div>
      )}

      <Dialog
        open={Boolean(deleteTenant)}
        onOpenChange={(open) => {
          if (!open && !deletingTenantId) {
            setDeleteTenant(null);
            setDeleteConfirmationName("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete tenant permanently?</DialogTitle>
            <DialogDescription>
              This permanently removes the tenant, login, documents, payments,
              and invoices from the application. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteTenant ? (
            <div className="space-y-4">
              <p className="text-sm text-foreground">
                Type <span className="font-semibold">{deleteTenant.full_name}</span> exactly to confirm.
              </p>
              <Input
                value={deleteConfirmationName}
                onChange={(event) => setDeleteConfirmationName(event.target.value)}
                placeholder={deleteTenant.full_name}
                autoFocus
                disabled={deletingTenantId === deleteTenant.id}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setDeleteTenant(null);
                    setDeleteConfirmationName("");
                  }}
                  disabled={deletingTenantId === deleteTenant.id}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={confirmDeleteTenant}
                  disabled={
                    deletingTenantId === deleteTenant.id ||
                    deleteConfirmationName !== deleteTenant.full_name
                  }
                >
                  {deletingTenantId === deleteTenant.id ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="mr-1.5 h-4 w-4" />
                  )}
                  Delete permanently
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={reviewOpen} onOpenChange={closeReview}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader className="pr-8">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>Tenant Profile Review</DialogTitle>
              {reviewTenant ? (
                <Button
                  type="button"
                  size="sm"
                  variant={reviewEditing ? "outline" : "default"}
                  className="h-8 shrink-0 rounded-lg px-3 text-xs"
                  onClick={() => {
                    if (reviewEditing) {
                      setReviewEditing(false);
                      setReviewEditDraft({
                        fullName: reviewTenant.full_name,
                        phone: normalizePhone(reviewTenant.phone ?? ""),
                        occupationType: reviewTenant.occupation_type ?? "",
                        institutionName: reviewTenant.institution_name ?? "",
                        aadharNumber: "",
                      });
                    } else {
                      setReviewEditing(true);
                    }
                  }}
                  disabled={reviewEditSaving || Boolean(reviewUploading)}
                >
                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                  {reviewEditing ? "Cancel Edit" : "Edit"}
                </Button>
              ) : null}
            </div>
            <DialogDescription>
              {reviewEditing
                ? "Update tenant details or replace profile documents."
                : "Review complete profile and uploaded documents before approving this tenant as active."}
            </DialogDescription>
          </DialogHeader>

          {reviewLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : !reviewTenant ? (
            <p className="text-sm text-muted-foreground">
              Unable to load tenant profile.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 rounded-xl border border-border/70 p-4 sm:grid-cols-[132px_1fr]">
                <div className="space-y-2">
                  {reviewTenant.profile_photo_url ? (
                    <Image
                      src={reviewTenant.profile_photo_url}
                      alt={`${reviewTenant.full_name} profile photo`}
                      width={128}
                      height={128}
                      className="h-32 w-32 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-32 w-32 items-center justify-center rounded-xl bg-muted text-sm font-semibold text-muted-foreground">
                      {reviewTenant.full_name
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                  )}
                  {reviewEditing ? (
                    <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary">
                      {reviewUploading === "profile_photo" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Camera className="h-3 w-3" />
                      )}
                      Replace photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={Boolean(reviewUploading)}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) {
                            uploadReviewDocument("profile_photo", file).catch(
                              () => undefined,
                            );
                          }
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                  ) : null}
                </div>

                <div className="space-y-2">
                  {reviewEditing ? (
                    <>
                      <div className="space-y-1">
                        <Label htmlFor="review-full-name" className="text-xs">
                          Full name
                        </Label>
                        <Input
                          id="review-full-name"
                          value={reviewEditDraft.fullName}
                          onChange={(event) =>
                            setReviewEditDraft((prev) => ({
                              ...prev,
                              fullName: event.target.value,
                            }))
                          }
                          disabled={reviewEditSaving}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="review-phone" className="text-xs">
                          Phone
                        </Label>
                        <Input
                          id="review-phone"
                          value={reviewEditDraft.phone}
                          onChange={(event) =>
                            setReviewEditDraft((prev) => ({
                              ...prev,
                              phone: normalizePhone(event.target.value),
                            }))
                          }
                          disabled={reviewEditSaving}
                          className="h-9"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-base font-semibold text-foreground">
                        {reviewTenant.full_name}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {reviewTenant.email ?? "No email"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {reviewTenant.phone ?? "No phone"}
                        <span className="ml-2 text-xs">
                          {reviewTenant.phone_verified ? "Verified" : "Not verified"}
                        </span>
                      </p>
                    </>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {reviewTenant.hostel_name}
                    {reviewTenant.hostel_location
                      ? `, ${reviewTenant.hostel_location}`
                      : ""}
                  </p>
                  <div className="pt-1">
                    <Badge
                      className={cn(
                        "text-[11px]",
                        STATUS_CHIP_CLASS[reviewTenant.status],
                      )}
                    >
                      {statusLabel(reviewTenant.status)}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 rounded-xl border border-border/70 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Occupation</p>
                  {reviewEditing ? (
                    <Input
                      value={reviewEditDraft.occupationType}
                      onChange={(event) =>
                        setReviewEditDraft((prev) => ({
                          ...prev,
                          occupationType: event.target.value,
                        }))
                      }
                      disabled={reviewEditSaving}
                      className="mt-1 h-9"
                    />
                  ) : (
                    <p className="text-sm font-medium text-foreground">
                      {reviewTenant.occupation_type ?? "-"}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Institution</p>
                  {reviewEditing ? (
                    <Input
                      value={reviewEditDraft.institutionName}
                      onChange={(event) =>
                        setReviewEditDraft((prev) => ({
                          ...prev,
                          institutionName: event.target.value,
                        }))
                      }
                      disabled={reviewEditSaving}
                      className="mt-1 h-9"
                    />
                  ) : (
                    <p className="text-sm font-medium text-foreground">
                      {reviewTenant.institution_name ?? "-"}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Aadhaar</p>
                  {reviewEditing ? (
                    <>
                      <Input
                        inputMode="numeric"
                        maxLength={12}
                        placeholder="Enter 12-digit Aadhaar"
                        value={reviewEditDraft.aadharNumber}
                        onChange={(event) =>
                          setReviewEditDraft((prev) => ({
                            ...prev,
                            aadharNumber: event.target.value
                              .replace(/\D/g, "")
                              .slice(0, 12),
                          }))
                        }
                        disabled={reviewEditSaving}
                        className="mt-1 h-9"
                      />
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Current: {maskAadhaar(reviewTenant.aadhar_last4)}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm font-medium text-foreground">
                      {maskAadhaar(reviewTenant.aadhar_last4)}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Government ID</p>
                  <p className="text-sm font-medium text-foreground">
                    {maskGovernmentId(
                      reviewTenant.govt_id_last4 ?? reviewTenant.aadhar_last4,
                      reviewTenant.govt_id_type ?? (reviewTenant.aadhar_last4 ? "Aadhaar" : null),
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Profile Completion
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {reviewTenant.profile_completion_percentage}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Room Assigned</p>
                  <p className="text-sm font-medium text-foreground">
                    {reviewTenant.room_number ||
                      (reviewTenant.room_id
                        ? `Room ${allRoomsForHostel(reviewTenant.hostel_id, reviewTenant.room_id).find((room) => room.id === reviewTenant.room_id)?.room_number ?? reviewTenant.room_id}`
                        : "-")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Agreed Rent</p>
                  <p className="text-sm font-medium text-foreground">
                    ₹{reviewTenant.agreed_rent_amount ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Security Deposit
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    ₹{reviewTenant.security_deposit ?? 0}
                  </p>
                </div>
                {reviewTenant.status === "moved_out" ? (
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Security Returned
                    </p>
                    <p className="text-sm font-medium text-foreground">
                      ₹{reviewTenant.security_deposit_returned ?? 0}
                    </p>
                  </div>
                ) : null}
                <div>
                  <p className="text-xs text-muted-foreground">Move-out Date</p>
                  <p className="text-sm font-medium text-foreground">
                    {reviewTenant.move_out_date
                      ? formatDate(reviewTenant.move_out_date)
                      : "-"}
                  </p>
                </div>
              </div>

              {reviewTenant.profile_completion_missing.length > 0 ? (
                <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
                  Missing: {reviewTenant.profile_completion_missing.join(", ")}
                </div>
              ) : null}

              <div className="space-y-2 rounded-xl border border-border/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Uploaded Documents
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      label: "Government ID Front",
                      docType: "govt_id_front" as const,
                      url: reviewTenant.govt_id_front_url,
                    },
                    {
                      label: "Government ID Back",
                      docType: "govt_id_back" as const,
                      url: reviewTenant.govt_id_back_url,
                    },
                    {
                      label: "Alternate ID",
                      docType: "alternate_id" as const,
                      url: reviewTenant.alternate_id_url,
                    },
                  ].map((doc) => (
                    <div
                      key={doc.label}
                      className="rounded-lg border border-border/70 p-2"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-foreground">
                          {doc.label}
                        </p>
                        {reviewEditing ? (
                          <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary">
                            {reviewUploading === doc.docType ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Camera className="h-3 w-3" />
                            )}
                            Replace
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={Boolean(reviewUploading)}
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file) {
                                  uploadReviewDocument(doc.docType, file).catch(
                                    () => undefined,
                                  );
                                }
                                event.currentTarget.value = "";
                              }}
                            />
                          </label>
                        ) : null}
                      </div>
                      {doc.url ? (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block"
                        >
                          <Image
                            src={doc.url}
                            alt={doc.label}
                            width={240}
                            height={112}
                            className="h-28 w-full rounded-md object-cover"
                            style={{ height: "auto" }}
                          />
                        </a>
                      ) : (
                        <div className="flex h-28 w-full items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                          <FileImage className="mr-1 h-3.5 w-3.5" /> Not
                          uploaded
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {reviewTenant.status === "active" ? (
                <div className="space-y-3 rounded-xl border border-border/70 p-4">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5" /> Approval
                  </p>

                  <div className="grid gap-3 grid-cols-1 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <Label htmlFor="approval-room" className="text-xs">
                        Room
                      </Label>
                      <Input
                        id="approval-room"
                        value={
                          allRoomsForHostel(
                            reviewTenant.hostel_id,
                            reviewTenant.room_id,
                          ).find((room) => room.id === reviewTenant.room_id)
                            ?.room_number
                            ? `Room ${allRoomsForHostel(reviewTenant.hostel_id, reviewTenant.room_id).find((room) => room.id === reviewTenant.room_id)?.room_number}`
                            : "No room assigned"
                        }
                        disabled
                        className="mt-1 h-9 w-full"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <Label htmlFor="approval-rent" className="text-xs">
                        Agreed Rent/Month
                      </Label>
                      <Input
                        id="approval-rent"
                        value={approvalDraft.agreedRentAmount}
                        onChange={(e) =>
                          setApprovalDraft((prev) => ({
                            ...prev,
                            agreedRentAmount: normalizeRentInput(
                              e.target.value,
                            ),
                          }))
                        }
                        disabled={
                          approveSaving || reviewTenant.status === "active"
                        }
                        className="mt-1 h-9 w-full"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <Label htmlFor="approval-join-date" className="text-xs">
                        Join Date
                      </Label>
                      <DatePicker
                        id="approval-join-date"
                        value={approvalDraft.joinDate}
                        onChange={(value) =>
                          setApprovalDraft((prev) => ({
                            ...prev,
                            joinDate: value,
                          }))
                        }
                        disabled={
                          approveSaving || reviewTenant.status === "active"
                        }
                        placeholder="Select join date"
                        className="mt-1 h-9 w-full"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <Label
                        htmlFor="approval-rent-start-date"
                        className="text-xs"
                      >
                        Rent Start Date
                      </Label>
                      <DatePicker
                        id="approval-rent-start-date"
                        value={approvalDraft.rentStartDate}
                        onChange={(value) =>
                          setApprovalDraft((prev) => ({
                            ...prev,
                            rentStartDate: value,
                          }))
                        }
                        disabled={
                          approveSaving || reviewTenant.status === "active"
                        }
                        placeholder="Select rent start date"
                        className="mt-1 h-9 w-full"
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {reviewEditing ? (
                <div className="flex justify-end gap-2 border-t border-border/50 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 rounded-lg"
                    onClick={() => setReviewEditing(false)}
                    disabled={reviewEditSaving || Boolean(reviewUploading)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 rounded-lg"
                    onClick={saveReviewProfile}
                    disabled={reviewEditSaving || Boolean(reviewUploading)}
                  >
                    {reviewEditSaving ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Save Changes
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <RecordPaymentModal
        open={recordPaymentOpen}
        onClose={closeRecordPayment}
        tenants={tenants}
        tenantsLoading={recordPaymentLoading}
        payments={recordPaymentExistingPayments}
        initialTenantId={recordPaymentTenantId}
        tenantLocked
        onRecorded={() => refresh((current) => current + 1)}
      />

      <TenantPaymentHistoryDialog
        open={paymentHistoryOpen}
        onOpenChange={closePaymentHistory}
        tenantName={paymentHistoryTenant?.full_name}
        items={paymentHistoryItems}
        summary={paymentHistorySummary}
        loading={paymentHistoryLoading}
        onPrintInvoice={printInvoice}
      />

      <TenantPendingInfoDialog
        open={pendingInfoOpen}
        onOpenChange={setPendingInfoOpen}
        tenantName={pendingInfoTenant?.full_name}
        detail={pendingInfoDetail}
      />
    </div>
  );
}
