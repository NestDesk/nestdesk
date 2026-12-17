type StatusTone = "success" | "warning" | "info" | "danger" | "neutral";

const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  success: "border-success/35 bg-success/15 text-success",
  warning: "border-warning/35 bg-warning/15 text-warning",
  info: "border-info/35 bg-info/15 text-info",
  danger: "border-destructive/35 bg-destructive/15 text-destructive",
  neutral: "border-border bg-muted text-muted-foreground",
};

const STATUS_TONE_MAP: Record<string, StatusTone> = {
  paid: "success",
  completed: "success",
  resolved: "success",
  active: "success",
  vacant: "success",

  pending: "warning",
  open: "warning",
  overdue: "warning",
  maintenance: "warning",
  moved_out: "warning",

  in_progress: "info",
  occupied_full: "info",
  occupied_partial: "info",
  contacted: "info",

  disputed: "danger",
  rejected: "danger",
  failed: "danger",
  blocked: "danger",

  closed: "neutral",
  inactive: "neutral",
  draft: "neutral",
};

export function getStatusChipClass(
  status: string,
  fallbackTone: StatusTone = "neutral",
) {
  const normalized = String(status ?? "").toLowerCase().trim();
  const tone = STATUS_TONE_MAP[normalized] ?? fallbackTone;
  return STATUS_TONE_CLASS[tone];
}

export function getStatusLabel(
  status: string,
  customLabels?: Record<string, string>,
) {
  const normalized = String(status ?? "").toLowerCase().trim();
  if (customLabels?.[normalized]) {
    return customLabels[normalized];
  }
  return normalized.replace(/_/g, " ");
}